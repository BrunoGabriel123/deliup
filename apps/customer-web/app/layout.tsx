import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { themeBootstrap } from "@deliup/ui/theme-script";
import { Providers } from "@/components/providers";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Deliup", template: "%s · Deliup" },
  description: "Seu delivery em outro nível. Encontre restaurantes, monte o pedido e acompanhe a entrega.",
  openGraph: {
    title: "Deliup",
    description: "Seu delivery em outro nível.",
    locale: "pt_BR",
    type: "website",
    siteName: "Deliup",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap("light") }} />
      </head>
      <body>
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-3 focus:rounded-[8px] focus:bg-surface focus:px-3 focus:py-2">
          Pular para o conteúdo
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
