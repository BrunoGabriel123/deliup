import { authTokensSchema } from "@deliup/contracts";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { API_URL, REFRESH_COOKIE, SESSION_COOKIE, cookieBase } from "@/lib/http";

export async function POST() {
  const jar = await cookies();
  const refreshToken = jar.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) {
    return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sua sessão expirou." }, { status: 401 });
  }
  const response = await fetch(`${API_URL}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ refreshToken }),
    cache: "no-store",
  });
  const json: unknown = await response.json().catch(() => null);
  const tokens = authTokensSchema.safeParse(json);
  if (!response.ok || !tokens.success) {
    jar.delete(SESSION_COOKIE);
    jar.delete(REFRESH_COOKIE);
    return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sua sessão expirou." }, { status: 401 });
  }
  jar.set(SESSION_COOKIE, tokens.data.accessToken, { ...cookieBase(tokens.data.expiresIn ?? 60 * 15), path: "/" });
  jar.set(REFRESH_COOKIE, tokens.data.refreshToken, { ...cookieBase(60 * 60 * 24 * 14), path: "/api/auth" });
  return NextResponse.json({ ok: true });
}
