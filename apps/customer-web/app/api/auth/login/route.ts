import { authTokensSchema } from "@deliup/contracts";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { API_URL, REFRESH_COOKIE, SESSION_COOKIE, cookieBase } from "@/lib/http";

async function storeSession(payload: unknown) {
  const tokens = authTokensSchema.safeParse(payload);
  if (!tokens.success) return false;
  const jar = await cookies();
  jar.set(SESSION_COOKIE, tokens.data.accessToken, { ...cookieBase(tokens.data.expiresIn ?? 60 * 15), path: "/" });
  jar.set(REFRESH_COOKIE, tokens.data.refreshToken, { ...cookieBase(60 * 60 * 24 * 14), path: "/api/auth" });
  return true;
}

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const response = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const json: unknown = await response.json().catch(() => ({ code: "UNAVAILABLE", message: "A API não respondeu." }));
  if (!response.ok) return NextResponse.json(json, { status: response.status });
  const stored = await storeSession(json);
  if (!stored) {
    return NextResponse.json(
      { code: "INVALID_PAYLOAD", message: "O login não devolveu uma sessão utilizável." },
      { status: 502 },
    );
  }
  return NextResponse.json({ ok: true });
}
