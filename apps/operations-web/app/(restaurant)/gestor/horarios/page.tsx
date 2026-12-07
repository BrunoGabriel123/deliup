import { requireAccess } from "@/server/access";
import { ScheduleEditor } from "@/features/merchant/catalog";
export default async function Page() {
  await requireAccess("/gestor/horarios");
  return <ScheduleEditor />;
}
