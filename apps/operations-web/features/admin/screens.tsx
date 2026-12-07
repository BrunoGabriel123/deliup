"use client";

import { adminMetricsSchema, adminRestaurantSchema, adminUserSchema, auditEventSchema, orderSchema } from "@deliup/contracts";
import { Button, EmptyState, ErrorState, Money, PageHeader, StatusBadge, Table, THead, Td, Th } from "@deliup/ui";
import { formatDateTime, orderStatusLabel } from "@deliup/utils";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { z } from "zod";
import { apiFetch, apiSend } from "@/lib/api";

export function PlansNotice() {
  return (
    <div className="grid gap-3">
      <PageHeader title="Planos" eyebrow="Fora do MVP" description="Cobrança, mensalidade e assinatura não fazem parte desta versão." />
      <EmptyState
        title="Nenhum plano contratado por aqui"
        description="Esta tela não lista preços nem assinaturas fictícias. A gestão de planos entra quando existir o contrato GET /admin/plans."
      />
    </div>
  );
}

export function SupportNotice() {
  return (
    <div className="grid gap-3">
      <PageHeader title="Suporte" description="O blueprint não define um módulo de chamados. Nada aqui é um ticket real." />
      <EmptyState
        title="Módulo de suporte não contratado"
        description="Use a auditoria e os pedidos com falha para investigar. Um módulo de chamados só nasce se o backend for aprovado antes."
        action={
          <Link href="/admin/auditoria" className="font-semibold underline">
            Abrir auditoria
          </Link>
        }
      />
    </div>
  );
}

export function AdminHome() {
  const query = useQuery({ queryKey: ["admin-metrics"], queryFn: () => apiFetch("/admin/metrics", adminMetricsSchema) });
  if (query.isLoading) return <p>Carregando indicadores…</p>;
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />;
  if (!query.data) return null;
  const data = query.data;
  return (
    <div className="grid gap-4">
      <PageHeader title="Plataforma" description="Indicadores globais devolvidos pela API." />
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Restaurantes" value={String(data.restaurants)} />
        <Stat label="Ativos" value={String(data.activeRestaurants)} />
        <Stat label="Usuários" value={String(data.users)} />
        <Stat label="Pedidos" value={String(data.orders)} />
        <Stat label="Receita bruta simulada" value={<Money cents={data.grossRevenueCents} />} />
        <Stat label="Cancelamentos" value={String(data.cancellations)} />
        <Stat label="Crescimento" value={data.growthPercent == null ? "—" : `${data.growthPercent}%`} />
      </dl>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-[12px] bg-surface px-3 py-3">
      <dt className="text-xs text-ink-soft">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

const restaurantsSchema = z.object({ items: z.array(adminRestaurantSchema), nextCursor: z.string().nullable().optional() });

export function RestaurantModeration() {
  const query = useQuery({ queryKey: ["admin-restaurants"], queryFn: () => apiFetch("/admin/restaurants", restaurantsSchema) });
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />;
  return (
    <div className="grid gap-4">
      <PageHeader title="Restaurantes" />
      <Table>
        <THead>
          <tr>
            <Th>Nome</Th>
            <Th>Status</Th>
            <Th>Ação</Th>
          </tr>
        </THead>
        <tbody>
          {(query.data?.items ?? []).map((restaurant) => (
            <tr key={restaurant.id}>
              <Td>{restaurant.name}</Td>
              <Td>{restaurant.status}</Td>
              <Td>
                <Button
                  type="button"
                  variant="quiet"
                  onClick={() =>
                    void apiSend(`/admin/restaurants/${restaurant.id}/status`, {
                      method: "PATCH",
                      body: { status: restaurant.status === "active" ? "suspended" : "active" },
                    }).then(() => query.refetch())
                  }
                >
                  {restaurant.status === "active" ? "Suspender" : "Aprovar"}
                </Button>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  );
}

const usersSchema = z.object({ items: z.array(adminUserSchema), nextCursor: z.string().nullable().optional() });

export function UserModeration() {
  const query = useQuery({ queryKey: ["admin-users"], queryFn: () => apiFetch("/admin/users", usersSchema) });
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />;
  return (
    <div className="grid gap-4">
      <PageHeader title="Usuários" />
      {(query.data?.items ?? []).map((user) => (
        <article key={user.id} className="flex items-center justify-between rounded-[12px] bg-surface px-3 py-2 text-sm">
          <span>
            {user.name} · {user.email} · {user.roles.join(", ") || "sem papel"} · {user.status}
          </span>
          <Button
            type="button"
            variant="quiet"
            onClick={() =>
              void apiSend(`/admin/users/${user.id}/status`, {
                method: "PATCH",
                body: { status: user.status === "active" ? "suspended" : "active" },
              }).then(() => query.refetch())
            }
          >
            {user.status === "active" ? "Suspender" : "Reativar"}
          </Button>
        </article>
      ))}
    </div>
  );
}

const ordersSchema = z.object({ items: z.array(orderSchema), nextCursor: z.string().nullable().optional() });

export function GlobalOrders() {
  const query = useQuery({ queryKey: ["admin-orders"], queryFn: () => apiFetch("/admin/orders", ordersSchema) });
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />;
  return (
    <div className="grid gap-3">
      <PageHeader title="Pedidos globais" description="Consulta. A operação do pedido continua no restaurante." />
      {(query.data?.items ?? []).map((order) => (
        <article key={order.id} className="grid gap-1 rounded-[12px] bg-surface p-3 text-sm">
          <span className="font-semibold">{order.restaurantName}</span>
          <span>{order.customerName ?? "Cliente"}</span>
          <StatusBadge status={order.status} label={orderStatusLabel(order.status)} />
          <Money cents={order.totalCents} />
        </article>
      ))}
    </div>
  );
}

const auditSchema = z.object({ items: z.array(auditEventSchema), nextCursor: z.string().nullable().optional() });

export function AuditScreen() {
  const query = useQuery({ queryKey: ["audit"], queryFn: () => apiFetch("/admin/audit", auditSchema) });
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />;
  return (
    <div className="grid gap-3">
      <PageHeader title="Auditoria" />
      {(query.data?.items ?? []).map((event) => (
        <article key={event.id} className="text-sm">
          <p>
            {formatDateTime(event.occurredAt)} · {event.actorName} · {event.action}
          </p>
          {event.before != null || event.after != null ? (
            <pre className="mt-1 overflow-auto rounded-[8px] bg-surface p-2 text-xs">{JSON.stringify({ before: event.before, after: event.after }, null, 2)}</pre>
          ) : null}
        </article>
      ))}
      {(query.data?.items.length ?? 0) === 0 && !query.isLoading ? <EmptyState title="Nenhum evento" /> : null}
    </div>
  );
}
