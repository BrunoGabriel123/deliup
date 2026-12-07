import type { RestaurantSummary } from "@deliup/contracts";
import { Money, Rating } from "@deliup/ui";
import Link from "next/link";

export function RestaurantCard({ restaurant }: { restaurant: RestaurantSummary }) {
  return (
    <Link href={`/lojas/${restaurant.slug}`} className="group block overflow-hidden rounded-[16px] bg-surface shadow-lift">
      <div className="relative aspect-[16/10] bg-ink/10">
        {restaurant.imageUrl ? (
          // Hosts de mídia variam por URL assinada; o next/image entra quando MEDIA_HOSTS cobre o domínio.
          <img src={restaurant.imageUrl} alt="" className="size-full object-cover" />
        ) : null}
        {!restaurant.isOpen ? (
          <span className="absolute inset-0 grid place-items-center bg-ink/55 text-sm font-semibold text-white">Fechada</span>
        ) : null}
      </div>
      <div className="grid gap-1 px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-semibold group-hover:underline">{restaurant.name}</h3>
          <span className="inline-flex items-center gap-1 text-xs font-semibold">
            <span className={`size-2 rounded-full ${restaurant.isOpen ? "bg-action-brand" : "bg-ink-soft"}`} aria-hidden />
            {restaurant.isOpen ? "Aberta" : "Fechada"}
          </span>
        </div>
        <p className="flex flex-wrap gap-x-2 text-sm text-ink-soft">
          <Rating value={restaurant.ratingAverage} count={restaurant.ratingCount} />
          <span aria-hidden>·</span>
          <span>
            {restaurant.etaMinMinutes && restaurant.etaMaxMinutes
              ? `${restaurant.etaMinMinutes}–${restaurant.etaMaxMinutes} min`
              : "Tempo a confirmar"}
          </span>
          <span aria-hidden>·</span>
          <span>
            {restaurant.deliveryFeeCents === 0
              ? "Entrega grátis"
              : restaurant.deliveryFeeCents
                ? <Money cents={restaurant.deliveryFeeCents} />
                : "Frete no checkout"}
          </span>
        </p>
        {restaurant.promotionLabel ? <p className="text-sm font-semibold text-action">{restaurant.promotionLabel}</p> : null}
      </div>
    </Link>
  );
}

export function CategoryRail({
  categories,
  active,
}: {
  categories: Array<{ slug: string; name: string }>;
  active?: string;
}) {
  if (categories.length === 0) return null;
  return (
    <div className="flex gap-2 overflow-auto pb-1" aria-label="Categorias">
      {categories.map((category) => (
        <a
          key={category.slug}
          href={active === category.slug ? "/buscar" : `/buscar?categoria=${category.slug}`}
          className={`min-h-11 shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${active === category.slug ? "bg-ink text-paper" : "bg-surface text-ink"}`}
          aria-current={active === category.slug ? "true" : undefined}
        >
          {category.name}
        </a>
      ))}
    </div>
  );
}
