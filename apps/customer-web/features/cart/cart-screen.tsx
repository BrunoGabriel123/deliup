"use client";

import { Button, EmptyState, Field, Input, Money } from "@deliup/ui";
import { lineTotalCents } from "@deliup/utils";
import Link from "next/link";
import { QuoteSummary } from "@/features/cart/quote-summary";
import { useCart } from "@/features/cart/store";

export function CartScreen() {
  const cart = useCart();
  const estimate = cart.items.reduce(
    (sum, item) => sum + lineTotalCents(item.unitPriceCents, item.modifiers, item.quantity),
    0,
  );

  if (!cart.restaurantId || cart.items.length === 0) {
    return (
      <EmptyState
        title="Seu carrinho está vazio"
        description="Escolha um restaurante para começar. Neste MVP o carrinho guarda itens de uma loja por vez, neste navegador."
        action={
          <Link href="/" className="inline-flex min-h-11 items-center rounded-[8px] bg-action-fill px-4 text-sm font-semibold text-white">
            Ver restaurantes
          </Link>
        }
      />
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <section className="grid gap-3">
        <h1 className="text-[28px] font-semibold">Carrinho</h1>
        <p className="text-sm text-ink-soft">{cart.restaurantName}</p>
        {cart.items.map((item) => (
          <article key={item.lineId} className="grid gap-2 rounded-[16px] bg-surface p-4 shadow-lift">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-semibold">{item.name}</h2>
              <Money cents={lineTotalCents(item.unitPriceCents, item.modifiers, item.quantity)} />
            </div>
            {item.modifiers.length > 0 ? (
              <ul className="text-sm text-ink-soft">
                {item.modifiers.map((modifier) => (
                  <li key={modifier.optionId}>{modifier.name}</li>
                ))}
              </ul>
            ) : null}
            {item.note ? <p className="text-sm">Obs.: {item.note}</p> : null}
            <div className="flex items-center gap-2">
              <Button type="button" variant="quiet" onClick={() => cart.setQuantity(item.lineId, item.quantity - 1)} aria-label={`Diminuir ${item.name}`}>
                −
              </Button>
              <span className="tabular-nums">{item.quantity}</span>
              <Button type="button" variant="quiet" onClick={() => cart.setQuantity(item.lineId, item.quantity + 1)} aria-label={`Aumentar ${item.name}`}>
                +
              </Button>
              <Button type="button" variant="quiet" onClick={() => cart.remove(item.lineId)}>
                Remover
              </Button>
            </div>
          </article>
        ))}
      </section>
      <aside className="grid h-fit gap-4 rounded-[16px] bg-surface p-4 shadow-lift">
        <Field label="Cupom" htmlFor="cupom" hint="O desconto só aparece depois do cálculo do servidor.">
          <Input
            id="cupom"
            value={cart.couponCode ?? ""}
            onChange={(event) => cart.setCoupon(event.target.value.trim() || null)}
          />
        </Field>
        <QuoteSummary estimateCents={estimate} />
        <Link href={cart.restaurantSlug ? `/lojas/${cart.restaurantSlug}` : "/"} className="text-sm font-semibold underline">
          Continuar comprando
        </Link>
        <Link href="/checkout" className="inline-flex min-h-11 items-center justify-center rounded-[8px] bg-action-fill px-4 text-sm font-semibold text-white">
          Finalizar pedido
        </Link>
      </aside>
    </div>
  );
}
