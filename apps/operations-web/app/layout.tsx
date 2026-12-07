import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { themeBootstrap } from "@deliup/ui/theme-script";
import { Providers } from "@/components/providers";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: { default: "Deliup Operação", template: "%s · Deliup" },
  description: "Operação de restaurantes, entregas e administração da plataforma Deliup.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap("system") }} />
      </head>
      <body>
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-3 focus:bg-surface focus:px-3 focus:py-2">
          Pular para o conteúdo
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
