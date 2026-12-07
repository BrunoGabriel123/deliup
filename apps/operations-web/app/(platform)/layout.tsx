import { availableAreas, visibleNav } from "@deliup/utils";
import { navPermissions, requireArea } from "@/server/access";
import { adminNav } from "@/features/shell/nav";
import { AdminShell } from "@/features/shell/shells";

export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  const session = await requireArea("admin");
  return (
    <AdminShell nav={visibleNav(adminNav, navPermissions(session))} areas={availableAreas(session.permissions, session.isPlatformAdmin)} session={session}>
      {children}
    </AdminShell>
  );
}
