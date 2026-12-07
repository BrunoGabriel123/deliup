import { NextResponse } from "next/server";
import { getSession } from "@/server/session";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ code: "UNAUTHENTICATED", message: "Sua sessão expirou." }, { status: 401 });
  return NextResponse.json(session);
}
