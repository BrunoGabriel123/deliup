"use client";

import { forgotPasswordSchema, registerBodySchema } from "@deliup/contracts";
import { z } from "zod";
import { Button, Field, Input } from "@deliup/ui";
import { safeReturnTo, userMessage } from "@deliup/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { ApiError } from "@/lib/http";
import { useCart } from "@/features/cart/store";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const returnTo = safeReturnTo(params.get("returnTo"));
  const cart = useCart();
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
        if (!response.ok) {
          const body = (await response.json().catch(() => null)) as { code?: string; message?: string } | null;
          setFormError(userMessage(body?.code ?? "", body?.message ?? "Não foi possível entrar."));
          return;
        }
        if (cart.items.length > 0 && cart.restaurantId) {
          await fetch("/api/backend/carts/merge", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              restaurantId: cart.restaurantId,
              items: cart.items.map((item) => ({
                productId: item.productId,
                quantity: item.quantity,
                note: item.note,
                modifiers: item.modifiers.map((modifier) => ({ groupId: modifier.groupId, optionId: modifier.optionId })),
              })),
            }),
          }).catch(() => undefined);
        }
        router.push(returnTo);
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
      <div className="flex justify-between text-sm">
        <Link href="/recuperar-senha" className="underline">
          Esqueci a senha
        </Link>
        <Link href="/cadastro" className="underline">
          Criar conta
        </Link>
      </div>
    </form>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<z.infer<typeof registerBodySchema>>({ resolver: zodResolver(registerBodySchema) });
  return (
    <form
      className="grid gap-4"
      onSubmit={form.handleSubmit(async (values) => {
        setFormError(null);
        try {
          const response = await fetch("/api/auth/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(values),
          });
          if (response.status === 409) {
            setFormError("Já existe uma conta com este e-mail.");
            return;
          }
          if (!response.ok) throw new ApiError(response.status, "UNAVAILABLE", "Não foi possível criar a conta.");
          const payload = (await response.json().catch(() => null)) as { authenticated?: boolean } | null;
          router.push(payload?.authenticated ? "/" : "/entrar");
        } catch (error) {
          setFormError(error instanceof ApiError ? error.message : "Não foi possível criar a conta.");
        }
      })}
    >
      <Field label="Nome" htmlFor="name" error={form.formState.errors.name?.message}>
        <Input id="name" autoComplete="name" {...form.register("name")} />
      </Field>
      <Field label="E-mail" htmlFor="email" error={form.formState.errors.email?.message}>
        <Input id="email" type="email" autoComplete="email" {...form.register("email")} />
      </Field>
      <Field label="Senha" htmlFor="password" error={form.formState.errors.password?.message}>
        <Input id="password" type="password" autoComplete="new-password" {...form.register("password")} />
      </Field>
      {formError ? <p className="text-sm text-danger">{formError}</p> : null}
      <Button type="submit" loading={form.formState.isSubmitting}>
        Criar conta
      </Button>
      <Link href="/entrar" className="text-sm underline">
        Já tenho conta
      </Link>
    </form>
  );
}

export function ForgotForm() {
  const [message, setMessage] = useState<string | null>(null);
  const form = useForm<z.infer<typeof forgotPasswordSchema>>({ resolver: zodResolver(forgotPasswordSchema) });
  return (
    <form
      className="grid gap-4"
      onSubmit={form.handleSubmit(async (values) => {
        setMessage(null);
        const response = await fetch("/api/backend/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
        });
        if (response.status === 501 || response.status === 404) {
          setMessage("A recuperação de senha ainda não está disponível nesta API.");
          return;
        }
        if (!response.ok) {
          setMessage("Não foi possível enviar a recuperação.");
          return;
        }
        setMessage("Se o e-mail existir, a API enviará as instruções.");
      })}
    >
      <Field label="E-mail" htmlFor="email" error={form.formState.errors.email?.message}>
        <Input id="email" type="email" autoComplete="email" {...form.register("email")} />
      </Field>
      {message ? <p className="text-sm">{message}</p> : null}
      <Button type="submit" loading={form.formState.isSubmitting}>
        Enviar
      </Button>
    </form>
  );
}
