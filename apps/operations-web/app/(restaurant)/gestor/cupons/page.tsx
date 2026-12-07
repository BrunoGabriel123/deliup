import { requireAccess } from "@/server/access";
import { CouponManager } from "@/features/merchant/catalog";
export default async function Page() {
  await requireAccess("/gestor/cupons");
  return <CouponManager />;
}
