import { authTokensSchema } from "@deliup/contracts";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { API_URL, REFRESH_COOKIE, SESSION_COOKIE, cookieBase } from "@/lib/http";

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const response = await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const json: unknown = await response.json().catch(() => ({ code: "UNAVAILABLE", message: "A API não respondeu." }));
  if (!response.ok) return NextResponse.json(json, { status: response.status });
  const tokens = authTokensSchema.safeParse(json);
  if (tokens.success) {
    const jar = await cookies();
    jar.set(SESSION_COOKIE, tokens.data.accessToken, { ...cookieBase(tokens.data.expiresIn ?? 60 * 15), path: "/" });
    jar.set(REFRESH_COOKIE, tokens.data.refreshToken, { ...cookieBase(60 * 60 * 24 * 14), path: "/api/auth" });
    return NextResponse.json({ ok: true, authenticated: true });
  }
  return NextResponse.json({ ok: true, authenticated: false });
}
