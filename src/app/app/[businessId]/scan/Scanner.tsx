"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatManualCode } from "@/lib/codes";
import type { StaffCardState } from "@/lib/types";
import { addStampsAction, lookupCardAction, redeemAction } from "./actions";

interface Detector {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}

let zxingPrepared = false;

/** Native BarcodeDetector where available (Chrome Android), otherwise zxing-wasm served from /vendor. */
async function createDetector(): Promise<Detector> {
  const w = window as unknown as { BarcodeDetector?: { new (o: { formats: string[] }): Detector; getSupportedFormats(): Promise<string[]> } };
  if (w.BarcodeDetector) {
    try {
      if ((await w.BarcodeDetector.getSupportedFormats()).includes("qr_code")) return new w.BarcodeDetector({ formats: ["qr_code"] });
    } catch {
      // fall through to the polyfill
    }
  }
  const mod = await import("barcode-detector/ponyfill");
  if (!zxingPrepared) {
    mod.prepareZXingModule({
      overrides: { locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? "/vendor/zxing_reader.wasm" : prefix + path) },
    });
    zxingPrepared = true;
  }
  return new mod.BarcodeDetector({ formats: ["qr_code"] });
}

type CameraState = "off" | "starting" | "on" | "denied" | "unavailable";
type Pending = { kind: "stamp" | "redeem"; delta: number; key: string };
type Feedback = { tone: "ok" | "error" | "warn"; text: string } | null;

