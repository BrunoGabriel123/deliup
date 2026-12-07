import { menuSchema } from "@deliup/contracts";
import { ErrorState } from "@deliup/ui";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ApiError } from "@/lib/http";
import { serverFetch } from "@/server/api";
import { MenuBrowser, StoreHeading } from "@/features/catalog/menu-browser";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  try {
    const menu = await serverFetch(`/restaurants/${slug}/menu`, menuSchema, { revalidate: 60 });
    return {
      title: menu.restaurant.name,
      description: menu.restaurant.description ?? `Cardápio de ${menu.restaurant.name} no Deliup.`,
      openGraph: {
        title: menu.restaurant.name,
        description: menu.restaurant.description ?? undefined,
        images: menu.restaurant.imageUrl ? [menu.restaurant.imageUrl] : undefined,
      },
    };
  } catch {
    return { title: "Restaurante" };
  }
}

export default async function StorePage({ params }: Props) {
  const { slug } = await params;
  try {
    const menu = await serverFetch(`/restaurants/${slug}/menu`, menuSchema, { revalidate: 60 });
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "Restaurant",
      name: menu.restaurant.name,
      servesCuisine: menu.restaurant.categories,
      address: menu.restaurant.addressLine,
    };
    return (
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <StoreHeading menu={menu} />
        <MenuBrowser menu={menu} />
      </div>
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <ErrorState requestId={error instanceof ApiError ? error.requestId : undefined} />
      </div>
    );
  }
}
