"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// Posts to Better Auth's own endpoint so that its rate limiting and CSRF/origin checks apply.
export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const form = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/auth/sign-in/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
      });
      if (res.ok) {
        router.replace("/app");
        router.refresh();
        return;
      }
      setError(res.status === 429 ? "Zu viele Anmeldeversuche. Bitte einige Minuten warten." : "E-Mail oder Passwort ist falsch.");
    } catch {
      setError("Keine Verbindung. Bitte erneut versuchen.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block">
        <span className="mb-1 block font-medium">E-Mail</span>
        <input name="email" type="email" autoComplete="username" required className="w-full rounded-xl border border-line bg-white px-4 py-3 text-lg" />
      </label>
      <label className="block">
        <span className="mb-1 block font-medium">Passwort</span>
        <input name="password" type="password" autoComplete="current-password" required className="w-full rounded-xl border border-line bg-white px-4 py-3 text-lg" />
      </label>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-danger">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending} className="w-full rounded-xl bg-accent px-5 py-3 text-lg font-semibold text-accent-ink disabled:opacity-60">
        {pending ? "Anmeldung …" : "Anmelden"}
      </button>
    </form>
  );
}
