import { availableAreas } from "@deliup/utils";
import { requireArea } from "@/server/access";
import { CourierShell } from "@/features/shell/shells";

export default async function CourierLayout({ children }: { children: React.ReactNode }) {
  const session = await requireArea("courier");
  const areas = availableAreas(session.permissions, session.isPlatformAdmin);
  return (
    <CourierShell session={session}>
      {areas.length > 1 ? (
        <nav aria-label="Áreas" className="flex gap-3 text-sm font-semibold">
          {areas.map((area) => (
            <a key={area.id} href={area.href} className="underline">
              {area.label}
            </a>
          ))}
        </nav>
      ) : null}
      {children}
    </CourierShell>
  );
}
