"use client";

import { orderSchema, realtimeEventSchema, realtimeTicketSchema, reviewInputSchema, type Order } from "@deliup/contracts";
import { Button, EmptyState, ErrorState, Field, Money, StatusBadge, Textarea } from "@deliup/ui";
import { formatDateTime, orderStatusLabel } from "@deliup/utils";
import { z } from "zod";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { io, type Socket } from "socket.io-client";
import type { z } from "zod";
import { apiFetch, apiSend } from "@/lib/api";

const zOrders = z.object({ items: z.array(orderSchema), nextCursor: z.string().nullable().optional() });

export function useOrderChannel(orderId: string) {
  const queryClient = useQueryClient();
  const seen = useRef(new Set<string>());
  const [connected, setConnected] = useState(false);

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
        setConnected(true);
        socket?.emit("subscribe", { room: `order:${orderId}` });
        void queryClient.invalidateQueries({ queryKey: ["order", orderId] });
      });
      socket.on("disconnect", () => setConnected(false));
      socket.on("order.event", (payload: unknown) => {
        const event = realtimeEventSchema.safeParse(payload);
        if (!event.success || seen.current.has(event.data.id) || event.data.orderId !== orderId) return;
        seen.current.add(event.data.id);
        void queryClient.invalidateQueries({ queryKey: ["order", orderId] });
      });
    })();
    return () => {
      cancelled = true;
      socket?.disconnect();
    };
  }, [orderId, queryClient]);

  return connected;
}

export function OrderTimeline({ order }: { order: Order }) {
  const events = order.timeline ?? [];
  if (events.length === 0) {
    return <StatusBadge status={order.status} label={orderStatusLabel(order.status)} />;
  }
  return (
    <ol className="grid gap-3">
      {events.map((event) => (
        <li key={event.id} className="flex flex-wrap items-center gap-3">
          <StatusBadge status={event.status} label={orderStatusLabel(event.status)} />
          <time dateTime={event.occurredAt} className="text-sm text-ink-soft">
            {formatDateTime(event.occurredAt)}
          </time>
          {event.note ? <span className="text-sm">{event.note}</span> : null}
        </li>
      ))}
    </ol>
  );
}

export function OrderDetail({ orderId }: { orderId: string }) {
  const connected = useOrderChannel(orderId);
  const query = useQuery({
    queryKey: ["order", orderId],
    queryFn: () => apiFetch(`/orders/${orderId}`, orderSchema),
    refetchInterval: connected ? false : 15_000,
  });
  const form = useForm<z.infer<typeof reviewInputSchema>>({ resolver: zodResolver(reviewInputSchema) });
  const [reviewMessage, setReviewMessage] = useState<string | null>(null);

  if (query.isLoading) return <p>Carregando pedido…</p>;
  if (query.isError || !query.data) return <ErrorState onRetry={() => void query.refetch()} />;
  const order = query.data;

  return (
    <div className="grid gap-6">
      <header className="grid gap-2">
        <h1 className="text-[28px] font-semibold">{order.restaurantName}</h1>
        <p className="text-sm text-ink-soft">{connected ? "Atualização em tempo real ligada." : "Sem socket. Os dados são reconsultados pela API."}</p>
        <StatusBadge status={order.status} label={orderStatusLabel(order.status)} />
      </header>
      <OrderTimeline order={order} />
      <section className="grid gap-2">
        <h2 className="font-semibold">Itens</h2>
        {order.items.map((item) => (
          <p key={item.id} className="flex justify-between text-sm">
            <span>
              {item.quantity}× {item.name}
            </span>
            <Money cents={item.totalCents} />
          </p>
        ))}
        <p className="flex justify-between font-semibold">
          <span>Total do pedido</span>
          <Money cents={order.totalCents} />
        </p>
      </section>
      <section className="text-sm">
        <h2 className="font-semibold">Entrega</h2>
        <p>{order.fulfillment === "pickup" ? "Retirada na loja" : order.addressLine ?? "Endereço registrado no pedido"}</p>
        {order.courier ? (
          <p className="mt-1">
            Entregador: {order.courier.name}
            {order.courier.phone ? ` · ${order.courier.phone}` : ""}
          </p>
        ) : null}
        {order.supportPhone ? (
          <a className="mt-2 inline-block font-semibold underline" href={`tel:${order.supportPhone}`}>
            Falar com o restaurante
          </a>
        ) : (
          <p className="mt-2 text-ink-soft">Se precisar de ajuda, use o telefone do restaurante quando ele vier no pedido.</p>
        )}
      </section>
      {order.canReorder ? (
        <Button
          type="button"
          variant="secondary"
          onClick={() => void apiSend(`/orders/${order.id}/reorder`, { method: "POST" })}
        >
          Repetir pedido
        </Button>
      ) : null}
      {order.status === "DELIVERED" ? (
        order.canReview === false ? (
          <p className="text-sm">Esta entrega já foi avaliada.</p>
        ) : (
          <form
            className="grid max-w-lg gap-3"
            onSubmit={form.handleSubmit(async (values) => {
              setReviewMessage(null);
              try {
                await apiSend(`/orders/${order.id}/review`, { method: "POST", body: values });
                setReviewMessage("Avaliação registrada.");
                void query.refetch();
              } catch {
                setReviewMessage("Não foi possível registrar a avaliação.");
              }
            })}
          >
            <Field label="Nota de 1 a 5" htmlFor="rating" error={form.formState.errors.rating?.message}>
              <input id="rating" type="number" min={1} max={5} className="min-h-11 w-24 rounded-[8px] border border-line px-3" {...form.register("rating", { valueAsNumber: true })} />
            </Field>
            <Field label="Comentário" htmlFor="comment">
              <Textarea id="comment" {...form.register("comment")} />
            </Field>
            {reviewMessage ? <p className="text-sm">{reviewMessage}</p> : null}
            <Button type="submit" loading={form.formState.isSubmitting}>
              Enviar avaliação
            </Button>
          </form>
        )
      ) : null}
    </div>
  );
}

export function OrdersScreen() {
  const query = useQuery({
    queryKey: ["orders"],
    queryFn: () => apiFetch("/orders", zOrders),
  });
  if (query.isLoading) return <p>Carregando pedidos…</p>;
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />;
  const items = query.data?.items ?? [];
  const active = items.filter((order) => !["DELIVERED", "CANCELLED", "REJECTED", "DELIVERY_FAILED"].includes(order.status));
  const past = items.filter((order) => !active.includes(order));
  if (items.length === 0) return <EmptyState title="Você ainda não tem pedidos" description="Quando a API registrar um pedido, ele aparece aqui." />;
  return (
    <div className="grid gap-8">
      <OrderGroup title="Em andamento" orders={active} />
      <OrderGroup title="Anteriores" orders={past} />
    </div>
  );
}

function OrderGroup({ title, orders }: { title: string; orders: Order[] }) {
  return (
    <section className="grid gap-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      {orders.length === 0 ? <p className="text-sm text-ink-soft">Nenhum pedido neste grupo.</p> : null}
      {orders.map((order) => (
        <Link key={order.id} href={`/pedidos/${order.id}`} className="grid gap-1 rounded-[16px] bg-surface p-4 shadow-lift">
          <span className="font-semibold">{order.restaurantName}</span>
          <span className="text-sm text-ink-soft">{formatDateTime(order.createdAt)}</span>
          <span className="flex items-center justify-between">
            <StatusBadge status={order.status} label={orderStatusLabel(order.status)} />
            <Money cents={order.totalCents} />
          </span>
        </Link>
      ))}
    </section>
  );
}
