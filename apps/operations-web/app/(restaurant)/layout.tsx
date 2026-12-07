import { availableAreas, visibleNav } from "@deliup/utils";
import { requireArea } from "@/server/access";
import { gestorNav } from "@/features/shell/nav";
import { OpsShell } from "@/features/shell/shells";

export default async function RestaurantLayout({ children }: { children: React.ReactNode }) {
  const session = await requireArea("ops");
  return (
    <OpsShell nav={visibleNav(gestorNav, session.permissions)} areas={availableAreas(session.permissions)} session={session}>
      {children}
    </OpsShell>
  );
}
