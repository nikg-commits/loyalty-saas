"use client";

import { useState, useTransition } from "react";
import { StampCard } from "@/components/StampCard";
import { contrastRatio, MIN_CONTRAST, readableTextColor } from "@/lib/contrast";
import { MAX_LOGO_BYTES } from "@/lib/image";
import { removeLogoAction, updateBrandingAction, updateProgramAction, uploadLogoAction } from "../owner-actions";

export interface BusinessSettings {
  id: string;
  name: string;
  slug: string;
  brandPrimary: string;
  brandBackground: string;
  logoVersion: number | null;
  program: { rulesVersion: number; threshold: number; reward: string; maxStampsPerAction: number; maxStampsPerDay: number | null };
}

type Msg = { ok: boolean; text: string } | null;

function Message({ msg }: { msg: Msg }) {
  if (!msg) return null;
  return (
    <p role={msg.ok ? "status" : "alert"} className={`rounded-xl p-3 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-danger"}`}>
      {msg.text}
    </p>
  );
}

const input = "w-full rounded-xl border border-line bg-white px-3 py-2";

export function SettingsForms({ businessId, settings }: { businessId: string; settings: BusinessSettings }) {
  const [name, setName] = useState(settings.name);
  const [primary, setPrimary] = useState(settings.brandPrimary);
  const [background, setBackground] = useState(settings.brandBackground);
  const [program, setProgram] = useState(settings.program);
  const [brandMsg, setBrandMsg] = useState<Msg>(null);
  const [logoMsg, setLogoMsg] = useState<Msg>(null);
  const [programMsg, setProgramMsg] = useState<Msg>(null);
  const [pending, startTransition] = useTransition();

  const textContrast = contrastRatio(background, readableTextColor(background));
  const stampContrast = contrastRatio(background, primary);

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div className="md:order-2">
        <p className="mb-2 text-sm font-medium text-stone-600">Vorschau</p>
        <StampCard
          business={{ name: name || "…", slug: settings.slug, brandPrimary: primary, brandBackground: background, logoVersion: settings.logoVersion }}
          stampCount={Math.min(3, program.threshold)}
          threshold={program.threshold}
          reward={program.reward || "…"}
          eligible={false}
        />
      </div>

      <div className="space-y-8">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            startTransition(async () => {
              const r = await updateBrandingAction(businessId, { name, brandPrimary: primary, brandBackground: background });
              setBrandMsg(r.ok ? { ok: true, text: "Gespeichert." } : { ok: false, text: r.message });
            });
          }}
        >
          <h2 className="font-display text-xl font-bold">Aussehen</h2>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Name auf der Karte</span>
            <input className={input} value={name} maxLength={80} required onChange={(e) => setName(e.target.value)} />
          </label>
          <div className="flex gap-4">
            <label className="block">
              <span className="mb-1 block text-sm font-medium">Akzentfarbe</span>
              <input type="color" value={primary} onChange={(e) => setPrimary(e.target.value)} className="h-12 w-20 rounded-lg border border-line" />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium">Hintergrund</span>
              <input type="color" value={background} onChange={(e) => setBackground(e.target.value)} className="h-12 w-20 rounded-lg border border-line" />
            </label>
          </div>
          {(textContrast < MIN_CONTRAST || stampContrast < 3) && (
            <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              Geringer Kontrast ({stampContrast.toFixed(1)} : 1). Stempel sind auf diesem Hintergrund schwer zu erkennen. Empfohlen: mindestens 3 : 1.
            </p>
          )}
          <Message msg={brandMsg} />
          <button type="submit" disabled={pending} className="rounded-xl bg-accent px-4 py-2 font-semibold text-accent-ink disabled:opacity-60">
            Aussehen speichern
          </button>
        </form>

        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const file = form.get("logo");
            if (!(file instanceof File) || file.size === 0) return;
            if (file.size > MAX_LOGO_BYTES) {
              setLogoMsg({ ok: false, text: "Das Logo darf höchstens 256 KB groß sein." });
              return;
            }
            startTransition(async () => {
              const r = await uploadLogoAction(businessId, form);
              setLogoMsg(r.ok ? { ok: true, text: "Logo gespeichert." } : { ok: false, text: "Nur PNG, JPEG oder WebP bis 256 KB." });
            });
          }}
        >
          <h2 className="font-display text-xl font-bold">Logo</h2>
          <input name="logo" type="file" accept="image/png,image/jpeg,image/webp" className="block w-full text-sm" />
          <p className="text-xs text-stone-600">PNG, JPEG oder WebP, höchstens 256 KB, möglichst quadratisch.</p>
          <Message msg={logoMsg} />
          <div className="flex gap-2">
            <button type="submit" disabled={pending} className="rounded-xl bg-accent px-4 py-2 font-semibold text-accent-ink disabled:opacity-60">
              Logo hochladen
            </button>
            {settings.logoVersion !== null && (
              <button
                type="button"
                disabled={pending}
                className="rounded-xl border border-line px-4 py-2 font-semibold"
                onClick={() => startTransition(async () => {
                  const r = await removeLogoAction(businessId);
                  setLogoMsg(r.ok ? { ok: true, text: "Logo entfernt." } : { ok: false, text: r.message });
                })}
              >
                Logo entfernen
              </button>
            )}
          </div>
        </form>

        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            startTransition(async () => {
              const r = await updateProgramAction(businessId, program);
              setProgramMsg(
                r.ok
                  ? { ok: true, text: `Gespeichert (Regelversion ${r.data.rulesVersion}). Gilt für neue Karten und ab der nächsten Runde.` }
                  : { ok: false, text: r.message },
              );
            });
          }}
        >
          <h2 className="font-display text-xl font-bold">Bonusprogramm</h2>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Stempel bis zur Prämie (2–50)</span>
            <input type="number" min={2} max={50} required className={input} value={program.threshold}
              onChange={(e) => setProgram({ ...program, threshold: Number(e.target.value) })} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Prämie</span>
            <input className={input} maxLength={120} required value={program.reward} placeholder="z. B. Gratis-Kaffee"
              onChange={(e) => setProgram({ ...program, reward: e.target.value })} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Höchstens Stempel pro Vorgang (1–5)</span>
            <input type="number" min={1} max={5} required className={input} value={program.maxStampsPerAction}
              onChange={(e) => setProgram({ ...program, maxStampsPerAction: Number(e.target.value) })} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Höchstens Stempel pro Karte und Tag (leer = unbegrenzt)</span>
            <input type="number" min={1} max={50} className={input} value={program.maxStampsPerDay ?? ""}
              onChange={(e) => setProgram({ ...program, maxStampsPerDay: e.target.value === "" ? null : Number(e.target.value) })} />
          </label>
          <p className="text-sm text-stone-600">
            Laufende Karten behalten ihr bisheriges Ziel und ihre Prämie bis zur nächsten Einlösung.
          </p>
          <Message msg={programMsg} />
          <button type="submit" disabled={pending} className="rounded-xl bg-accent px-4 py-2 font-semibold text-accent-ink disabled:opacity-60">
            Programm speichern
          </button>
        </form>
      </div>
    </div>
  );
}
