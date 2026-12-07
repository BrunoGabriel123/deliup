"use client";

import {
  analyticsOverviewSchema,
  orderSchema,
  realtimeEventSchema,
  realtimeTicketSchema,
  type Order,
} from "@deliup/contracts";
import { EmptyState, ErrorState, Money, PageHeader, StatusBadge } from "@deliup/ui";
import {
  boardColumnForStatus,
  formatDateTime,
  merchantOrderActions,
  orderStatusLabel,
  rangeEndingToday,
  type BoardColumnId,
  type OrderStatus,
} from "@deliup/utils";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { z } from "zod";
import { apiFetch, apiSend } from "@/lib/api";

const SalesChart = dynamic(() => import("@/features/merchant/sales-chart").then((mod) => mod.SalesChart), {
  ssr: false,
  loading: () => <p className="text-sm text-ink-soft">Carregando gráfico…</p>,
});

const orderListSchema = z.object({ items: z.array(orderSchema), nextCursor: z.string().nullable().optional() });

const columns: Array<{ id: BoardColumnId; title: string }> = [
  { id: "new", title: "Novos" },
  { id: "confirmed", title: "Confirmados" },
  { id: "preparing", title: "Em preparo" },
  { id: "ready", title: "Prontos" },
  { id: "delivery", title: "Em entrega" },
  { id: "done", title: "Finalizados" },
];

