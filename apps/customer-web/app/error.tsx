"use client";

import { Button } from "@deliup/ui";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="conteudo" className="mx-auto grid min-h-[50vh] max-w-lg place-items-center px-4">
      <div className="grid gap-3 text-center">
        <h1 className="text-2xl font-semibold">Algo saiu do lugar</h1>
        <p className="text-sm text-ink-soft">Não conseguimos mostrar esta tela. Tente de novo.</p>
        <Button type="button" onClick={reset}>
          Tentar de novo
        </Button>
      </div>
    </main>
  );
}
