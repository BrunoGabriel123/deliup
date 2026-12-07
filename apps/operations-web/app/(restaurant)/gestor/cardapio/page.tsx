import { requireAccess } from "@/server/access";
import { MenuManager } from "@/features/merchant/catalog";
export default async function Page() {
  await requireAccess("/gestor/cardapio");
  return <MenuManager />;
}
