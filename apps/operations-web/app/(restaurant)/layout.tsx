import { availableAreas, visibleNav } from "@deliup/utils";
import { navPermissions, requireArea } from "@/server/access";
import { gestorNav } from "@/features/shell/nav";
import { OpsShell } from "@/features/shell/shells";

export default async function RestaurantLayout({ children }: { children: React.ReactNode }) {
  const session = await requireArea("ops");
  return (
    <OpsShell nav={visibleNav(gestorNav, navPermissions(session))} areas={availableAreas(session.permissions, session.isPlatformAdmin)} session={session}>
      {children}
    </OpsShell>
  );
}
