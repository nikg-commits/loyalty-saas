import Link from "next/link";
import { SignOutButton } from "@/components/SignOutButton";
import { requireMembership } from "@/server/session";

export default async function BusinessLayout({ children, params }: { children: React.ReactNode; params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  const { business, businesses, user } = await requireMembership(businessId);
  const base = `/app/${business.id}`;
  const links = [
    { href: `${base}/scan`, label: "Scannen" },
    ...(business.role === "owner"
      ? [
          { href: base, label: "Übersicht" },
          { href: `${base}/settings`, label: "Karte & Programm" },
          { href: `${base}/team`, label: "Team" },
          { href: `${base}/poster`, label: "QR-Aufsteller" },
        ]
      : []),
  ];
  return (
    <div className="min-h-dvh">
      <header className="no-print border-b border-line bg-white">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-bold">{business.name}</p>
            <p className="truncate text-xs text-stone-600">
              {user.email} · {business.role === "owner" ? "Inhaber" : "Mitarbeiter"}
              {businesses.length > 1 && (
                <>
                  {" · "}
                  <Link href="/app" className="underline">
                    wechseln
                  </Link>
                </>
              )}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/app/account" className="text-sm underline">
              Konto
            </Link>
            <SignOutButton />
          </div>
        </div>
        <nav aria-label="Bereiche" className="mx-auto flex max-w-3xl gap-1 overflow-x-auto px-2 pb-2">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium hover:bg-stone-100">
              {l.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-3xl p-4">{children}</main>
    </div>
  );
}
