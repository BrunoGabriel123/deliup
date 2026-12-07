import { redirect } from "next/navigation";
import { AccountNav, SiteFooter, SiteHeader } from "@/components/chrome";
import { readLocation } from "@/server/api";
import { getSession } from "@/server/session";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/sessao-expirada");
  const location = await readLocation();
  return (
    <>
      <SiteHeader locationLabel={location?.label} />
      <main id="conteudo" className="mx-auto grid max-w-6xl gap-6 px-4 py-8">
        <AccountNav />
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
