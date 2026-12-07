import { requireAccess } from "@/server/access";
import { RestaurantModeration } from "@/features/admin/screens";
export default async function Page() {
  await requireAccess("/admin/restaurantes");
  return <RestaurantModeration />;
}
