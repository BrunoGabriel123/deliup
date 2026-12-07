import Link from "next/link";

export default function NotFound() {
  return (
    <main id="conteudo" className="mx-auto grid min-h-screen max-w-lg place-items-center px-4 text-center">
      <div className="grid gap-3">
        <h1 className="text-2xl font-semibold">Página não encontrada</h1>
        <Link href="/entrar" className="font-semibold underline">
          Ir para o login
        </Link>
      </div>
    </main>
  );
}
