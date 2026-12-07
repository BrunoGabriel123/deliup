import { requireAccess } from "@/server/access";
import { SettingsForm } from "@/features/merchant/catalog";
export default async function Page() {
  await requireAccess("/gestor/configuracoes");
  return <SettingsForm />;
}
