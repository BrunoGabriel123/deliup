import { NextResponse, type NextRequest } from "next/server";
import { safeReturnTo } from "@deliup/utils";
import { SESSION_COOKIE } from "@/lib/http";

const PUBLIC_PREFIXES = ["/entrar", "/recuperar-senha", "/redefinir-senha", "/acesso-negado", "/sessao-expirada", "/api"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLIC_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return NextResponse.next();
  }
  if (request.cookies.get(SESSION_COOKIE)) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = "/entrar";
  url.search = "";
  url.searchParams.set("returnTo", safeReturnTo(pathname, "/gestor/pedidos"));
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|icon.svg|favicon.ico).*)"],
};
