import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/buscar", "/lojas/"],
      disallow: ["/carrinho", "/checkout", "/pedidos", "/perfil", "/enderecos", "/favoritos", "/entrar", "/cadastro"],
    },
    sitemap: `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}/sitemap.xml`,
  };
}
