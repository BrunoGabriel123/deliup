import { availableAreas, canAccessPath } from "@deliup/utils";
import { redirect } from "next/navigation";
import { getSession } from "@/server/session";

export async function requireArea(area: "ops" | "courier" | "admin") {
  const session = await getSession();
  if (!session) redirect("/entrar");
  if (!availableAreas(session.permissions).some((item) => item.id === area)) redirect("/acesso-negado");
  return session;
}

export async function requireAccess(pathname: string) {
  const session = await getSession();
  if (!session) redirect("/entrar");
  if (!canAccessPath(pathname, session.permissions)) redirect("/acesso-negado");
  return session;
}
