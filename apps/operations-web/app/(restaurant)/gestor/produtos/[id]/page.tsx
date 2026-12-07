import { requireAccess } from "@/server/access";
import { ProductForm } from "@/features/merchant/catalog";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAccess("/gestor/produtos");
  const { id } = await params;
  return <ProductForm productId={id} />;
}
