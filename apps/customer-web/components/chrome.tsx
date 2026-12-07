"use client";

import { Logo, Menu, MenuItem, ThemeToggle, useTheme } from "@deliup/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/components/providers";
import { useCart } from "@/features/cart/store";

export function SiteHeader({ locationLabel }: { locationLabel?: string | null }) {
  const { theme, setTheme } = useTheme("light");
  const session = useSession();
  const count = useCart((state) => state.items.reduce((sum, item) => sum + item.quantity, 0));
  const router = useRouter();

  return (
    <header className="bg-ink text-white">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
        <Link href="/" aria-label="Deliup, página inicial">
          <Logo inverted />
        </Link>
        <Link href="/#endereco" className="hidden min-h-11 flex-1 items-center truncate rounded-[8px] bg-white/10 px-3 text-sm md:flex">
          {locationLabel ? locationLabel : "Informe seu CEP para ver lojas"}
        </Link>
        <form action="/buscar" className="hidden min-w-0 flex-1 md:block">
          <label htmlFor="busca-header" className="sr-only">
            Buscar restaurantes e produtos
          </label>
          <input
            id="busca-header"
            name="q"
            placeholder="Buscar restaurantes ou pratos"
            className="min-h-11 w-full rounded-[8px] bg-white px-3 text-sm text-ink"
          />
        </form>
        <Link href="/carrinho" className="min-h-11 rounded-[8px] px-3 py-2 text-sm font-semibold hover:bg-white/10">
          Carrinho{count > 0 ? ` (${count})` : ""}
        </Link>
        {session.data ? (
          <Menu
            trigger={
              <button type="button" className="min-h-11 rounded-[8px] px-3 text-sm font-semibold hover:bg-white/10">
                {session.data.name.split(" ")[0]}
              </button>
            }
          >
            <MenuItem onSelect={() => router.push("/pedidos")}>Pedidos</MenuItem>
            <MenuItem onSelect={() => router.push("/favoritos")}>Favoritos</MenuItem>
            <MenuItem onSelect={() => router.push("/enderecos")}>Endereços</MenuItem>
            <MenuItem onSelect={() => router.push("/perfil")}>Perfil</MenuItem>
            <MenuItem
              onSelect={async () => {
                await fetch("/api/auth/logout", { method: "POST" });
                router.push("/");
                router.refresh();
              }}
            >
              Sair
            </MenuItem>
          </Menu>
        ) : (
          <Link href="/entrar" className="min-h-11 rounded-[8px] px-3 py-2 text-sm font-semibold hover:bg-white/10">
            Entrar
          </Link>
        )}
        <ThemeToggle theme={theme} onChange={setTheme} />
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-ink-soft md:flex-row md:items-center md:justify-between">
        <p>Deliup. Seu delivery em outro nível.</p>
        <p>Preços, frete e disponibilidade são confirmados pelo restaurante no fechamento do pedido.</p>
      </div>
    </footer>
  );
}

export function AccountNav() {
  const links = [
    ["/pedidos", "Pedidos"],
    ["/perfil", "Perfil"],
    ["/enderecos", "Endereços"],
    ["/favoritos", "Favoritos"],
  ] as const;
  return (
    <nav aria-label="Conta" className="flex gap-2 overflow-auto pb-2">
      {links.map(([href, label]) => (
        <Link key={href} href={href} className="min-h-11 rounded-full bg-surface px-4 py-2 text-sm font-semibold shadow-lift">
          {label}
        </Link>
      ))}
    </nav>
  );
}
