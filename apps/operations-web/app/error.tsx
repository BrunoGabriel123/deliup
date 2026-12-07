"use client";

import { Button } from "@deliup/ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="conteudo" className="mx-auto grid min-h-screen max-w-lg place-items-center px-4 text-center">
      <div className="grid gap-3">
        <h1 className="text-2xl font-semibold">Não foi possível abrir esta tela</h1>
        <Button type="button" onClick={reset}>
          Tentar de novo
        </Button>
      </div>
    </main>
  );
}
