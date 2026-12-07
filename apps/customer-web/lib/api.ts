"use client";

import { ApiError, readError } from "@/lib/http";
import type { ZodType } from "zod";

type Options = {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  idempotencyKey?: string;
};

async function request(path: string, options: Options = {}, retried = false): Promise<Response> {
  const headers = new Headers(options.headers);
  if (options.body !== undefined) headers.set("Content-Type", "application/json");
  if (options.idempotencyKey) headers.set("Idempotency-Key", options.idempotencyKey);
  const response = await fetch(`/api/backend/${path.replace(/^\//, "")}`, {
    method: options.method ?? (options.body !== undefined ? "POST" : "GET"),
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
    credentials: "include",
  });

  if (response.status === 401 && !retried && !path.startsWith("auth/")) {
    const refresh = await fetch("/api/auth/refresh", { method: "POST" });
    if (refresh.ok) return request(path, options, true);
    const returnTo = `${window.location.pathname}${window.location.search}`;
    window.location.assign(`/sessao-expirada?returnTo=${encodeURIComponent(returnTo)}`);
  }
  return response;
}

export async function apiFetch<T>(path: string, schema: ZodType<T>, options?: Options): Promise<T> {
  const response = await request(path, options);
  if (!response.ok) throw await readError(response);
  if (response.status === 204) {
    throw new ApiError(response.status, "INVALID_PAYLOAD", "A resposta veio vazia.");
  }
  const json: unknown = await response.json();
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new ApiError(502, "INVALID_PAYLOAD", "A resposta da API não está no formato esperado.");
  }
  return parsed.data;
}

export async function apiSend(path: string, options?: Options): Promise<void> {
  const response = await request(path, options);
  if (!response.ok) throw await readError(response);
}
