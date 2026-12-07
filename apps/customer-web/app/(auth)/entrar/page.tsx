import { Suspense } from "react";
import { LoginForm } from "@/features/auth/forms";
import { Logo } from "@deliup/ui";
import Link from "next/link";

export default function LoginPage() {
  return (
    <div className="grid gap-5">
      <Link href="/" aria-label="Deliup">
        <Logo />
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">Entrar</h1>
        <p className="text-sm text-ink-soft">Seu delivery em outro nível.</p>
      </div>
      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  );
}
