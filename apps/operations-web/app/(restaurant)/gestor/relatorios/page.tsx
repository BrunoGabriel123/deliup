import { requireAccess } from "@/server/access";
import { ReportsScreen } from "@/features/merchant/catalog";
export default async function Page() {
  await requireAccess("/gestor/relatorios");
  return <ReportsScreen />;
}
