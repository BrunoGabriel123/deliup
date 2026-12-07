import { requireAccess } from "@/server/access";
import { DeliveryDesk } from "@/features/merchant/catalog";
export default async function Page() {
  await requireAccess("/gestor/entregas");
  return <DeliveryDesk />;
}
