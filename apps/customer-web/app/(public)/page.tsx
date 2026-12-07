import { EmptyState, ErrorState } from "@deliup/ui";
import { restaurantListSchema } from "@deliup/contracts";
import { ApiError } from "@/lib/http";
import { serverFetch, readLocation } from "@/server/api";
import { AddressGate } from "@/features/discovery/address-gate";
import { CategoryRail, RestaurantCard } from "@/features/catalog/restaurant-card";

export default async function HomePage() {
  const location = await readLocation();
  if (!location) {
    return (
      <>
        <Hero />
        <section className="mx-auto max-w-6xl px-4 py-10">
          <EmptyState
            title="Informe um CEP para ver restaurantes"
            description="A lista vem da API e respeita a região atendida. O CEP não confirma sozinho a entrega."
          />
        </section>
      </>
    );
  }

  try {
    const list = await serverFetch(
      `/restaurants?postalCode=${location.postalCode}`,
      restaurantListSchema,
      { revalidate: 30 },
    );
    const promotions = list.items.filter((item) => item.promotionLabel);
    return (
      <>
        <Hero label={location.label} />
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10">
          <CategoryRail categories={list.facets?.categories ?? []} />
          {promotions.length > 0 ? (
            <section className="grid gap-4">
              <h2 className="text-[22px] font-semibold">Promoções</h2>
              <div className="grid gap-4 md:grid-cols-2">
                {promotions.map((restaurant) => (
                  <RestaurantCard key={restaurant.id} restaurant={restaurant} />
                ))}
              </div>
            </section>
          ) : null}
          <section className="grid gap-4">
            <h2 className="text-[22px] font-semibold">Perto de você</h2>
            {list.items.length === 0 ? (
              <EmptyState title="Nenhum restaurante para este CEP" description="Tente outro endereço ou volte mais tarde." />
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {list.items.map((restaurant) => (
                  <RestaurantCard key={restaurant.id} restaurant={restaurant} />
                ))}
              </div>
            )}
          </section>
        </div>
      </>
    );
  } catch (error) {
    const requestId = error instanceof ApiError ? error.requestId : undefined;
    return (
      <>
        <Hero label={location.label} />
        <div className="mx-auto max-w-6xl px-4 py-10">
          <ErrorState requestId={requestId} description="Os restaurantes não puderam ser carregados." />
        </div>
      </>
    );
  }
}

function Hero({ label }: { label?: string }) {
  return (
    <section className="bg-ink text-white">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-12 md:py-16">
        <p className="text-sm text-white/70">Seu delivery em outro nível</p>
        <h1 className="max-w-xl text-4xl font-semibold tracking-tight md:text-5xl">O que você quer pedir agora?</h1>
        <AddressGate label={label} />
      </div>
    </section>
  );
}

