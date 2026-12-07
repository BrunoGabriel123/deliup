"use client";

import {
  categoryWriteSchema,
  couponSchema,
  couponWriteSchema,
  deliverySchema,
  menuCategorySchema,
  productWriteSchema,
  scheduleSchema,
  teamMemberSchema,
} from "@deliup/contracts";
import { Button, ConfirmDialog, EmptyState, ErrorState, Field, Input, PageHeader, Switch, Textarea } from "@deliup/ui";
import { centsFromInput, formatCents } from "@deliup/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import type { z as zod } from "zod";
import { apiFetch, apiSend } from "@/lib/api";
import { OverviewScreen } from "@/features/merchant/orders";

const categoriesSchema = z.object({
  items: z.array(menuCategorySchema.pick({ id: true, name: true, description: true }).extend({ active: z.boolean().default(true), productCount: z.number().int().optional() })),
});

export function CategoryManager() {
  const query = useQuery({ queryKey: ["categories"], queryFn: () => apiFetch("/merchant/catalog/categories", categoriesSchema) });
  const form = useForm<zod.infer<typeof categoryWriteSchema>>({
    resolver: zodResolver(categoryWriteSchema),
    defaultValues: { name: "", active: true },
  });
  const [removing, setRemoving] = useState<string | null>(null);
  if (query.isLoading) return <p>Carregando categorias…</p>;
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />;
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div>
        <PageHeader title="Categorias" description="A exclusão só conclui se a API permitir. Categoria com produtos pede reatribuição no servidor." />
        <ul className="mt-4 grid gap-2">
          {query.data?.items.map((category) => (
            <li key={category.id} className="flex items-center justify-between rounded-[12px] bg-surface px-3 py-2">
              <span>
                {category.name}
                {category.productCount ? <span className="ml-2 text-xs text-ink-soft">{category.productCount} produtos</span> : null}
              </span>
              <Button type="button" variant="quiet" onClick={() => setRemoving(category.id)}>
                Excluir
              </Button>
            </li>
          ))}
        </ul>
      </div>
      <form
        className="grid gap-3"
        onSubmit={form.handleSubmit(async (values) => {
          await apiSend("/merchant/catalog/categories", { method: "POST", body: values });
          form.reset({ name: "", active: true });
          await query.refetch();
        })}
      >
        <Field label="Nome" htmlFor="name" error={form.formState.errors.name?.message}>
          <Input id="name" {...form.register("name")} />
        </Field>
        <Button type="submit" loading={form.formState.isSubmitting}>
          Adicionar categoria
        </Button>
      </form>
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={() => setRemoving(null)}
        title="Excluir categoria"
        description="A API recusa a exclusão se ainda houver produtos ligados."
        confirmLabel="Excluir categoria"
        destructive
        onConfirm={() => {
          if (!removing) return;
          void apiSend(`/merchant/catalog/categories/${removing}`, { method: "DELETE" }).finally(() => {
            setRemoving(null);
            void query.refetch();
          });
        }}
      />
    </div>
  );
}

const productListSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      priceCents: z.number().int(),
      available: z.boolean(),
      categoryId: z.string(),
    }),
  ),
});

