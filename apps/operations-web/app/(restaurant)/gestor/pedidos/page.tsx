import { requireAccess } from "@/server/access";
import { OrderBoard } from "@/features/merchant/orders";
export default async function Page() {
  await requireAccess("/gestor/pedidos");
  return <OrderBoard />;
}
