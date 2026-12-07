import { SiteFooter, SiteHeader } from "@/components/chrome";
import { readLocation } from "@/server/api";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const location = await readLocation();
  return (
    <>
      <SiteHeader locationLabel={location?.label} />
      <main id="conteudo">{children}</main>
      <SiteFooter />
    </>
  );
}
