import type { Metadata } from "next";
import Link from "next/link";
import { SignOutButton } from "@/components/SignOutButton";
import { requireUser } from "@/server/session";
import { ChangePasswordForm } from "./ChangePasswordForm";

export const metadata: Metadata = { title: "Mein Konto" };

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <main className="mx-auto max-w-md space-y-5 p-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold">Mein Konto</h1>
        <SignOutButton />
      </div>
      <p className="text-stone-700">
        Angemeldet als <span className="font-semibold">{user.email}</span>
      </p>
      <section className="space-y-3 rounded-2xl border border-line bg-white p-5">
        <h2 className="text-lg font-semibold">Passwort ändern</h2>
        <p className="text-sm text-stone-600">
          Bitte ändere ein Passwort, das dir jemand anderes gegeben hat, gleich bei der ersten Anmeldung. Danach werden alle
          anderen Geräte abgemeldet.
        </p>
        <ChangePasswordForm />
      </section>
      <Link href="/app" className="inline-block underline">
        Zurück
      </Link>
    </main>
  );
}
