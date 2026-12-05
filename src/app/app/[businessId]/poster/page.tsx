import type { Metadata } from "next";
import QRCode from "qrcode";
import { logoUrl } from "@/components/StampCard";
import { readableTextColor } from "@/lib/contrast";
import { callJson } from "@/server/db";
import { serverEnv } from "@/server/env";
import { requireMembership } from "@/server/session";
import { PrintButton } from "./PrintButton";

export const metadata: Metadata = { title: "QR-Aufsteller" };

interface Settings {
  name: string;
  slug: string;
  brandPrimary: string;
  brandBackground: string;
  logoVersion: number | null;
  program: { threshold: number; reward: string };
}

export default async function PosterPage({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  const { user, business } = await requireMembership(businessId, { ownerOnly: true });
  const s = await callJson<Settings>(user.id, "select app.get_business_settings($1) as r", [business.id]);
  const url = `${serverEnv().BETTER_AUTH_URL.replace(/\/$/, "")}/r/${s.slug}`;
  const qr = await QRCode.toDataURL(url, { errorCorrectionLevel: "Q", margin: 1, width: 600 });
  const logo = logoUrl(s);
  return (
    <div className="space-y-4">
      <div className="no-print flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold">QR-Aufsteller</h1>
        <PrintButton />
      </div>
      <p className="no-print text-sm text-stone-600">Format A6 hochkant. Im Druckdialog „Tatsächliche Größe“ wählen.</p>
      <article
        className="mx-auto flex aspect-[105/148] w-full max-w-[105mm] flex-col items-center justify-between rounded-2xl p-6 text-center print:rounded-none"
        style={{ backgroundColor: s.brandBackground, color: readableTextColor(s.brandBackground) }}
      >
        <div className="flex flex-col items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- own logo endpoint */}
          {logo && <img src={logo} alt="" className="h-14 w-14 rounded-xl bg-white object-contain p-1" />}
          <h2 className="font-display text-2xl font-bold leading-tight">{s.name}</h2>
        </div>
        <div>
          <p className="font-display text-xl font-bold">Digitale Stempelkarte</p>
          <p className="text-sm">
            {s.program.threshold} Stempel = {s.program.reward}
          </p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL */}
        <img src={qr} alt={`QR-Code zur Registrierung: ${url}`} className="w-3/4 rounded-lg bg-white p-2" />
        <div className="text-xs">
          <p className="font-semibold">Mit der Handykamera scannen. Ohne App, ohne Anmeldung.</p>
          <p className="mt-1 break-all opacity-80">{url}</p>
        </div>
      </article>
    </div>
  );
}
