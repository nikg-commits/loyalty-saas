import type { Metadata } from "next";
import Link from "next/link";
import { callJson } from "@/server/db";
import { serverEnv } from "@/server/env";
import { requireMembership } from "@/server/session";

export const metadata: Metadata = { title: "Übersicht" };

interface Stats {
  cardsTotal: number;
  cardsActive30d: number;
  cardsRegistered7d: number;
  stamps7d: number;
  stamps30d: number;
  redemptions7d: number;
  redemptions30d: number;
}

export default async function OverviewPage({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  const { user, business } = await requireMembership(businessId, { ownerOnly: true });
  const stats = await callJson<Stats>(user.id, "select app.business_stats($1) as r", [business.id]);
  const registrationUrl = `${serverEnv().BETTER_AUTH_URL.replace(/\/$/, "")}/r/${business.slug}`;
  const tiles: [string, number][] = [
    ["Karten gesamt", stats.cardsTotal],
    ["Neue Karten (7 Tage)", stats.cardsRegistered7d],
    ["Aktive Karten (30 Tage)", stats.cardsActive30d],
    ["Stempel (7 Tage)", stats.stamps7d],
    ["Stempel (30 Tage)", stats.stamps30d],
    ["Eingelöste Prämien (30 Tage)", stats.redemptions30d],
  ];
  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold">Übersicht</h1>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3" data-testid="stats">
        {tiles.map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-line bg-white p-4">
            <dt className="text-sm text-stone-600">{label}</dt>
            <dd className="font-display text-3xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <section className="space-y-2 rounded-2xl border border-line bg-white p-4">
        <h2 className="font-semibold">Registrierungslink für Kunden</h2>
        <p className="break-all font-mono text-sm" data-testid="registration-url">{registrationUrl}</p>
        <p className="text-sm text-stone-600">
          Dieser Link (bzw. der QR-Aufsteller) erstellt nur Karten. Stempeln ist damit nicht möglich.{" "}
          <Link href={`/app/${business.id}/poster`} className="underline">
            QR-Aufsteller drucken
          </Link>
        </p>
      </section>
    </div>
  );
}
