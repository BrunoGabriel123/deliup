import { requireAccess } from "@/server/access";
import { UserModeration } from "@/features/admin/screens";
export default async function Page() {
  await requireAccess("/admin/usuarios");
  return <UserModeration />;
}
