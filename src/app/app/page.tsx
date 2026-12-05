import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/SignOutButton";
import { myBusinesses, requireUser } from "@/server/session";

export default async function AppHome() {
  const user = await requireUser();
  const businesses = await myBusinesses(user.id);
  if (businesses.length === 1) redirect(`/app/${businesses[0].id}/scan`);
  return (
    <main className="mx-auto max-w-md space-y-5 p-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold">Geschäft wählen</h1>
        <div className="flex items-center gap-3">
          <Link href="/app/account" className="text-sm underline">
            Konto
          </Link>
          <SignOutButton />
        </div>
      </div>
      {businesses.length === 0 ? (
        <p className="rounded-2xl border border-line bg-white p-4">
          Dein Konto ist keinem aktiven Geschäft zugeordnet. Bitte wende dich an den Inhaber oder den Support.
        </p>
      ) : (
        <ul className="space-y-2">
          {businesses.map((b) => (
            <li key={b.id}>
              <Link href={`/app/${b.id}/scan`} className="block rounded-2xl border border-line bg-white p-4">
                <span className="font-semibold">{b.name}</span>
                <span className="ml-2 text-sm text-stone-600">{b.role === "owner" ? "Inhaber" : "Mitarbeiter"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
