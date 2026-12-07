import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "deliup_session";
const PROTECTED = ["/checkout", "/pedidos", "/perfil", "/enderecos", "/favoritos"];

function safeReturnTo(value: string) {
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\") || value.includes("://")) return "/";
  return value;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const needsAuth = PROTECTED.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  if (!needsAuth || request.cookies.get(SESSION_COOKIE)) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = "/entrar";
  url.search = "";
  url.searchParams.set("returnTo", safeReturnTo(pathname));
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/checkout/:path*", "/pedidos/:path*", "/perfil/:path*", "/enderecos/:path*", "/favoritos/:path*"],
};
