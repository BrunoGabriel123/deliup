"use client";

import { resetPasswordSchema } from "@deliup/contracts";
import { Button, Field, Input } from "@deliup/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const [message, setMessage] = useState<string | null>(null);
  const form = useForm<z.infer<typeof resetPasswordSchema>>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token, password: "" },
  });
  return (
    <form
      className="grid gap-4"
      onSubmit={form.handleSubmit(async (values) => {
        const response = await fetch("/api/backend/auth/reset-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
        });
        setMessage(response.ok ? "Senha atualizada. Você já pode entrar." : "Não foi possível redefinir a senha.");
      })}
    >
      <Field label="Nova senha" htmlFor="password" error={form.formState.errors.password?.message}>
        <Input id="password" type="password" {...form.register("password")} />
      </Field>
      {message ? <p className="text-sm">{message}</p> : null}
      <Button type="submit" loading={form.formState.isSubmitting}>
        Salvar senha
      </Button>
    </form>
  );
}

export default function ResetPage() {
  return (
    <div className="grid gap-4">
      <h1 className="text-2xl font-semibold">Nova senha</h1>
      <Suspense>
        <ResetForm />
      </Suspense>
    </div>
  );
}
