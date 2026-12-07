import { safeReturnTo } from "@deliup/utils";
import Link from "next/link";

export default async function SessionExpiredPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const returnTo = safeReturnTo(typeof params.returnTo === "string" ? params.returnTo : "/");
  return (
    <main id="conteudo" className="mx-auto grid min-h-[60vh] max-w-lg place-items-center px-4 text-center">
      <div className="grid gap-3">
        <h1 className="text-2xl font-semibold">Sua sessão expirou</h1>
        <p className="text-sm text-ink-soft">Entre de novo para continuar. O carrinho deste navegador permanece aqui.</p>
        <Link href={`/entrar?returnTo=${encodeURIComponent(returnTo)}`} className="font-semibold underline">
          Entrar
        </Link>
      </div>
    </main>
  );
}
