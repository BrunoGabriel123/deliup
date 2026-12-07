import { requireAccess } from "@/server/access";
import { CategoryManager } from "@/features/merchant/catalog";
export default async function Page() {
  await requireAccess("/gestor/categorias");
  return <CategoryManager />;
}
