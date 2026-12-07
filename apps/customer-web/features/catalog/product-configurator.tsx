"use client";

import type { MenuProduct } from "@deliup/contracts";
import { Button, Field, Input, Money, Textarea } from "@deliup/ui";
import { lineTotalCents, validateModifierSelection } from "@deliup/utils";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useCart } from "@/features/cart/store";

export function ProductConfigurator({
  product,
  restaurant,
  closed,
}: {
  product: MenuProduct;
  restaurant: { id: string; name: string; slug: string };
  closed: boolean;
}) {
  const add = useCart((state) => state.add);
  const router = useRouter();
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendingReplace, setPendingReplace] = useState(false);

  const modifiers = useMemo(() => {
    return product.modifierGroups.flatMap((group) => {
      const ids = new Set(selected[group.id] ?? []);
      return group.options
        .filter((option) => ids.has(option.id))
        .map((option) => ({
          groupId: group.id,
          optionId: option.id,
          name: option.name,
          priceDeltaCents: option.priceDeltaCents,
        }));
    });
  }, [product.modifierGroups, selected]);

  const subtotal = lineTotalCents(product.priceCents, modifiers, quantity);

  function toggle(groupId: string, optionId: string, max: number) {
    setSelected((current) => {
      const existing = current[groupId] ?? [];
      if (existing.includes(optionId)) {
        return { ...current, [groupId]: existing.filter((id) => id !== optionId) };
      }
      const next = max === 1 ? [optionId] : [...existing, optionId].slice(-max);
      return { ...current, [groupId]: next };
    });
  }

  function commit(replace = false) {
    const validation = validateModifierSelection(
      product.modifierGroups.map((group) => ({ id: group.id, name: group.name, min: group.min, max: group.max })),
      selected,
    );
    if (!validation.ok) {
      setError(validation.message);
      return;
    }
    const result = add({
      restaurantId: restaurant.id,
      restaurantName: restaurant.name,
      restaurantSlug: restaurant.slug,
      replace,
      item: {
        productId: product.id,
        name: product.name,
        unitPriceCents: product.priceCents,
        quantity,
        modifiers,
        note: note.trim() || undefined,
      },
    });
    if (result === "replace") {
      setPendingReplace(true);
      return;
    }
    setError(null);
    setPendingReplace(false);
    router.push("/carrinho");
  }

  return (
    <div className="grid gap-5">
      <div>
        <p className="text-lg font-semibold">
          <Money cents={product.priceCents} />
        </p>
        {product.description ? <p className="mt-2 text-sm text-ink-soft">{product.description}</p> : null}
      </div>
      {product.modifierGroups.map((group) => (
        <fieldset key={group.id} className="grid gap-2">
          <legend className="text-sm font-semibold">
            {group.name}
            <span className="ml-2 font-normal text-ink-soft">
              {group.min > 0 ? `escolha de ${group.min} a ${group.max}` : `até ${group.max}`}
            </span>
          </legend>
          {group.options.map((option) => {
            const checked = (selected[group.id] ?? []).includes(option.id);
            return (
              <label key={option.id} className="flex min-h-11 items-center justify-between gap-3 rounded-[8px] border border-line px-3">
                <span className="flex items-center gap-3 text-sm">
                  <input
                    type={group.max === 1 ? "radio" : "checkbox"}
                    name={group.id}
                    checked={checked}
                    disabled={!option.available}
                    onChange={() => toggle(group.id, option.id, group.max)}
                  />
                  {option.name}
                </span>
                <Money cents={option.priceDeltaCents} className="text-sm text-ink-soft" />
              </label>
            );
          })}
        </fieldset>
      ))}
      <Field label="Quantidade" htmlFor={`qty-${product.id}`}>
        <Input
          id={`qty-${product.id}`}
          inputMode="numeric"
          value={quantity}
          onChange={(event) => setQuantity(Math.max(1, Number(event.target.value) || 1))}
        />
      </Field>
      <Field label="Observações" htmlFor={`note-${product.id}`} hint="O restaurante pode recusar pedidos que mudem o preparo.">
        <Textarea id={`note-${product.id}`} value={note} onChange={(event) => setNote(event.target.value)} maxLength={180} />
      </Field>
      <p className="text-sm text-ink-soft">
        Subtotal estimado <Money cents={subtotal} />. O valor final é confirmado no checkout.
      </p>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {pendingReplace ? (
        <div className="rounded-[12px] bg-warning-bg p-3 text-sm text-warning">
          <p>Seu carrinho tem itens de outra loja. Trocar remove esses itens.</p>
          <Button type="button" className="mt-3" onClick={() => commit(true)}>
            Trocar restaurante
          </Button>
        </div>
      ) : null}
      <Button type="button" disabled={closed || !product.available} onClick={() => commit(false)}>
        {closed || !product.available ? "Indisponível" : "Adicionar ao carrinho"}
      </Button>
    </div>
  );
}
