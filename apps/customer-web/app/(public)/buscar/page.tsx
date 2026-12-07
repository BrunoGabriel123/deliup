import { restaurantListSchema } from "@deliup/contracts";
import { EmptyState, ErrorState } from "@deliup/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { ApiError } from "@/lib/http";
import { readLocation, serverFetch } from "@/server/api";
import { CategoryRail, RestaurantCard } from "@/features/catalog/restaurant-card";

export const metadata: Metadata = {
  title: "Buscar",
  alternates: { canonical: "/buscar" },
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const q = first(params.q);
  const categoria = first(params.categoria);
  const ordem = first(params.ordem) ?? "relevancia";
  const abertas = first(params.abertas) === "1";
  const cursor = first(params.cursor);
  const location = await readLocation();

  if (!location) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <EmptyState title="Informe um CEP na home" description="A busca de lojas depende da região." />
      </div>
    );
  }

  const query = new URLSearchParams({ postalCode: location.postalCode, ordem });
  if (q) query.set("q", q);
  if (categoria) query.set("category", categoria);
  if (abertas) query.set("openNow", "true");
  if (cursor) query.set("cursor", cursor);

  try {
    const list = await serverFetch(`/restaurants?${query.toString()}`, restaurantListSchema, { revalidate: 15 });
    return (
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8">
        <h1 className="text-[28px] font-semibold">Buscar</h1>
        <form className="grid gap-3 md:grid-cols-[1fr_auto_auto]" action="/buscar">
          <label className="grid gap-1 text-sm">
            Nome
            <input name="q" defaultValue={q} className="min-h-11 rounded-[8px] border border-line bg-surface px-3" />
          </label>
          <label className="flex items-end gap-2 text-sm">
            <input type="checkbox" name="abertas" value="1" defaultChecked={abertas} /> Só abertas
          </label>
          <label className="grid gap-1 text-sm">
            Ordem
            <select name="ordem" defaultValue={ordem} className="min-h-11 rounded-[8px] border border-line bg-surface px-3">
              <option value="relevancia">Relevância</option>
              <option value="tempo">Tempo</option>
              <option value="taxa">Taxa</option>
              <option value="avaliacao">Avaliação</option>
            </select>
          </label>
          <button className="min-h-11 rounded-[8px] bg-action-fill px-4 font-semibold text-white" type="submit">
            Filtrar
          </button>
        </form>
        <CategoryRail categories={list.facets?.categories ?? []} active={categoria} />
        {list.items.length === 0 ? (
          <EmptyState title="Nenhum resultado" description="Limpe os filtros ou tente outro nome." />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {list.items.map((restaurant) => (
              <RestaurantCard key={restaurant.id} restaurant={restaurant} />
            ))}
          </div>
        )}
        {list.nextCursor ? (
          <Link
            href={`/buscar?${new URLSearchParams({ ...Object.fromEntries(query.entries()), cursor: list.nextCursor }).toString()}`}
            className="min-h-11 justify-self-start rounded-[8px] bg-ink px-4 py-2 text-sm font-semibold text-paper"
          >
            Carregar mais
          </Link>
        ) : null}
      </div>
    );
  } catch (error) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <ErrorState requestId={error instanceof ApiError ? error.requestId : undefined} />
      </div>
    );
  }
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}
