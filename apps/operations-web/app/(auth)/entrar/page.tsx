"use client";

import { meSchema } from "@deliup/contracts";
import { z } from "zod";
import { Button, Field, Input, Logo } from "@deliup/ui";
import { homeForPermissions, safeReturnTo, userMessage } from "@deliup/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useForm } from "react-hook-form";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [formError, setFormError] = useState<string | null>(null);
  const loginFormSchema = z.object({
    email: z.string().trim().email("Informe um e-mail válido."),
    password: z.string().min(1, "Informe a senha."),
  });
  const form = useForm<z.infer<typeof loginFormSchema>>({ resolver: zodResolver(loginFormSchema) });
  return (
    <form
      className="grid gap-4"
      onSubmit={form.handleSubmit(async (values) => {
        setFormError(null);
        const response = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
        });
        const body = (await response.json().catch(() => null)) as { code?: string; message?: string } | null;
        if (!response.ok) {
          setFormError(userMessage(body?.code ?? "", body?.message ?? "Não foi possível entrar."));
          return;
        }
        const sessionResponse = await fetch("/api/auth/session");
        const session = meSchema.safeParse(await sessionResponse.json());
        const home = session.success ? homeForPermissions(session.data.permissions, session.data.isPlatformAdmin) : "/acesso-negado";
        const requested = params.get("returnTo");
        router.push(requested ? safeReturnTo(requested, home) : home);
        router.refresh();
      })}
    >
      <Field label="E-mail" htmlFor="email" error={form.formState.errors.email?.message}>
        <Input id="email" type="email" autoComplete="email" {...form.register("email")} />
      </Field>
      <Field label="Senha" htmlFor="password" error={form.formState.errors.password?.message}>
        <Input id="password" type="password" autoComplete="current-password" {...form.register("password")} />
      </Field>
      {formError ? <p className="text-sm text-danger">{formError}</p> : null}
      <Button type="submit" loading={form.formState.isSubmitting}>
        Entrar
      </Button>
      <Link href="/recuperar-senha" className="text-sm underline">
        Esqueci a senha
      </Link>
    </form>
  );
}

export default function LoginPage() {
  return (
    <main id="conteudo" className="mx-auto grid min-h-screen max-w-md place-items-center px-4">
      <div className="grid w-full gap-5 rounded-[16px] bg-surface p-6 shadow-lift">
        <Logo />
        <div>
          <h1 className="text-2xl font-semibold">Operação</h1>
          <p className="text-sm text-ink-soft">Gestor, entregador e administração entram por aqui.</p>
        </div>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
