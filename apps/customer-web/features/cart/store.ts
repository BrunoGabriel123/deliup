"use client";

import type { CartModifier } from "@deliup/contracts";
import { canAddToCart, lineTotalCents } from "@deliup/utils";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type GuestCartItem = {
  lineId: string;
  productId: string;
  name: string;
  unitPriceCents: number;
  quantity: number;
  modifiers: CartModifier[];
  note?: string;
};

type GuestCart = {
  restaurantId: string | null;
  restaurantName: string | null;
  restaurantSlug: string | null;
  items: GuestCartItem[];
  couponCode: string | null;
  clear: () => void;
  setCoupon: (code: string | null) => void;
  remove: (lineId: string) => void;
  setQuantity: (lineId: string, quantity: number) => void;
  add: (input: {
    restaurantId: string;
    restaurantName: string;
    restaurantSlug: string;
    item: Omit<GuestCartItem, "lineId">;
    replace?: boolean;
  }) => "ok" | "replace";
};

const empty = {
  restaurantId: null,
  restaurantName: null,
  restaurantSlug: null,
  items: [] as GuestCartItem[],
  couponCode: null as string | null,
};

export const useCart = create<GuestCart>()(
  persist(
    (set, get) => ({
      ...empty,
      clear: () => set(empty),
      setCoupon: (couponCode) => set({ couponCode }),
      remove: (lineId) => {
        const items = get().items.filter((item) => item.lineId !== lineId);
        set(items.length === 0 ? empty : { items });
      },
      setQuantity: (lineId, quantity) => {
        if (quantity < 1) {
          get().remove(lineId);
          return;
        }
        set({ items: get().items.map((item) => (item.lineId === lineId ? { ...item, quantity } : item)) });
      },
      add: ({ restaurantId, restaurantName, restaurantSlug, item, replace }) => {
        const decision = canAddToCart(get().restaurantId, restaurantId);
        if (decision === "replace" && !replace) return "replace";
        const nextItem = { ...item, lineId: crypto.randomUUID() };
        const base = decision === "replace" || !get().restaurantId ? [] : get().items;
        set({
          restaurantId,
          restaurantName,
          restaurantSlug,
          items: [...base, nextItem],
          couponCode: decision === "replace" ? null : get().couponCode,
        });
        return "ok";
      },
    }),
    { name: "deliup-cart", partialize: (state) => ({
      restaurantId: state.restaurantId,
      restaurantName: state.restaurantName,
      restaurantSlug: state.restaurantSlug,
      items: state.items,
      couponCode: state.couponCode,
    }) },
  ),
);

export function cartEstimateCents(items: GuestCartItem[]): number {
  return items.reduce(
    (sum, item) => sum + lineTotalCents(item.unitPriceCents, item.modifiers, item.quantity),
    0,
  );
}

export function checkoutIdempotencyKey(): string {
  const current = sessionStorage.getItem("deliup_checkout_key");
  if (current) return current;
  const created = crypto.randomUUID();
  sessionStorage.setItem("deliup_checkout_key", created);
  return created;
}

export function clearCheckoutIdempotencyKey() {
  sessionStorage.removeItem("deliup_checkout_key");
}
