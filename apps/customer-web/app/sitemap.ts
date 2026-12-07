import type { MetadataRoute } from "next";
import { restaurantListSchema } from "@deliup/contracts";
import { API_URL } from "@/lib/http";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const entries: MetadataRoute.Sitemap = [
    { url: siteUrl, changeFrequency: "hourly", priority: 1 },
    { url: `${siteUrl}/buscar`, changeFrequency: "hourly", priority: 0.6 },
  ];
  try {
    const response = await fetch(`${API_URL}/restaurants`, { next: { revalidate: 3600 } });
    if (!response.ok) return entries;
    const parsed = restaurantListSchema.safeParse(await response.json());
    if (!parsed.success) return entries;
    for (const restaurant of parsed.data.items) {
      entries.push({ url: `${siteUrl}/lojas/${restaurant.slug}`, changeFrequency: "daily", priority: 0.8 });
    }
  } catch {
    return entries;
  }
  return entries;
}
