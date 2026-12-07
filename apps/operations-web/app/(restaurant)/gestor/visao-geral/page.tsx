import { requireAccess } from "@/server/access";
import { OverviewScreen } from "@/features/merchant/orders";
export default async function Page() {
  await requireAccess("/gestor/visao-geral");
  return <OverviewScreen />;
}
