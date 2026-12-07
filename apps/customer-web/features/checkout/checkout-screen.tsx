"use client";

import {
  addressSchema,
  createOrderResponseSchema,
  quoteSchema,
  type PaymentStatus,
  type Quote,
} from "@deliup/contracts";
import { Button, EmptyState, ErrorState, Field, Select } from "@deliup/ui";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { lineTotalCents } from "@deliup/utils";
import { QuoteSummary } from "@/features/cart/quote-summary";
import { checkoutIdempotencyKey, clearCheckoutIdempotencyKey, useCart } from "@/features/cart/store";
import { apiFetch } from "@/lib/api";
import { ApiError } from "@/lib/http";
import { useOnline } from "@/components/providers";

const addressListSchema = z.object({ items: z.array(addressSchema) });

export function CheckoutScreen() {
  const cart = useCart();
  const online = useOnline();
  const addresses = useQuery({
    queryKey: ["addresses"],
    queryFn: () => apiFetch("/me/addresses", addressListSchema),
  });
  const [addressId, setAddressId] = useState<string>("");
  const [fulfillment, setFulfillment] = useState<"delivery" | "pickup">("delivery");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"editing" | "submitting" | PaymentStatus>("editing");
  const [orderId, setOrderId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<ApiError | null>(null);

  async function refreshQuote(nextAddress = addressId, nextFulfillment = fulfillment) {
    if (!cart.restaurantId) return;
    setQuoteError(null);
    try {
      const next = await apiFetch("/checkout/quote", quoteSchema, {
        method: "POST",
        body: {
          restaurantId: cart.restaurantId,
          fulfillment: nextFulfillment,
          addressId: nextFulfillment === "delivery" ? nextAddress || null : null,
          couponCode: cart.couponCode,
          items: cart.items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            note: item.note,
            modifiers: item.modifiers.map((modifier) => ({ groupId: modifier.groupId, optionId: modifier.optionId })),
          })),
        },
      });
      setQuote(next);
    } catch (error) {
      setQuote(null);
      setQuoteError(error instanceof ApiError ? error.message : "Não foi possível calcular o pedido.");
    }
  }

  async function confirm() {
    if (!online || !quote?.minimumMet) return;
    setPhase("submitting");
    setSubmitError(null);
    try {
      const result = await apiFetch("/orders", createOrderResponseSchema, {
        method: "POST",
        idempotencyKey: checkoutIdempotencyKey(),
        body: {
          restaurantId: cart.restaurantId,
          addressId: fulfillment === "delivery" ? addressId || null : null,
          fulfillment,
          paymentMethod: "simulated",
          couponCode: cart.couponCode ?? undefined,
          items: cart.items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            note: item.note,
            modifiers: item.modifiers.map((modifier) => ({ groupId: modifier.groupId, optionId: modifier.optionId })),
          })),
        },
      });
      setOrderId(result.order.id);
      setPhase(result.payment.status);
      if (result.payment.status === "approved") {
        clearCheckoutIdempotencyKey();
        cart.clear();
      }
    } catch (error) {
      setPhase("failed");
      setSubmitError(error instanceof ApiError ? error : null);
    }
  }

  if (!cart.restaurantId || cart.items.length === 0) {
    if (phase === "approved" && orderId) {
      return (
        <EmptyState
          title="Pedido enviado"
          description="O pagamento simulado foi aprovado pela API."
          action={
            <Link href={`/pedidos/${orderId}`} className="font-semibold underline">
              Acompanhar pedido
            </Link>
          }
        />
      );
    }
    return <EmptyState title="Nada para finalizar" description="Volte ao carrinho e escolha um item." />;
  }

  const estimate = cart.items.reduce(
    (sum, item) => sum + lineTotalCents(item.unitPriceCents, item.modifiers, item.quantity),
    0,
  );
  const list = addresses.data?.items ?? [];
  const selected = list.find((item) => item.id === addressId) ?? list.find((item) => item.isPrimary);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <section className="grid gap-5">
        <h1 className="text-[28px] font-semibold">Checkout</h1>
        <fieldset className="grid gap-2">
          <legend className="text-sm font-semibold">Recebimento</legend>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="radio" name="fulfillment" checked={fulfillment === "delivery"} onChange={() => setFulfillment("delivery")} />
            Entrega
          </label>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="radio" name="fulfillment" checked={fulfillment === "pickup"} onChange={() => setFulfillment("pickup")} />
            Retirada
          </label>
        </fieldset>
        {fulfillment === "delivery" ? (
          <Field label="Endereço" htmlFor="address">
            <Select
              id="address"
              value={selected?.id ?? ""}
              onChange={(event) => {
                setAddressId(event.target.value);
                void refreshQuote(event.target.value, fulfillment);
              }}
            >
              <option value="">Selecione</option>
              {list.map((address) => (
                <option key={address.id} value={address.id}>
                  {address.street}, {address.number} — {address.city}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
        {addresses.isError ? <ErrorState title="Endereços indisponíveis" /> : null}
        {list.length === 0 && fulfillment === "delivery" && !addresses.isLoading ? (
          <Link href="/enderecos" className="text-sm font-semibold underline">
            Cadastrar endereço
          </Link>
        ) : null}
        <p className="text-sm text-ink-soft">Pagamento simulado. Nenhum dado de cartão é pedido nem guardado.</p>
        <Button type="button" variant="quiet" onClick={() => void refreshQuote(selected?.id ?? addressId, fulfillment)}>
          Atualizar valores
        </Button>
        {quoteError ? <p className="text-sm text-danger">{quoteError}</p> : null}
        {phase === "declined" ? <p className="text-sm text-danger">O pagamento simulado foi recusado. Você pode tentar de novo sem criar outro pedido.</p> : null}
        {phase === "failed" ? <ErrorState title="Falha ao enviar" description={submitError?.message} requestId={submitError?.requestId} onRetry={() => void confirm()} /> : null}
        {phase === "processing" ? <p className="text-sm">Pagamento em processamento.</p> : null}
        {phase === "approved" && orderId ? (
          <Link href={`/pedidos/${orderId}`} className="font-semibold underline">
            Acompanhar pedido
          </Link>
        ) : null}
      </section>
      <aside className="grid h-fit gap-4 rounded-[16px] bg-surface p-4 shadow-lift">
        <h2 className="font-semibold">{cart.restaurantName}</h2>
        <ul className="grid gap-2 text-sm">
          {cart.items.map((item) => (
            <li key={item.lineId} className="flex justify-between gap-3">
              <span>
                {item.quantity}× {item.name}
              </span>
            </li>
          ))}
        </ul>
        <QuoteSummary estimateCents={estimate} quote={quote} />
        <Button
          type="button"
          disabled={!online || !quote || !quote.minimumMet || (fulfillment === "delivery" && !(selected?.id ?? addressId))}
          loading={phase === "submitting"}
          onClick={() => void confirm()}
        >
          {online ? "Confirmar pedido" : "Sem conexão"}
        </Button>
      </aside>
    </div>
  );
}
