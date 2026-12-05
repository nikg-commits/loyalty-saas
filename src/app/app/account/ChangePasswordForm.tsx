"use client";

import { useState } from "react";

const MIN_LENGTH = 12; // keep in sync with authBaseOptions.emailAndPassword.minPasswordLength

// Posts to Better Auth's own endpoint so that its session, origin and rate-limit checks apply.
// revokeOtherSessions: every other device (e.g. one the owner used to set up the account) is signed out.
export function ChangePasswordForm() {
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const currentPassword = String(form.get("currentPassword") ?? "");
    const newPassword = String(form.get("newPassword") ?? "");
    const confirm = String(form.get("confirmPassword") ?? "");
    if (newPassword.length < MIN_LENGTH || newPassword.length > 128) {
      setMessage({ ok: false, text: `Das neue Passwort muss ${MIN_LENGTH} bis 128 Zeichen lang sein.` });
      return;
    }
    if (newPassword !== confirm) {
      setMessage({ ok: false, text: "Die beiden neuen Passwörter stimmen nicht überein." });
      return;
    }
    if (newPassword === currentPassword) {
      setMessage({ ok: false, text: "Das neue Passwort muss sich vom bisherigen unterscheiden." });
      return;
    }
    setPending(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, revokeOtherSessions: true }),
      });
      if (res.ok) {
        formEl.reset();
        setMessage({ ok: true, text: "Passwort geändert. Alle anderen Geräte wurden abgemeldet." });
        return;
      }
      const code = ((await res.json().catch(() => null)) as { code?: string } | null)?.code;
      setMessage({
        ok: false,
        text:
          res.status === 429
            ? "Zu viele Versuche. Bitte einige Minuten warten."
            : res.status === 401
              ? "Deine Sitzung ist abgelaufen. Bitte melde dich erneut an."
              : code === "INVALID_PASSWORD"
                ? "Das bisherige Passwort ist falsch."
                : "Das Passwort konnte nicht geändert werden.",
      });
    } catch {
      setMessage({ ok: false, text: "Keine Verbindung. Bitte erneut versuchen." });
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block">
        <span className="mb-1 block font-medium">Bisheriges Passwort</span>
        <input name="currentPassword" type="password" autoComplete="current-password" required className="w-full rounded-xl border border-line bg-white px-4 py-3" />
      </label>
      <div>
        <label className="block">
          <span className="mb-1 block font-medium">Neues Passwort</span>
          <input
            name="newPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={MIN_LENGTH}
            maxLength={128}
            aria-describedby="pw-hint"
            className="w-full rounded-xl border border-line bg-white px-4 py-3"
          />
        </label>
        <p id="pw-hint" className="mt-1 text-sm text-stone-600">
          Mindestens {MIN_LENGTH} Zeichen. Am besten ein Passwort-Manager oder ein Satz aus mehreren Wörtern.
        </p>
      </div>
      <label className="block">
        <span className="mb-1 block font-medium">Neues Passwort wiederholen</span>
        <input name="confirmPassword" type="password" autoComplete="new-password" required className="w-full rounded-xl border border-line bg-white px-4 py-3" />
      </label>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={`rounded-xl p-3 ${message.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-danger"}`}>
          {message.text}
        </p>
      )}
      <button type="submit" disabled={pending} className="w-full rounded-xl bg-accent px-5 py-3 font-semibold text-accent-ink disabled:opacity-60">
        {pending ? "Wird gespeichert …" : "Passwort ändern"}
      </button>
    </form>
  );
}
