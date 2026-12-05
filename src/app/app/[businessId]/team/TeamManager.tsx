"use client";

import { useState, useTransition } from "react";
import { createEmployeeAction, setEmployeeStatusAction } from "../owner-actions";

export interface TeamMember {
  userId: string;
  email: string;
  name: string;
  role: "owner" | "employee";
  status: "active" | "suspended" | "removed";
}

export function TeamManager({ businessId, members, currentUserId }: { businessId: string; members: TeamMember[]; currentUserId: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  function setStatus(userId: string, status: TeamMember["status"]) {
    setError(null);
    startTransition(async () => {
      const r = await setEmployeeStatusAction(businessId, userId, status);
      if (!r.ok) setError(r.message);
    });
  }

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h1 className="font-display text-2xl font-bold">Team</h1>
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-danger">{error}</p>}
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
          {members.map((m) => (
            <li key={m.userId} className="flex flex-wrap items-center justify-between gap-2 p-4">
              <div className="min-w-0">
                <p className="font-semibold">{m.name}{m.userId === currentUserId ? " (du)" : ""}</p>
                <p className="truncate text-sm text-stone-600">{m.email}</p>
                <p className="text-sm">
                  {m.role === "owner" ? "Inhaber" : "Mitarbeiter"} ·{" "}
                  <span className={m.status === "active" ? "text-emerald-800" : "text-danger"}>{m.status === "active" ? "aktiv" : "gesperrt"}</span>
                </p>
              </div>
              {m.role === "employee" && (
                <div className="flex gap-2">
                  {m.status === "active" ? (
                    <button type="button" disabled={pending} onClick={() => setStatus(m.userId, "suspended")} className="rounded-lg border border-line px-3 py-2 text-sm font-semibold">
                      Sperren
                    </button>
                  ) : (
                    <button type="button" disabled={pending} onClick={() => setStatus(m.userId, "active")} className="rounded-lg border border-line px-3 py-2 text-sm font-semibold">
                      Entsperren
                    </button>
                  )}
                  <button type="button" disabled={pending} onClick={() => setStatus(m.userId, "removed")} className="rounded-lg border border-line px-3 py-2 text-sm font-semibold text-danger">
                    Entfernen
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
        <p className="text-sm text-stone-600">Sperren wirkt sofort bei der nächsten Buchung, auch auf bereits angemeldeten Geräten.</p>
      </section>

      <form
        className="space-y-3 rounded-2xl border border-line bg-white p-4"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          setCreated(null);
          startTransition(async () => {
            const r = await createEmployeeAction(businessId, { name, email });
            if (r.ok) {
              setCreated(r.data);
              setName("");
              setEmail("");
            } else {
              setError(r.message);
            }
          });
        }}
      >
        <h2 className="font-display text-xl font-bold">Mitarbeiter anlegen</h2>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Name</span>
          <input required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-line px-3 py-2" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">E-Mail (Login)</span>
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-line px-3 py-2" />
        </label>
        <button type="submit" disabled={pending} className="rounded-xl bg-accent px-4 py-2 font-semibold text-accent-ink disabled:opacity-60">
          Anlegen
        </button>
        {created && (
          <div role="status" className="space-y-1 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
            <p className="font-semibold">Konto angelegt. Zugangsdaten jetzt persönlich weitergeben, sie werden nur einmal angezeigt:</p>
            <p>E-Mail: <span className="font-mono">{created.email}</span></p>
            <p>Passwort: <span className="font-mono" data-testid="initial-password">{created.password}</span></p>
            <p>Die Person sollte das Passwort nach der ersten Anmeldung unter „Konto“ ändern.</p>
          </div>
        )}
      </form>
    </div>
  );
}
