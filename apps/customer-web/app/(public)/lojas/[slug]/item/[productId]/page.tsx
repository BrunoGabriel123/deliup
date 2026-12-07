import { menuSchema } from "@deliup/contracts";
import { ErrorState } from "@deliup/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductConfigurator } from "@/features/catalog/product-configurator";
import { ApiError } from "@/lib/http";
import { serverFetch } from "@/server/api";

type Props = { params: Promise<{ slug: string; productId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, productId } = await params;
  try {
    const menu = await serverFetch(`/restaurants/${slug}/menu`, menuSchema, { revalidate: 60 });
    const product = menu.categories.flatMap((category) => category.products).find((item) => item.id === productId);
    return { title: product ? `${product.name} · ${menu.restaurant.name}` : "Produto" };
  } catch {
    return { title: "Produto" };
  }
}

export default async function ProductPage({ params }: Props) {
  const { slug, productId } = await params;
  try {
    const menu = await serverFetch(`/restaurants/${slug}/menu`, menuSchema, { revalidate: 60 });
    const product = menu.categories.flatMap((category) => category.products).find((item) => item.id === productId);
    if (!product) notFound();
    return (
      <div className="mx-auto grid max-w-3xl gap-6 px-4 py-8">
        <Link href={`/lojas/${slug}`} className="text-sm font-semibold underline">
          Voltar para {menu.restaurant.name}
        </Link>
        <article className="grid gap-5 rounded-[16px] bg-surface p-5 shadow-lift md:grid-cols-[240px_1fr]">
          {product.imageUrl ? <img src={product.imageUrl} alt="" className="aspect-square w-full rounded-[16px] object-cover" /> : null}
          <div>
            <h1 className="text-[28px] font-semibold leading-8">{product.name}</h1>
            <div className="mt-4">
              <ProductConfigurator
                product={product}
                restaurant={{ id: menu.restaurant.id, name: menu.restaurant.name, slug: menu.restaurant.slug }}
                closed={!menu.restaurant.isOpen}
              />
            </div>
          </div>
        </article>
      </div>
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <ErrorState requestId={error instanceof ApiError ? error.requestId : undefined} />
      </div>
    );
  }
}