export function Scanner({ businessId, maxPerAction }: { businessId: string; maxPerAction: number }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const loopRef = useRef<number | null>(null);
  const [camera, setCamera] = useState<CameraState>("off");
  const [card, setCard] = useState<StaffCardState | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [code, setCode] = useState("");
  const [delta, setDelta] = useState(1);
  const [unclear, setUnclear] = useState<Pending | null>(null);
  const [confirmRedeem, setConfirmRedeem] = useState(false);

  const stopCamera = useCallback(() => {
    if (loopRef.current) window.clearInterval(loopRef.current);
    loopRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamera((c) => (c === "on" || c === "starting" ? "off" : c));
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  const lookup = useCallback(
    async (input: { kind: "scan" | "code"; value: string }) => {
      setBusy(true);
      setFeedback(null);
      try {
        const res = await lookupCardAction(businessId, input);
        if (res.ok) {
          setCard(res.data);
          setDelta(1);
          setUnclear(null);
          setConfirmRedeem(false);
        } else {
          setFeedback({ tone: "error", text: res.message });
        }
      } catch {
        setFeedback({ tone: "error", text: "Keine Verbindung. Bitte erneut versuchen." });
      } finally {
        setBusy(false);
      }
    },
    [businessId],
  );

  async function startCamera() {
    setFeedback(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamera("unavailable");
      return;
    }
    setCamera("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      streamRef.current = stream;
      const video = videoRef.current!;
      video.srcObject = stream;
      await video.play();
      const detector = await createDetector();
      setCamera("on");
      let scanning = false;
      loopRef.current = window.setInterval(async () => {
        if (scanning || video.readyState < 2) return;
        scanning = true;
        try {
          const codes = await detector.detect(video);
          if (codes.length > 0) {
            stopCamera();
            await lookup({ kind: "scan", value: codes[0].rawValue });
          }
        } catch {
          // a single failed frame is not an error
        } finally {
          scanning = false;
        }
      }, 250);
    } catch (e) {
      stopCamera();
      const name = (e as DOMException)?.name;
      setCamera(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "unavailable");
    }
  }

  /** Books with retry. The idempotency key is reused for retries of the same tap only. */
  async function book(kind: "stamp" | "redeem", d: number, reuse?: Pending) {
    if (!card) return;
    const pending: Pending = reuse ?? { kind, delta: d, key: crypto.randomUUID() };
    setBusy(true);
    setFeedback(null);
    setConfirmRedeem(false);
    let result: Awaited<ReturnType<typeof addStampsAction>> | null = null;
    for (let attempt = 0; attempt < 3 && !result; attempt++) {
      try {
        result =
          pending.kind === "stamp"
            ? await addStampsAction(businessId, card.cardId, pending.delta, pending.key)
            : await redeemAction(businessId, card.cardId, pending.key);
      } catch {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
    }
    setBusy(false);
    if (!result) {
      setUnclear(pending);
      setFeedback({ tone: "warn", text: "Verbindung unterbrochen. Nicht neu buchen, sondern „Erneut senden“ tippen." });
      return;
    }
    setUnclear(null);
    if (!result.ok) {
      setFeedback({ tone: "error", text: result.message });
      return;
    }
    const s = result.data;
    setCard(s);
    setDelta(1);
    if (s.replayed) {
      setFeedback({ tone: "ok", text: "Bereits gebucht. Es wurde nichts doppelt gebucht." });
    } else if (pending.kind === "redeem") {
      setFeedback({ tone: "ok", text: `Prämie eingelöst: ${s.redeemedReward}. Neue Runde gestartet.` });
    } else {
      setFeedback({ tone: "ok", text: `${pending.delta} Stempel gebucht.` });
    }
  }

  function reset() {
    setCard(null);
    setFeedback(null);
    setUnclear(null);
    setCode("");
    setConfirmRedeem(false);
  }

  const feedbackClass =
    feedback?.tone === "ok" ? "bg-emerald-50 text-emerald-900" : feedback?.tone === "warn" ? "bg-amber-50 text-amber-900" : "bg-red-50 text-danger";

  return (
    <div className="mx-auto max-w-md space-y-4">
      {feedback && (
        <p role={feedback.tone === "ok" ? "status" : "alert"} className={`rounded-xl p-3 font-medium ${feedbackClass}`}>
          {feedback.text}
        </p>
      )}

      {!card && (
        <>
          <section className="overflow-hidden rounded-3xl bg-stone-900 text-white">
            <video ref={videoRef} playsInline muted className={`aspect-square w-full object-cover ${camera === "on" ? "" : "hidden"}`} />
            {camera !== "on" && (
              <div className="flex aspect-square flex-col items-center justify-center gap-4 p-6 text-center">
                {camera === "denied" && <p>Kamera-Zugriff wurde verweigert. Erlaube ihn in den Browser-Einstellungen oder gib den Code unten ein.</p>}
                {camera === "unavailable" && <p>Keine Kamera verfügbar (HTTPS nötig). Bitte den Code unten eingeben.</p>}
                {camera === "starting" && <p role="status">Kamera wird gestartet …</p>}
                {(camera === "off" || camera === "denied" || camera === "unavailable") && (
                  <button type="button" onClick={startCamera} className="rounded-2xl bg-white px-6 py-4 text-lg font-semibold text-stone-900">
                    Kamera starten
                  </button>
                )}
              </div>
            )}
          </section>
          {camera === "on" && (
            <button type="button" onClick={stopCamera} className="w-full py-2 text-sm underline">
              Kamera stoppen
            </button>
          )}

          <form
            className="space-y-2 rounded-3xl border border-line bg-white p-4"
            onSubmit={(e) => {
              e.preventDefault();
              lookup({ kind: "code", value: code });
            }}
          >
            <label htmlFor="manual-code" className="block font-medium">
              Code manuell eingeben
            </label>
            <div className="flex gap-2">
              <input
                id="manual-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="ABCD-EFGH"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={12}
                className="min-w-0 flex-1 rounded-xl border border-line px-3 py-3 font-mono text-xl uppercase tracking-widest"
              />
              <button type="submit" disabled={busy || code.trim().length < 8} className="rounded-xl bg-accent px-4 font-semibold text-accent-ink disabled:opacity-50">
                Suchen
              </button>
            </div>
          </form>
        </>
      )}

      {card && (
        <section className="space-y-4 rounded-3xl border border-line bg-white p-5" aria-label="Gefundene Karte">
          <div className="flex items-baseline justify-between">
            <p className="font-mono text-sm text-stone-600">Karte {formatManualCode(card.manualCode)}</p>
            <p className="text-sm text-stone-600">Runde {card.cycle}</p>
          </div>
          <p className="text-center font-display text-6xl font-bold" data-testid="stamp-count">
            {card.stampCount}
            <span className="text-3xl text-stone-500"> / {card.threshold}</span>
          </p>
          <p className="text-center text-stone-700">Prämie: {card.reward}</p>

          {card.status === "blocked" ? (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-danger">Diese Karte ist gesperrt.</p>
          ) : (
            <>
              {maxPerAction > 1 && (
                <div className="flex items-center justify-center gap-3" role="group" aria-label="Anzahl Stempel">
                  <button type="button" aria-label="Weniger" onClick={() => setDelta((d) => Math.max(1, d - 1))} className="h-12 w-12 rounded-full border border-line text-2xl">
                    −
                  </button>
                  <span className="w-10 text-center text-2xl font-bold" aria-live="polite">{delta}</span>
                  <button type="button" aria-label="Mehr" onClick={() => setDelta((d) => Math.min(maxPerAction, d + 1))} className="h-12 w-12 rounded-full border border-line text-2xl">
                    +
                  </button>
                </div>
              )}
              {unclear ? (
                <button type="button" disabled={busy} onClick={() => book(unclear.kind, unclear.delta, unclear)} className="w-full rounded-2xl bg-amber-500 px-5 py-4 text-lg font-semibold text-stone-900 disabled:opacity-60">
                  {busy ? "Sende …" : "Erneut senden"}
                </button>
              ) : (
                <button type="button" disabled={busy} onClick={() => book("stamp", delta)} className="w-full rounded-2xl bg-accent px-5 py-5 text-xl font-bold text-accent-ink disabled:opacity-60">
                  {busy ? "Bucht …" : `+${delta} Stempel`}
                </button>
              )}
              {card.eligible && !unclear && (
                confirmRedeem ? (
                  <div className="space-y-2 rounded-2xl bg-emerald-50 p-3">
                    <p className="font-medium">{card.reward} jetzt einlösen?</p>
                    <div className="flex gap-2">
                      <button type="button" disabled={busy} onClick={() => book("redeem", 0)} className="flex-1 rounded-xl bg-emerald-700 px-4 py-3 font-semibold text-white disabled:opacity-60">
                        Ja, einlösen
                      </button>
                      <button type="button" onClick={() => setConfirmRedeem(false)} className="flex-1 rounded-xl border border-line px-4 py-3 font-semibold">
                        Abbrechen
                      </button>
                    </div>
                  </div>
                ) : (
                  <button type="button" disabled={busy} onClick={() => setConfirmRedeem(true)} className="w-full rounded-2xl border-2 border-emerald-700 px-5 py-4 text-lg font-semibold text-emerald-800">
                    Prämie einlösen: {card.reward}
                  </button>
                )
              )}
            </>
          )}
          <button type="button" onClick={reset} className="w-full rounded-2xl border border-line px-5 py-3 font-semibold">
            Nächste Karte
          </button>
        </section>
      )}
    </div>
  );
}
