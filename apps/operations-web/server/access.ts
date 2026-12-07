import { availableAreas, canAccessPath } from "@deliup/utils";
import { redirect } from "next/navigation";
import { getSession } from "@/server/session";

export function navPermissions(session: { permissions: string[]; isPlatformAdmin: boolean }): string[] {
  const extra: string[] = [];
  const has = (permission: string) => session.permissions.includes(permission);
  if (has("analytics.read")) extra.push("reports.read");
  if (has("reports.read")) extra.push("analytics.read");
  if (has("restaurant.settings")) extra.push("schedule.write", "settings.write");
  if (has("deliveries.self")) extra.push("deliveries.update", "deliveries.offer");
  if (session.isPlatformAdmin) extra.push("platform.read", "restaurants.moderate", "users.moderate", "audit.read");
  return [...session.permissions, ...extra];
}

export async function requireArea(area: "ops" | "courier" | "admin") {
  const session = await getSession();
  if (!session) redirect("/entrar");
  if (!availableAreas(session.permissions, session.isPlatformAdmin).some((item) => item.id === area)) {
    redirect("/acesso-negado");
  }
  return session;
}

export async function requireAccess(pathname: string) {
  const session = await getSession();
  if (!session) redirect("/entrar");
  if (!canAccessPath(pathname, navPermissions(session), session.isPlatformAdmin)) redirect("/acesso-negado");
  return session;
}
