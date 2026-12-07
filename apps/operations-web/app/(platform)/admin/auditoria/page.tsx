import { requireAccess } from "@/server/access";
import { AuditScreen } from "@/features/admin/screens";
export default async function Page() {
  await requireAccess("/admin/auditoria");
  return <AuditScreen />;
}
