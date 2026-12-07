import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { API_URL, SESSION_COOKIE } from "@/lib/http";

async function proxy(request: Request, path: string[]) {
  const joined = path.join("/");
  if (joined === "auth/login" || joined === "auth/refresh" || joined === "auth/register") {
    return NextResponse.json(
      { code: "FORBIDDEN", message: "Use a rota de sessão deste aplicativo." },
      { status: 403 },
    );
  }
  const target = new URL(`${API_URL}/${joined}`);
  const incoming = new URL(request.url);
  target.search = incoming.search;
  const headers = new Headers();
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("Content-Type", contentType);
  headers.set("Accept", "application/json");
  const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();
  headers.set("X-Request-Id", requestId);
  const idempotency = request.headers.get("idempotency-key");
  if (idempotency) headers.set("Idempotency-Key", idempotency);
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const restaurant = (await cookies()).get("deliup_restaurant")?.value;
  if (restaurant) headers.set("X-Restaurant-Id", restaurant);
  const incomingRestaurant = request.headers.get("x-restaurant-id");
  if (incomingRestaurant) headers.set("X-Restaurant-Id", incomingRestaurant);
  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const response = await fetch(target, {
    method: request.method,
    headers,
    body: hasBody ? await request.text() : undefined,
    cache: "no-store",
  }).catch(() => null);
  if (!response) {
    return NextResponse.json(
      { code: "UNAVAILABLE", message: "Não foi possível falar com a API." },
      { status: 503, headers: { "X-Request-Id": requestId } },
    );
  }
  const body = await response.text();
  return new NextResponse(body, {
    status: response.status,
    headers: {
      "Content-Type": response.headers.get("content-type") ?? "application/json",
      "X-Request-Id": response.headers.get("x-request-id") ?? requestId,
    },
  });
}

export async function GET(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path);
}

export async function POST(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path);
}

export async function PATCH(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path);
}

export async function PUT(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path);
}

export async function DELETE(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path);
}
