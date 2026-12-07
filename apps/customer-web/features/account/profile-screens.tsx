"use client";

import { passwordChangeSchema, profilePatchSchema, restaurantSummarySchema, reviewSchema } from "@deliup/contracts";
import { Button, EmptyState, ErrorState, Field, Input } from "@deliup/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import type { z as zod } from "zod";
import { RestaurantCard } from "@/features/catalog/restaurant-card";
import { apiFetch, apiSend } from "@/lib/api";
import { useSession } from "@/components/providers";

export function ProfileScreen() {
  const session = useSession();
  const router = useRouter();
  const profile = useForm<zod.infer<typeof profilePatchSchema>>({
    resolver: zodResolver(profilePatchSchema),
    values: { name: session.data?.name ?? "", phone: session.data?.phone ?? "" },
  });
  const password = useForm<zod.infer<typeof passwordChangeSchema>>({ resolver: zodResolver(passwordChangeSchema) });
  const reviews = useQuery({
    queryKey: ["reviews"],
    queryFn: () => apiFetch("/me/reviews", z.object({ items: z.array(reviewSchema) })),
    retry: false,
  });

  if (session.isLoading) return <p>Carregando perfil…</p>;
  if (!session.data) return <ErrorState title="Sessão indisponível" />;

  return (
    <div className="grid gap-8">
      <h1 className="text-[28px] font-semibold">Perfil</h1>
      <form
        className="grid max-w-lg gap-3"
        onSubmit={profile.handleSubmit(async (values) => {
          await apiSend("/me", { method: "PATCH", body: values });
          await session.refetch();
        })}
      >
        <h2 className="font-semibold">Dados pessoais</h2>
        <Field label="Nome" htmlFor="name" error={profile.formState.errors.name?.message}>
          <Input id="name" {...profile.register("name")} />
        </Field>
        <Field label="Telefone" htmlFor="phone">
          <Input id="phone" {...profile.register("phone")} />
        </Field>
        <p className="text-sm text-ink-soft">{session.data.email}</p>
        <Button type="submit" loading={profile.formState.isSubmitting}>
          Salvar dados
        </Button>
      </form>
      <form
        className="grid max-w-lg gap-3"
        onSubmit={password.handleSubmit(async (values) => {
          await apiSend("/me/password", { method: "PATCH", body: values });
          password.reset();
        })}
      >
        <h2 className="font-semibold">Segurança</h2>
        <Field label="Senha atual" htmlFor="currentPassword" error={password.formState.errors.currentPassword?.message}>
          <Input id="currentPassword" type="password" {...password.register("currentPassword")} />
        </Field>
        <Field label="Nova senha" htmlFor="password" error={password.formState.errors.password?.message}>
          <Input id="password" type="password" autoComplete="new-password" {...password.register("password")} />
        </Field>
        <Button type="submit" loading={password.formState.isSubmitting}>
          Atualizar senha
        </Button>
      </form>
      <section className="grid gap-2">
        <h2 className="font-semibold">Avaliações</h2>
        {reviews.isError ? <p className="text-sm text-ink-soft">O histórico de avaliações ainda não está disponível nesta API.</p> : null}
        {reviews.data?.items.length === 0 ? <p className="text-sm text-ink-soft">Nenhuma avaliação registrada.</p> : null}
        {reviews.data?.items.map((review) => (
          <p key={review.id} className="text-sm">
            Nota {review.rating}
            {review.comment ? ` — ${review.comment}` : ""}
          </p>
        ))}
      </section>
      <div className="flex gap-3">
        <Link href="/pedidos" className="text-sm font-semibold underline">
          Ver pedidos
        </Link>
        <Button
          type="button"
          variant="quiet"
          onClick={async () => {
            await fetch("/api/auth/logout", { method: "POST" });
            router.push("/");
            router.refresh();
          }}
        >
          Sair
        </Button>
      </div>
    </div>
  );
}

const favoritesSchema = z.object({ items: z.array(restaurantSummarySchema) });

export function FavoritesScreen() {
  const query = useQuery({ queryKey: ["favorites"], queryFn: () => apiFetch("/me/favorites", favoritesSchema) });
  if (query.isLoading) return <p>Carregando favoritos…</p>;
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />;
  if ((query.data?.items.length ?? 0) === 0) {
    return <EmptyState title="Nenhum favorito" description="Quando você salvar uma loja, ela aparece aqui." />;
  }
  return (
    <div className="grid gap-4">
      <h1 className="text-[28px] font-semibold">Favoritos</h1>
      <div className="grid gap-4 md:grid-cols-2">
        {query.data?.items.map((restaurant) => (
          <div key={restaurant.id} className="grid gap-2">
            <RestaurantCard restaurant={restaurant} />
            <Button
              type="button"
              variant="quiet"
              onClick={() => void apiSend(`/me/favorites/${restaurant.id}`, { method: "DELETE" }).then(() => query.refetch())}
            >
              Remover favorito
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
