import { requireAccess } from "@/server/access";
import { ProductList } from "@/features/merchant/catalog";
export default async function Page() {
  await requireAccess("/gestor/produtos");
  return <ProductList />;
}