export function OverviewScreen() {
  const [days, setDays] = useState(7);
  const range = rangeEndingToday(days);
  const query = useQuery({
    queryKey: ["analytics", range.from, range.to],
    queryFn: () => apiFetch(`/merchant/analytics/overview?from=${range.from}&to=${range.to}`, analyticsOverviewSchema),
  });
  return (
    <div className="grid gap-6">
      <PageHeader
        eyebrow="Restaurante"
        title="Visão geral"
        description="Os números vêm da API. Um período sem pedidos aparece vazio, sem valores inventados."
        actions={
          <div className="flex gap-2">
            {[7, 30].map((option) => (
              <button key={option} type="button" className="min-h-11 rounded-[8px] bg-surface px-3 text-sm font-semibold" onClick={() => setDays(option)}>
                {option} dias
              </button>
            ))}
          </div>
        }
      />
      {query.isLoading ? <p>Carregando indicadores…</p> : null}
      {query.isError ? <ErrorState onRetry={() => void query.refetch()} /> : null}
      {query.data ? (
        <>
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Metric label="Receita bruta simulada" value={<Money cents={query.data.grossRevenueCents} />} />
            <Metric label="Pedidos do dia" value={String(query.data.ordersToday)} />
            <Metric label="Em andamento" value={String(query.data.ordersInProgress)} />
            <Metric label="Ticket médio" value={<Money cents={query.data.averageTicketCents} />} />
            <Metric label="Cancelamentos" value={String(query.data.cancellations)} />
            <Metric label="Preparo médio" value={query.data.averagePrepMinutes == null ? "—" : `${query.data.averagePrepMinutes} min`} />
          </dl>
          {query.data.alerts.length > 0 ? (
            <ul className="grid gap-2">
              {query.data.alerts.map((alert) => (
                <li key={alert.id} className="rounded-[12px] bg-warning-bg px-3 py-2 text-sm text-warning">
                  {alert.message}
                </li>
              ))}
            </ul>
          ) : null}
          <SalesChart points={query.data.series ?? []} />
          <section>
            <h2 className="mb-3 font-semibold">Mais vendidos</h2>
            {query.data.topProducts.length === 0 ? <EmptyState title="Sem produtos vendidos no período" /> : null}
            <ul className="grid gap-2 text-sm">
              {query.data.topProducts.map((product) => (
                <li key={product.productId} className="flex justify-between">
                  <span>{product.name}</span>
                  <span className="tabular-nums">{product.quantity}</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : null}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-[16px] bg-surface px-4 py-3 shadow-lift">
      <dt className="text-xs text-ink-soft">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

export function OrderBoard() {
  const queryClient = useQueryClient();
  const [column, setColumn] = useState<BoardColumnId>("new");
  const [fresh, setFresh] = useState<string[]>([]);
  const seen = useRef(new Set<string>());
  const active = useQuery({
    queryKey: ["merchant-orders", "active"],
    queryFn: () => apiFetch("/merchant/orders?scope=active", orderListSchema),
    refetchInterval: 15_000,
  });
  const done = useQuery({
    queryKey: ["merchant-orders", "done"],
    queryFn: () => apiFetch("/merchant/orders?scope=done", orderListSchema),
  });

  useEffect(() => {
    let socket: Socket | undefined;
    let cancelled = false;
    void (async () => {
      const response = await fetch("/api/backend/realtime/ticket", { method: "POST" });
      if (!response.ok || cancelled) return;
      const ticket = realtimeTicketSchema.safeParse(await response.json());
      if (!ticket.success || cancelled) return;
      socket = io(ticket.data.url, { auth: { ticket: ticket.data.ticket }, transports: ["websocket"] });
      socket.on("connect", () => {
        socket?.emit("subscribe", { room: "merchant:current" });
        void queryClient.invalidateQueries({ queryKey: ["merchant-orders"] });
      });
      socket.on("order.event", (payload: unknown) => {
        const event = realtimeEventSchema.safeParse(payload);
        if (!event.success || seen.current.has(event.data.id)) return;
        seen.current.add(event.data.id);
        if (event.data.type === "order.created") {
          setFresh((current) => [...current, event.data.orderId]);
          window.setTimeout(() => setFresh((current) => current.filter((id) => id !== event.data.orderId)), 8000);
        }
        void queryClient.invalidateQueries({ queryKey: ["merchant-orders"] });
      });
    })();
    return () => {
      cancelled = true;
      socket?.disconnect();
    };
  }, [queryClient]);

  const orders = [...(active.data?.items ?? []), ...(done.data?.items ?? [])];
  const grouped = columns.map((entry) => ({
    ...entry,
    orders: orders.filter((order) => boardColumnForStatus(order.status) === entry.id),
  }));

  async function transition(order: Order, action: "accept" | "reject" | "start" | "ready") {
    const prepMinutes = action === "accept" ? Number(window.prompt("Tempo estimado de preparo, em minutos") ?? "") : undefined;
    const reason = action === "reject" ? window.prompt("Motivo da rejeição") ?? "" : undefined;
    if (action === "accept" && (!prepMinutes || prepMinutes < 1)) return;
    if (action === "reject" && !reason) return;
    const status = action === "accept" ? "CONFIRMED" : action === "reject" ? "REJECTED" : action === "start" ? "PREPARING" : "READY";
    await apiSend(`/merchant/orders/${order.id}/status`, {
      method: "PATCH",
      body: { status, prepMinutes, reason },
    });
    await queryClient.invalidateQueries({ queryKey: ["merchant-orders"] });
  }

  if (active.isLoading) return <p>Carregando pedidos…</p>;
  if (active.isError) return <ErrorState onRetry={() => void active.refetch()} />;

  return (
    <div className="grid gap-4">
      <PageHeader title="Pedidos" description="Novos pedidos entram pela API. O destaque some depois de alguns segundos." />
      <div className="flex gap-2 overflow-auto lg:hidden">
        {grouped.map((entry) => (
          <button key={entry.id} type="button" className="min-h-11 shrink-0 rounded-full bg-surface px-3 text-sm font-semibold" onClick={() => setColumn(entry.id)}>
            {entry.title} ({entry.orders.length})
          </button>
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-6">
        {grouped.map((entry) => (
          <section key={entry.id} className={entry.id === column ? "grid gap-2" : "hidden gap-2 lg:grid"}>
            <h2 className="text-sm font-semibold">
              {entry.title} <span className="text-ink-soft">{entry.orders.length}</span>
            </h2>
            {entry.orders.length === 0 ? <p className="text-xs text-ink-soft">Nenhum pedido.</p> : null}
            {entry.orders.map((order) => (
              <article key={order.id} className="grid gap-2 rounded-[12px] bg-surface p-3 text-sm shadow-lift">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{order.number ?? order.id.slice(0, 6)}</span>
                  {fresh.includes(order.id) ? <span className="size-2 rounded-full bg-action-brand" aria-label="Pedido novo" /> : null}
                </div>
                <p>{order.customerName ?? "Cliente"}</p>
                <p className="text-ink-soft">{formatDateTime(order.createdAt ?? "")}</p>
                <Money cents={order.totalCents} />
                <StatusBadge status={order.status} label={orderStatusLabel(order.status)} />
                <div className="flex flex-wrap gap-2">
                  {merchantOrderActions(order.status as OrderStatus).map((action) => (
                    <button key={action} type="button" className="min-h-11 rounded-[8px] bg-ink px-3 text-xs font-semibold text-paper" onClick={() => void transition(order, action)}>
                      {action === "accept" ? "Aceitar" : action === "reject" ? "Rejeitar" : action === "start" ? "Preparar" : "Pronto"}
                    </button>
                  ))}
                </div>
              </article>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
