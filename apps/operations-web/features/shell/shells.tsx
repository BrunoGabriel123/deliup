"use client";

import type { AppArea, NavItem } from "@deliup/utils";
import type { Me } from "@deliup/contracts";
import { Logo, Menu, MenuItem, ThemeToggle, useTheme } from "@deliup/ui";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { setActiveRestaurant } from "@/server/restaurant";

export function OpsShell({
  nav,
  areas,
  session,
  children,
}: {
  nav: NavItem[];
  areas: AppArea[];
  session: Me;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme("system");
  const [open, setOpen] = useState(false);
  const links = (
    <ul className="grid gap-1">
      {nav.map((item) => (
        <li key={item.href}>
          <Link
            href={item.href}
            aria-current={pathname === item.href || pathname.startsWith(`${item.href}/`) ? "page" : undefined}
            className="flex min-h-11 items-center rounded-[8px] px-3 text-sm font-semibold text-white/90 aria-[current=page]:bg-white/10"
            onClick={() => setOpen(false)}
          >
            {item.label}
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <aside className="hidden bg-ink text-white md:flex md:flex-col md:gap-6 md:px-4 md:py-5">
        <Link href={nav[0]?.href ?? "/"} aria-label="Deliup operação">
          <Logo inverted />
        </Link>
        <nav aria-label="Operação">{links}</nav>
      </aside>
      <div>
        <header className="flex items-center gap-2 border-b border-line bg-surface px-4 py-2">
          <button type="button" className="min-h-11 rounded-[8px] px-3 text-sm font-semibold md:hidden" onClick={() => setOpen(true)}>
            Menu
          </button>
          <AreaSwitch areas={areas} />
          <RestaurantSwitch session={session} />
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle theme={theme} onChange={setTheme} />
            <Menu trigger={<button type="button" className="min-h-11 px-3 text-sm font-semibold">{session.name.split(" ")[0]}</button>}>
              <MenuItem
                onSelect={async () => {
                  await fetch("/api/auth/logout", { method: "POST" });
                  router.push("/entrar");
                }}
              >
                Sair
              </MenuItem>
            </Menu>
          </div>
        </header>
        {open ? (
          <div className="fixed inset-0 z-40 bg-ink/50 md:hidden" onClick={() => setOpen(false)}>
            <nav aria-label="Operação" className="h-full w-72 bg-ink p-4 text-white" onClick={(event) => event.stopPropagation()}>
              {links}
            </nav>
          </div>
        ) : null}
        <main id="conteudo" className="mx-auto grid max-w-6xl gap-6 px-4 py-6">
          {children}
        </main>
      </div>
    </div>
  );
}

function AreaSwitch({ areas }: { areas: AppArea[] }) {
  if (areas.length < 2) return null;
  return (
    <nav aria-label="Áreas" className="flex gap-1">
      {areas.map((area) => (
        <Link key={area.id} href={area.href} className="min-h-11 rounded-[8px] px-3 py-2 text-sm font-semibold">
          {area.label}
        </Link>
      ))}
    </nav>
  );
}

function RestaurantSwitch({ session }: { session: Me }) {
  if (session.memberships.length < 2) return null;
  return (
    <label className="text-sm">
      <span className="sr-only">Restaurante</span>
      <select
        className="min-h-11 rounded-[8px] border border-line bg-surface px-2"
        defaultValue=""
        onChange={async (event) => {
          if (!event.target.value) return;
          await setActiveRestaurant(event.target.value);
          window.location.reload();
        }}
      >
        <option value="">Trocar loja</option>
        {session.memberships.map((membership) => (
          <option key={membership.restaurantId} value={membership.restaurantId}>
            {membership.restaurantName}
          </option>
        ))}
      </select>
    </label>
  );
}

export function CourierShell({ children, session }: { children: React.ReactNode; session: Me }) {
  const pathname = usePathname();
  const items = [
    ["/entregador", "Início"],
    ["/entregador/ofertas", "Ofertas"],
    ["/entregador/historico", "Histórico"],
    ["/entregador/perfil", "Perfil"],
  ] as const;
  return (
    <div className="mx-auto min-h-screen max-w-[480px]">
      <header className="flex items-center justify-between bg-ink px-4 py-3 text-white">
        <Logo inverted />
        <span className="text-sm">{session.name.split(" ")[0]}</span>
      </header>
      <main id="conteudo" className="grid gap-4 px-4 py-5 pb-24">
        {children}
      </main>
      <nav aria-label="Entregas" className="fixed inset-x-0 bottom-0 mx-auto grid max-w-[480px] grid-cols-4 border-t border-line bg-surface">
        {items.map(([href, label]) => (
          <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} className="grid min-h-14 place-items-center text-xs font-semibold aria-[current=page]:text-action">
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

export function AdminShell({
  nav,
  areas,
  session,
  children,
}: {
  nav: NavItem[];
  areas: AppArea[];
  session: Me;
  children: React.ReactNode;
}) {
  return (
    <OpsShell nav={nav} areas={areas} session={session}>
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-soft">Plataforma</p>
      {children}
    </OpsShell>
  );
}
