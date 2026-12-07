import { cookies } from "next/headers";
import type { ZodType } from "zod";
import { API_URL, LOCATION_COOKIE, SESSION_COOKIE, parseBody } from "@/lib/http";

export async function serverFetch<T>(path: string, schema: ZodType<T>, init?: { revalidate?: number; auth?: boolean }): Promise<T> {
  const headers = new Headers();
  headers.set("Accept", "application/json");
  headers.set("X-Request-Id", crypto.randomUUID());
  if (init?.auth) {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    if (!token) {
      const { ApiError } = await import("@/lib/http");
      throw new ApiError(401, "UNAUTHENTICATED", "Sua sessão expirou.");
    }
    headers.set("Authorization", `Bearer ${token}`);
  }
  const response = await fetch(`${API_URL}${path}`, {
    headers,
    cache: init?.revalidate ? undefined : "no-store",
    next: init?.revalidate ? { revalidate: init.revalidate } : undefined,
  });
  return parseBody(response, schema);
}

export async function readLocation(): Promise<{ postalCode: string; label: string } | null> {
  const raw = (await cookies()).get(LOCATION_COOKIE)?.value;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { postalCode?: string; label?: string };
    if (!parsed.postalCode || parsed.postalCode.length !== 8) return null;
    return { postalCode: parsed.postalCode, label: parsed.label || parsed.postalCode };
  } catch {
    return null;
  }
}
