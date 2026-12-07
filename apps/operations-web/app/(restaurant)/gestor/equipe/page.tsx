import { requireAccess } from "@/server/access";
import { TeamManager } from "@/features/merchant/catalog";
export default async function Page() {
  await requireAccess("/gestor/equipe");
  return <TeamManager />;
}
