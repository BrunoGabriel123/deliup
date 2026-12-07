"use client";

import { addressInputSchema, addressSchema } from "@deliup/contracts";
import { Button, ConfirmDialog, EmptyState, ErrorState, Field, Input } from "@deliup/ui";
import { digitsOnly, maskCep } from "@deliup/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { apiFetch, apiSend } from "@/lib/api";

const listSchema = z.object({ items: z.array(addressSchema) });

export function AddressesScreen() {
  const query = useQuery({ queryKey: ["addresses"], queryFn: () => apiFetch("/me/addresses", listSchema) });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const form = useForm({
    resolver: zodResolver(addressInputSchema),
    defaultValues: {
      label: "Casa",
      street: "",
      number: "",
      neighborhood: "",
      city: "",
      state: "",
      postalCode: "",
    },
  });

  async function fillCep(value: string) {
    const digits = digitsOnly(value);
    form.setValue("postalCode", digits);
    if (digits.length !== 8) return;
    try {
      const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      const data = (await response.json()) as {
        erro?: boolean;
        logradouro?: string;
        bairro?: string;
        localidade?: string;
        uf?: string;
      };
      if (data.erro) return;
      if (data.logradouro) form.setValue("street", data.logradouro);
      if (data.bairro) form.setValue("neighborhood", data.bairro);
      if (data.localidade) form.setValue("city", data.localidade);
      if (data.uf) form.setValue("state", data.uf);
    } catch {
      // o CEP continua editável; a cobertura de entrega não depende desta consulta
    }
  }

  if (query.isLoading) return <p>Carregando endereços…</p>;
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="grid gap-3">
        <h1 className="text-[28px] font-semibold">Endereços</h1>
        {(query.data?.items.length ?? 0) === 0 ? (
          <EmptyState title="Nenhum endereço salvo" description="Cadastre um endereço para receber pedidos." />
        ) : null}
        {query.data?.items.map((address) => (
          <article key={address.id} className="rounded-[16px] bg-surface p-4 shadow-lift">
            <p className="font-semibold">
              {address.label || "Endereço"} {address.isPrimary ? "· principal" : ""}
            </p>
            <p className="text-sm text-ink-soft">
              {address.street}, {address.number} — {address.neighborhood}, {address.city}/{address.state}
            </p>
            <div className="mt-3 flex gap-2">
              <Button type="button" variant="quiet" onClick={() => { setEditingId(address.id); form.reset(address); }}>
                Editar
              </Button>
              {!address.isPrimary ? (
                <Button type="button" variant="quiet" onClick={() => void apiSend(`/me/addresses/${address.id}/default`, { method: "POST" }).then(() => query.refetch())}>
                  Tornar principal
                </Button>
              ) : null}
              <Button type="button" variant="quiet" onClick={() => setRemovingId(address.id)}>
                Excluir
              </Button>
            </div>
          </article>
        ))}
      </section>
      <form
        className="grid gap-3 rounded-[16px] bg-surface p-4 shadow-lift"
        onSubmit={form.handleSubmit(async (values) => {
          if (editingId) await apiSend(`/me/addresses/${editingId}`, { method: "PATCH", body: values });
          else await apiSend("/me/addresses", { method: "POST", body: values });
          setEditingId(null);
          form.reset();
          await query.refetch();
        })}
      >
        <h2 className="font-semibold">{editingId ? "Editar endereço" : "Novo endereço"}</h2>
        <Field label="CEP" htmlFor="postalCode" error={form.formState.errors.postalCode?.message} hint="O preenchimento automático não confirma se a loja entrega aí.">
          <Input id="postalCode" value={maskCep(form.watch("postalCode") ?? "")} onChange={(event) => void fillCep(event.target.value)} />
        </Field>
        <Field label="Rua" htmlFor="street" error={form.formState.errors.street?.message}>
          <Input id="street" {...form.register("street")} />
        </Field>
        <Field label="Número" htmlFor="number" error={form.formState.errors.number?.message}>
          <Input id="number" {...form.register("number")} />
        </Field>
        <Field label="Bairro" htmlFor="neighborhood" error={form.formState.errors.neighborhood?.message}>
          <Input id="neighborhood" {...form.register("neighborhood")} />
        </Field>
        <Field label="Cidade" htmlFor="city" error={form.formState.errors.city?.message}>
          <Input id="city" {...form.register("city")} />
        </Field>
        <Field label="Estado" htmlFor="state" error={form.formState.errors.state?.message}>
          <Input id="state" maxLength={2} {...form.register("state")} />
        </Field>
        <Button type="submit" loading={form.formState.isSubmitting}>
          Salvar
        </Button>
      </form>
      <ConfirmDialog
        open={Boolean(removingId)}
        onOpenChange={(open) => !open && setRemovingId(null)}
        title="Excluir endereço"
        description="O endereço deixa de aparecer no checkout."
        confirmLabel="Excluir endereço"
        destructive
        onConfirm={() => {
          if (!removingId) return;
          void apiSend(`/me/addresses/${removingId}`, { method: "DELETE" }).then(() => {
            setRemovingId(null);
            void query.refetch();
          });
        }}
      />
    </div>
  );
}
