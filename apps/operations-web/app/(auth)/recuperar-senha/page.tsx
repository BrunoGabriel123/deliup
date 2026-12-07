"use client";

import { forgotPasswordSchema } from "@deliup/contracts";
import { Button, Field, Input } from "@deliup/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

export default function ForgotPage() {
  const [message, setMessage] = useState<string | null>(null);
  const form = useForm<z.infer<typeof forgotPasswordSchema>>({ resolver: zodResolver(forgotPasswordSchema) });
  return (
    <main id="conteudo" className="mx-auto grid min-h-screen max-w-md place-items-center px-4">
      <form
        className="grid w-full gap-4 rounded-[16px] bg-surface p-6 shadow-lift"
        onSubmit={form.handleSubmit(async (values) => {
          const response = await fetch("/api/backend/auth/forgot-password", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(values),
          });
          setMessage(
            response.status === 404 || response.status === 501
              ? "A recuperação de senha ainda não está disponível nesta API."
              : response.ok
                ? "Se o e-mail existir, a API enviará as instruções."
                : "Não foi possível enviar a recuperação.",
          );
        })}
      >
        <h1 className="text-2xl font-semibold">Recuperar senha</h1>
        <Field label="E-mail" htmlFor="email" error={form.formState.errors.email?.message}>
          <Input id="email" type="email" {...form.register("email")} />
        </Field>
        {message ? <p className="text-sm">{message}</p> : null}
        <Button type="submit" loading={form.formState.isSubmitting}>
          Enviar
        </Button>
      </form>
    </main>
  );
}