export function ProductList() {
  const query = useQuery({ queryKey: ["products"], queryFn: () => apiFetch("/merchant/catalog/products", productListSchema) });
  if (query.isLoading) return <p>Carregando produtos…</p>;
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />;
  return (
    <div className="grid gap-4">
      <PageHeader
        title="Produtos"
        actions={
          <Link href="/gestor/produtos/novo" className="inline-flex min-h-11 items-center rounded-[8px] bg-action-fill px-4 text-sm font-semibold text-white">
            Novo produto
          </Link>
        }
      />
      {(query.data?.items.length ?? 0) === 0 ? <EmptyState title="Nenhum produto" /> : null}
      <ul className="grid gap-2">
        {query.data?.items.map((product) => (
          <li key={product.id}>
            <Link href={`/gestor/produtos/${product.id}`} className="flex items-center justify-between rounded-[12px] bg-surface px-3 py-3">
              <span>{product.name}</span>
              <span className="text-sm">{formatCents(product.priceCents)} · {product.available ? "disponível" : "pausado"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ProductForm({ productId }: { productId?: string }) {
  const categories = useQuery({ queryKey: ["categories"], queryFn: () => apiFetch("/merchant/catalog/categories", categoriesSchema) });
  const form = useForm<zod.infer<typeof productWriteSchema>>({
    resolver: zodResolver(productWriteSchema),
    defaultValues: { name: "", priceCents: 0, categoryId: "", available: true },
  });
  const [price, setPrice] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  return (
    <form
      className="grid max-w-xl gap-3"
      onSubmit={form.handleSubmit(async (values) => {
        const priceCents = centsFromInput(price);
        if (priceCents === null) {
          setMessage("Informe o preço em reais, como 32,90.");
          return;
        }
        const body = { ...values, priceCents };
        if (productId) await apiSend(`/merchant/catalog/products/${productId}`, { method: "PATCH", body });
        else await apiSend("/merchant/catalog/products", { method: "POST", body });
        setMessage("Salvo na API.");
      })}
    >
      <PageHeader title={productId ? "Editar produto" : "Novo produto"} />
      <Field label="Nome" htmlFor="name" error={form.formState.errors.name?.message}>
        <Input id="name" {...form.register("name")} />
      </Field>
      <Field label="Descrição" htmlFor="description">
        <Textarea id="description" {...form.register("description")} />
      </Field>
      <Field label="Preço" htmlFor="price" hint="Guardado em centavos. Ex.: 32,90">
        <Input id="price" inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} />
      </Field>
      <Field label="Categoria" htmlFor="categoryId" error={form.formState.errors.categoryId?.message}>
        <select id="categoryId" className="min-h-11 rounded-[8px] border border-line bg-surface px-3" {...form.register("categoryId")}>
          <option value="">Selecione</option>
          {categories.data?.items.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </Field>
      <Switch id="available" label="Disponível" checked={form.watch("available")} onCheckedChange={(checked) => form.setValue("available", checked)} />
      {message ? <p className="text-sm">{message}</p> : null}
      <Button type="submit" loading={form.formState.isSubmitting}>
        Salvar produto
      </Button>
    </form>
  );
}

export function MenuManager() {
  const query = useQuery({ queryKey: ["products"], queryFn: () => apiFetch("/merchant/catalog/products", productListSchema) });
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />;
  return (
    <div className="grid gap-4">
      <PageHeader title="Cardápio" description="Disponibilidade e preço rápido. A vitrine pública continua em /lojas." />
      {(query.data?.items ?? []).map((product) => (
        <div key={product.id} className="flex items-center justify-between gap-3 rounded-[12px] bg-surface px-3 py-2">
          <span>{product.name}</span>
          <Switch
            id={`av-${product.id}`}
            label={product.available ? "Ativo" : "Pausado"}
            checked={product.available}
            onCheckedChange={(checked) => {
              void apiSend(`/merchant/catalog/products/${product.id}`, { method: "PATCH", body: { available: checked } }).then(() => query.refetch());
            }}
          />
        </div>
      ))}
    </div>
  );
}

const couponListSchema = z.object({ items: z.array(couponSchema) });

export function CouponManager() {
  const query = useQuery({ queryKey: ["coupons"], queryFn: () => apiFetch("/merchant/coupons", couponListSchema) });
  const form = useForm<zod.infer<typeof couponWriteSchema>>({
    resolver: zodResolver(couponWriteSchema),
    defaultValues: { code: "", type: "percent", value: 10, active: true },
  });
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div>
        <PageHeader title="Cupons" />
        <ul className="mt-4 grid gap-2 text-sm">
          {(query.data?.items ?? []).map((coupon) => (
            <li key={coupon.id} className="rounded-[12px] bg-surface px-3 py-2">
              {coupon.code} · {coupon.type === "percent" ? `${coupon.value}%` : formatCents(coupon.value)} · {coupon.active ? "ativo" : "inativo"}
              {coupon.usedCount != null ? ` · ${coupon.usedCount} usos` : ""}
            </li>
          ))}
        </ul>
      </div>
      <form
        className="grid gap-3"
        onSubmit={form.handleSubmit(async (values) => {
          await apiSend("/merchant/coupons", { method: "POST", body: values });
          await query.refetch();
        })}
      >
        <Field label="Código" htmlFor="code">
          <Input id="code" {...form.register("code")} />
        </Field>
        <Field label="Tipo" htmlFor="type">
          <select id="type" className="min-h-11 rounded-[8px] border border-line px-3" {...form.register("type")}>
            <option value="percent">Percentual</option>
            <option value="fixed">Valor em centavos</option>
          </select>
        </Field>
        <Field label="Valor" htmlFor="value">
          <Input id="value" type="number" {...form.register("value", { valueAsNumber: true })} />
        </Field>
        <Button type="submit">Criar cupom</Button>
      </form>
    </div>
  );
}

export function ScheduleEditor() {
  const query = useQuery({ queryKey: ["schedule"], queryFn: () => apiFetch("/merchant/schedule", scheduleSchema) });
  if (query.isLoading) return <p>Carregando horários…</p>;
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />;
  const schedule = query.data;
  if (!schedule) return null;
  return (
    <div className="grid gap-4">
      <PageHeader title="Horários" description="A grade é salva na API. Fechar manualmente não apaga os horários da semana." />
      <ul className="grid gap-2 text-sm">
        {schedule.days.map((day) => (
          <li key={day.weekday} className="rounded-[12px] bg-surface px-3 py-2">
            {day.weekday}: {day.closed ? "fechado" : day.intervals.map((interval) => `${interval.start}–${interval.end}`).join(", ") || "sem intervalo"}
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <Button type="button" onClick={() => void apiSend("/merchant/availability", { method: "POST", body: { open: true } })}>
          Abrir agora
        </Button>
        <Button type="button" variant="secondary" onClick={() => void apiSend("/merchant/availability", { method: "POST", body: { open: false } })}>
          Fechar agora
        </Button>
      </div>
    </div>
  );
}

const deliveryListSchema = z.object({ items: z.array(deliverySchema) });

export function DeliveryDesk() {
  const query = useQuery({ queryKey: ["merchant-deliveries"], queryFn: () => apiFetch("/merchant/deliveries", deliveryListSchema) });
  const [courierId, setCourierId] = useState("");
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />;
  return (
    <div className="grid gap-4">
      <PageHeader title="Entregas" description="Atribuição manual, sem mapa. O entregador atualiza a coleta e a conclusão." />
      {(query.data?.items ?? []).map((delivery) => (
        <article key={delivery.id} className="grid gap-1 rounded-[12px] bg-surface p-3 text-sm">
          <p className="font-semibold">{delivery.restaurantName}</p>
          <p>Coleta: {delivery.pickupAddress}</p>
          <p>Destino: {delivery.dropoffAddress}</p>
          <p>Status: {delivery.status}</p>
          <p>{delivery.courierName ? `Entregador: ${delivery.courierName}` : "Sem entregador"}</p>
          {delivery.failureReason ? <p className="text-danger">{delivery.failureReason}</p> : null}
          <div className="flex gap-2">
            <Input aria-label="Id do entregador" value={courierId} onChange={(event) => setCourierId(event.target.value)} />
            <Button
              type="button"
              onClick={() => void apiSend(`/merchant/deliveries/${delivery.id}/assign`, { method: "POST", body: { courierId } }).then(() => query.refetch())}
            >
              Atribuir
            </Button>
          </div>
        </article>
      ))}
      {(query.data?.items.length ?? 0) === 0 && !query.isLoading ? <EmptyState title="Nenhuma entrega" /> : null}
    </div>
  );
}

const teamSchema = z.object({ items: z.array(teamMemberSchema) });

export function TeamManager() {
  const query = useQuery({ queryKey: ["team"], queryFn: () => apiFetch("/merchant/members", teamSchema) });
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("operator");
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />;
  return (
    <div className="grid gap-4">
      <PageHeader title="Equipe" description="Convites e papéis seguem o que a API aceitar." />
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void apiSend("/merchant/members", { method: "POST", body: { email, role } }).then(() => query.refetch());
        }}
      >
        <Input aria-label="E-mail" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        <select aria-label="Papel" className="min-h-11 rounded-[8px] border border-line px-3" value={role} onChange={(event) => setRole(event.target.value)}>
          <option value="operator">Operador</option>
          <option value="manager">Gestor</option>
        </select>
        <Button type="submit">Vincular</Button>
      </form>
      <ul className="grid gap-2">
        {(query.data?.items ?? []).map((member) => (
          <li key={member.id} className="flex items-center justify-between rounded-[12px] bg-surface px-3 py-2 text-sm">
            <span>
              {member.name} · {member.role} · {member.status}
            </span>
            <Button
              type="button"
              variant="quiet"
              onClick={() =>
                void apiSend(`/merchant/members/${member.id}`, {
                  method: "PATCH",
                  body: { status: member.status === "suspended" ? "active" : "suspended" },
                }).then(() => query.refetch())
              }
            >
              {member.status === "suspended" ? "Reativar" : "Suspender"}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SettingsForm() {
  const query = useQuery({
    queryKey: ["restaurant-settings"],
    queryFn: () =>
      apiFetch(
        "/merchant/restaurant",
        z.object({
          name: z.string(),
          phone: z.string().nullable().optional(),
          minimumOrderCents: z.number().int().nullable().optional(),
          deliveryFeeCents: z.number().int().nullable().optional(),
        }),
      ),
  });
  const [name, setName] = useState("");
  const [minimum, setMinimum] = useState("");
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />;
  return (
    <form
      className="grid max-w-lg gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const minimumOrderCents = centsFromInput(minimum);
        void apiSend("/merchant/restaurant", {
          method: "PATCH",
          body: { name: name || query.data?.name, minimumOrderCents },
        });
      }}
    >
      <PageHeader title="Configurações" description="Taxa, pedido mínimo e dados da loja ficam no servidor." />
      <Field label="Nome" htmlFor="store-name">
        <Input id="store-name" defaultValue={query.data?.name} onChange={(event) => setName(event.target.value)} />
      </Field>
      <Field label="Pedido mínimo" htmlFor="minimum" hint="Em reais. A API continua sendo a barreira no checkout.">
        <Input id="minimum" value={minimum} onChange={(event) => setMinimum(event.target.value)} />
      </Field>
      <Button type="submit">Salvar</Button>
    </form>
  );
}

export function ReportsScreen() {
  return (
    <div className="grid gap-4">
      <PageHeader title="Relatórios" description="O mesmo recorte da visão geral, pronto para exportação quando a API oferecer o arquivo." />
      <OverviewScreen />
    </div>
  );
}
