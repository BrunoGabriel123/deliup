"use client";

import { deliverySchema, profilePatchSchema } from "@deliup/contracts";
import { Button, EmptyState, ErrorState, Field, Input, PageHeader, Switch } from "@deliup/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import type { z as zod } from "zod";
import { apiFetch, apiSend } from "@/lib/api";

const listSchema = z.object({ items: z.array(deliverySchema) });

export function CourierHome() {
  const assigned = useQuery({ queryKey: ["courier-assigned"], queryFn: () => apiFetch("/courier/deliveries?scope=assigned", listSchema) });
  const active = useQuery({ queryKey: ["courier-active"], queryFn: () => apiFetch("/courier/deliveries?scope=active", listSchema) });
  const [available, setAvailable] = useState(true);
  return (
    <div className="grid gap-4">
      <PageHeader title="Suas entregas" description="Somente o que a API atribuir. Sem mapa e sem valores que ela não enviar." />
      <Switch
        id="availability"
        label={available ? "Disponível" : "Indisponível"}
        checked={available}
        onCheckedChange={(checked) => {
          setAvailable(checked);
          void apiSend("/courier/availability", { method: "PATCH", body: { available: checked } });
        }}
      />
      <DeliveryList title="Atribuídas" query={assigned} />
      <DeliveryList title="Em andamento" query={active} />
    </div>
  );
}

function DeliveryList({
  title,
  query,
}: {
  title: string;
  query: ReturnType<typeof useQuery<z.infer<typeof listSchema>>>;
}) {
  return (
    <section className="grid gap-2">
      <h2 className="font-semibold">{title}</h2>
      {query.isError ? <ErrorState onRetry={() => void query.refetch()} /> : null}
      {(query.data?.items.length ?? 0) === 0 && !query.isLoading ? <p className="text-sm text-ink-soft">Nada por aqui.</p> : null}
      {query.data?.items.map((delivery) => (
        <Link key={delivery.id} href={`/entregador/entrega/${delivery.id}`} className="rounded-[12px] bg-surface p-3 text-sm shadow-lift">
          <span className="block font-semibold">{delivery.restaurantName}</span>
          <span className="text-ink-soft">{delivery.status}</span>
        </Link>
      ))}
    </section>
  );
}

export function OfferList() {
  const query = useQuery({ queryKey: ["offers"], queryFn: () => apiFetch("/courier/offers", listSchema) });
  if (query.isLoading) return <p>Carregando ofertas…</p>;
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />;
  if ((query.data?.items.length ?? 0) === 0) return <EmptyState title="Nenhuma oferta" description="Quando a loja atribuir uma entrega, ela aparece aqui." />;
  return (
    <div className="grid gap-3">
      <h1 className="text-2xl font-semibold">Ofertas</h1>
      {query.data?.items.map((offer) => (
        <article key={offer.id} className="grid gap-2 rounded-[16px] bg-surface p-4">
          <h2 className="font-semibold">{offer.restaurantName}</h2>
          <p className="text-sm">Coleta: {offer.pickupAddress}</p>
          <p className="text-sm">Destino: {offer.dropoffAddress}</p>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" onClick={() => void apiSend(`/courier/offers/${offer.id}/accept`, { method: "POST" }).then(() => query.refetch())}>
              Aceitar
            </Button>
            <Button type="button" variant="quiet" onClick={() => void apiSend(`/courier/offers/${offer.id}/decline`, { method: "POST" }).then(() => query.refetch())}>
              Recusar
            </Button>
          </div>
        </article>
      ))}
    </div>
  );
}

export function DeliveryDetail({ id }: { id: string }) {
  const query = useQuery({ queryKey: ["delivery", id], queryFn: () => apiFetch(`/courier/deliveries/${id}`, deliverySchema) });
  const [reason, setReason] = useState("");
  if (query.isLoading) return <p>Carregando entrega…</p>;
  if (query.isError || !query.data) return <ErrorState onRetry={() => void query.refetch()} />;
  const delivery = query.data;
  return (
    <div className="grid gap-4">
      <h1 className="text-2xl font-semibold">{delivery.restaurantName}</h1>
      <p className="text-sm">Coleta: {delivery.pickupAddress}</p>
      <p className="text-sm">Destino: {delivery.dropoffAddress}</p>
      {delivery.customerPhone ? <a className="text-sm font-semibold underline" href={`tel:${delivery.customerPhone}`}>Ligar para o cliente</a> : <p className="text-sm text-ink-soft">Contato só aparece quando a API autorizar.</p>}
      <Button type="button" onClick={() => void apiSend(`/courier/deliveries/${id}/pickup`, { method: "POST" }).then(() => query.refetch())}>
        Confirmar coleta
      </Button>
      <Button type="button" onClick={() => void apiSend(`/courier/deliveries/${id}/deliver`, { method: "POST" }).then(() => query.refetch())}>
        Confirmar entrega
      </Button>
      <Field label="Motivo da falha" htmlFor="fail">
        <Input id="fail" value={reason} onChange={(event) => setReason(event.target.value)} />
      </Field>
      <Button type="button" variant="destructive" onClick={() => void apiSend(`/courier/deliveries/${id}/fail`, { method: "POST", body: { reason } }).then(() => query.refetch())}>
        Registrar falha
      </Button>
    </div>
  );
}

export function CourierHistory() {
  const query = useQuery({ queryKey: ["courier-history"], queryFn: () => apiFetch("/courier/history", listSchema) });
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />;
  return (
    <div className="grid gap-3">
      <h1 className="text-2xl font-semibold">Histórico</h1>
      {(query.data?.items ?? []).map((delivery) => (
        <Link key={delivery.id} href={`/entregador/entrega/${delivery.id}`} className="text-sm">
          {delivery.restaurantName} · {delivery.status}
        </Link>
      ))}
      {(query.data?.items.length ?? 0) === 0 && !query.isLoading ? <EmptyState title="Sem entregas concluídas" /> : null}
    </div>
  );
}

export function CourierProfile() {
  const form = useForm<zod.infer<typeof profilePatchSchema>>({ resolver: zodResolver(profilePatchSchema), defaultValues: { name: "" } });
  return (
    <form
      className="grid gap-3"
      onSubmit={form.handleSubmit(async (values) => {
        await apiSend("/courier/profile", { method: "PATCH", body: values });
      })}
    >
      <h1 className="text-2xl font-semibold">Perfil</h1>
      <Field label="Nome" htmlFor="name" error={form.formState.errors.name?.message}>
        <Input id="name" {...form.register("name")} />
      </Field>
      <Button type="submit">Salvar</Button>
      <Button
        type="button"
        variant="quiet"
        onClick={() => void fetch("/api/auth/logout", { method: "POST" }).then(() => (window.location.href = "/entrar"))}
      >
        Sair
      </Button>
    </form>
  );
}
