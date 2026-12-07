"use client";

import type { Menu } from "@deliup/contracts";
import { Money, Rating } from "@deliup/ui";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useCart } from "@/features/cart/store";

export function MenuBrowser({ menu }: { menu: Menu }) {
  const [query, setQuery] = useState("");
  const count = useCart((state) => state.items.reduce((sum, item) => sum + item.quantity, 0));
  const estimate = useCart((state) =>
    state.items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0),
  );
  const categories = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return menu.categories;
    return menu.categories
      .map((category) => ({
        ...category,
        products: category.products.filter((product) => product.name.toLowerCase().includes(needle)),
      }))
      .filter((category) => category.products.length > 0);
  }, [menu.categories, query]);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_280px]">
      <div className="grid gap-8">
        <label className="grid gap-1 text-sm font-semibold">
          Buscar no cardápio
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="min-h-11 rounded-[8px] border border-line bg-surface px-3 font-normal"
          />
        </label>
        <nav className="flex gap-2 overflow-auto" aria-label="Categorias do cardápio">
          {menu.categories.map((category) => (
            <a key={category.id} href={`#cat-${category.id}`} className="min-h-11 shrink-0 rounded-full bg-surface px-4 py-2 text-sm font-semibold">
              {category.name}
            </a>
          ))}
        </nav>
        {categories.map((category) => (
          <section key={category.id} id={`cat-${category.id}`} className="grid gap-3">
            <h2 className="text-[22px] font-semibold">{category.name}</h2>
            {category.products.map((product) => (
              <Link
                key={product.id}
                href={`/lojas/${menu.restaurant.slug}/item/${product.id}`}
                className="grid grid-cols-[1fr_96px] gap-3 rounded-[16px] bg-surface p-3 shadow-lift"
              >
                <span>
                  <span className="block font-semibold">{product.name}</span>
                  {product.description ? <span className="mt-1 block text-sm text-ink-soft">{product.description}</span> : null}
                  <Money cents={product.priceCents} className="mt-2 block text-sm" />
                  {!product.available ? <span className="text-xs font-semibold text-danger">Indisponível</span> : null}
                </span>
                {product.imageUrl ? <img src={product.imageUrl} alt="" className="size-24 rounded-[12px] object-cover" /> : <span />}
              </Link>
            ))}
          </section>
        ))}
      </div>
      <aside className="hidden lg:block">
        <div className="sticky top-4 rounded-[16px] bg-surface p-4 shadow-lift">
          <h2 className="font-semibold">Carrinho</h2>
          <p className="mt-2 text-sm text-ink-soft">{count === 0 ? "Nenhum item ainda." : `${count} itens neste navegador.`}</p>
          <Link href="/carrinho" className="mt-4 inline-flex min-h-11 items-center rounded-[8px] bg-action-fill px-4 text-sm font-semibold text-white">
            Ver carrinho
          </Link>
        </div>
      </aside>
      <Link
        href="/carrinho"
        className="fixed inset-x-4 bottom-4 flex min-h-12 items-center justify-between rounded-[12px] bg-ink px-4 text-sm font-semibold text-white lg:hidden"
      >
        <span>Carrinho ({count})</span>
        <span>Estimativa neste aparelho</span>
      </Link>
      <span className="sr-only">{estimate}</span>
    </div>
  );
}

function FavoriteButton({ restaurantId }: { restaurantId: string }) {
  const [message, setMessage] = useState<string | null>(null);
  return (
    <button
      type="button"
      className="min-h-11 text-sm font-semibold underline"
      onClick={async () => {
        const response = await fetch(`/api/backend/me/favorites/${restaurantId}`, { method: "PUT" });
        setMessage(response.ok ? "Salvo nos favoritos." : "Entre na conta para salvar esta loja.");
      }}
    >
      {message ?? "Salvar loja"}
    </button>
  );
}

export function StoreHeading({ menu }: { menu: Menu }) {
  const restaurant = menu.restaurant;
  return (
    <header className="overflow-hidden rounded-[16px] bg-surface shadow-lift">
      <div className="relative h-48 bg-ink/10 md:h-64">
        {restaurant.imageUrl ? <img src={restaurant.imageUrl} alt="" className="size-full object-cover" /> : null}
      </div>
      <div className="grid gap-2 px-4 py-5 md:px-6">
        <div className="flex items-center gap-3">
          {restaurant.logoUrl ? <img src={restaurant.logoUrl} alt="" className="size-14 rounded-[12px] object-cover" /> : null}
          <div>
            <h1 className="text-[28px] font-semibold leading-8">{restaurant.name}</h1>
            <p className="text-sm text-ink-soft">{restaurant.isOpen ? "Aberta" : "Fechada"}</p>
            <FavoriteButton restaurantId={restaurant.id} />
          </div>
        </div>
        <p className="flex flex-wrap gap-x-3 text-sm text-ink-soft">
          <Rating value={restaurant.ratingAverage} count={restaurant.ratingCount} />
          <span>{restaurant.addressLine ?? "Endereço informado no checkout"}</span>
          <span>
            {restaurant.etaMinMinutes && restaurant.etaMaxMinutes
              ? `${restaurant.etaMinMinutes}–${restaurant.etaMaxMinutes} min`
              : "Tempo estimado no checkout"}
          </span>
          <span>
            {restaurant.deliveryFeeCents != null ? `Frete a partir da região` : "Frete calculado no checkout"}
          </span>
        </p>
      </div>
    </header>
  );
}
