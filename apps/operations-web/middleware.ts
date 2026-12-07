import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "deliup_session";
const PUBLIC_PREFIXES = ["/entrar", "/recuperar-senha", "/redefinir-senha", "/acesso-negado", "/sessao-expirada", "/api", "/robots.txt"];

function safeReturnTo(value: string) {
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\") || value.includes("://")) {
    return "/gestor/pedidos";
  }
  return value;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLIC_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return NextResponse.next();
  }
  if (request.cookies.get(SESSION_COOKIE)) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = "/entrar";
  url.search = "";
  url.searchParams.set("returnTo", safeReturnTo(pathname));
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|icon.svg|favicon.ico).*)"],
};
