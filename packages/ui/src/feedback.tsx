"use client";

import { cn } from "@deliup/utils";
import type { ReactNode } from "react";
import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      theme="system"
      toastOptions={{
        className: "bg-surface text-ink border border-line",
      }}
    />
  );
}

export function OfflineBanner({ online }: { online: boolean }) {
  if (online) return null;
  return (
    <div role="status" className="bg-warning-bg px-4 py-2 text-center text-sm text-warning">
      Sem conexão. Seus dados serão atualizados quando a rede voltar. Enviar pedido fica indisponível até lá.
    </div>
  );
}

export function ThemeToggle({ theme, onChange }: { theme: "light" | "dark"; onChange: (theme: "light" | "dark") => void }) {
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      className="min-h-11 rounded-[8px] px-3 text-sm font-semibold text-current hover:bg-white/10"
      onClick={() => onChange(next)}
      aria-pressed={theme === "dark"}
    >
      {theme === "dark" ? "Tema claro" : "Tema escuro"}
    </button>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <article className={cn("rounded-[16px] bg-surface shadow-lift", className)}>{children}</article>;
}
