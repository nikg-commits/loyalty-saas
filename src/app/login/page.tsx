import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/session";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Anmelden" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/app");
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 p-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Anmelden</h1>
        <p className="mt-1 text-stone-600">Für Inhaber und Mitarbeitende.</p>
      </div>
      <LoginForm />
      <p className="text-sm text-stone-600">Passwort vergessen? Bitte beim Support melden.</p>
    </main>
  );
}
