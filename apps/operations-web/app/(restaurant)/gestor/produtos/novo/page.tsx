import { requireAccess } from "@/server/access";
import { ProductForm } from "@/features/merchant/catalog";
export default async function Page() {
  await requireAccess("/gestor/produtos");
  return <ProductForm />;
}
