import { Logo } from "@deliup/ui";
import Link from "next/link";

export default function NotFound() {
  return (
    <main id="conteudo" className="mx-auto grid min-h-[60vh] max-w-lg place-items-center px-4 text-center">
      <div className="grid gap-3">
        <Logo />
        <h1 className="text-2xl font-semibold">Página não encontrada</h1>
        <p className="text-sm text-ink-soft">Esse endereço não existe no Deliup.</p>
        <Link href="/" className="font-semibold underline">
          Voltar ao início
        </Link>
      </div>
    </main>
  );
}
