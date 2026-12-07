import Link from "next/link";

export default function DeniedPage() {
  return (
    <main id="conteudo" className="mx-auto grid min-h-screen max-w-lg place-items-center px-4 text-center">
      <div className="grid gap-3">
        <h1 className="text-2xl font-semibold">Acesso negado</h1>
        <p className="text-sm text-ink-soft">Seu perfil não inclui esta área. A API continua sendo quem autoriza cada ação.</p>
        <Link href="/entrar" className="font-semibold underline">
          Voltar ao início da sessão
        </Link>
      </div>
    </main>
  );
}
