"use client";

import QRCode from "qrcode";
import { useCallback, useEffect, useState } from "react";
import { StampCard, type StampCardBusiness } from "@/components/StampCard";
import { loadCards, saveCard, type StoredCard } from "@/lib/card-storage";
import { CARD_TOKEN_RE, cardUrl, formatManualCode } from "@/lib/codes";

interface PublicCard {
  business: StampCardBusiness;
  manualCode: string;
  stampCount: number;
  threshold: number;
  reward: string;
  cycle: number;
  status: "active" | "blocked";
  eligible: boolean;
  version: number;
}

type State =
  | { kind: "loading" }
  | { kind: "choose"; cards: StoredCard[] }
  | { kind: "missing" }
  | { kind: "not-found" }
  | { kind: "error" }
  | { kind: "ready"; card: PublicCard; qr: string };

const POLL_MS = 5000;

export function CardView() {
  const [token, setToken] = useState<string | null>(null);
  const [state, setState] = useState<State>({ kind: "loading" });
  const [offline, setOffline] = useState(false);

  // The token lives in the URL fragment: browsers never send it to the server.
  useEffect(() => {
    function fromHash() {
      const t = window.location.hash.slice(1);
      if (CARD_TOKEN_RE.test(t)) {
        setToken(t);
        return;
      }
      const stored = loadCards();
      if (stored.length === 1) {
        window.location.replace(`/k#${stored[0].token}`);
      } else if (stored.length > 1) {
        setState({ kind: "choose", cards: stored });
      } else {
        setState({ kind: "missing" });
      }
    }
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  const refresh = useCallback(async (t: string) => {
    try {
      const res = await fetch("/api/card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: t }),
        cache: "no-store",
      });
      if (res.status === 404) {
        setState({ kind: "not-found" });
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const card = (await res.json()) as PublicCard;
      setOffline(false);
      saveCard({ token: t, slug: card.business.slug, name: card.business.name });
      setState((prev) =>
        prev.kind === "ready" && prev.card.version === card.version ? prev : { kind: "ready", card, qr: prev.kind === "ready" ? prev.qr : "" },
      );
    } catch {
      setOffline(true);
      setState((prev) => (prev.kind === "ready" ? prev : { kind: "error" }));
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    // refresh() sets state only after an awaited fetch, not synchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh(token);
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh(token);
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [token, refresh]);

  // Generate the QR once the first card data has arrived.
  useEffect(() => {
    if (state.kind === "ready" && !state.qr && token) {
      QRCode.toDataURL(cardUrl(window.location.origin, token), { errorCorrectionLevel: "M", margin: 2, width: 360 }).then((qr) =>
        setState((prev) => (prev.kind === "ready" ? { ...prev, qr } : prev)),
      );
    }
  }, [state, token]);

  if (state.kind === "loading") {
    return <p className="p-6 text-center text-stone-600" role="status">Karte wird geladen …</p>;
  }
  if (state.kind === "choose") {
    return (
      <div className="space-y-3">
        <h1 className="font-display text-2xl font-bold">Deine Karten</h1>
        <ul className="space-y-2">
          {state.cards.map((c) => (
            <li key={c.token}>
              <a href={`/k#${c.token}`} className="block rounded-2xl border border-line bg-white p-4 font-semibold">
                {c.name}
              </a>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  if (state.kind === "missing" || state.kind === "not-found") {
    return (
      <div className="space-y-3 rounded-2xl border border-line bg-white p-5">
        <h1 className="font-display text-xl font-bold">Keine Karte gefunden</h1>
        <p className="text-stone-700">
          {state.kind === "not-found"
            ? "Dieser Kartenlink ist ungültig oder das Geschäft nutzt die Stempelkarte nicht mehr."
            : "Auf diesem Gerät ist keine Karte gespeichert. Scanne den QR-Aufsteller im Geschäft, um eine Karte zu erstellen."}
        </p>
      </div>
    );
  }
  if (state.kind === "error") {
    return (
      <div role="alert" className="space-y-3 rounded-2xl border border-line bg-white p-5">
        <h1 className="font-display text-xl font-bold">Keine Verbindung</h1>
        <p className="text-stone-700">Die Karte konnte nicht geladen werden. Prüfe deine Internetverbindung.</p>
        <button type="button" className="rounded-xl bg-accent px-4 py-2 font-semibold text-accent-ink" onClick={() => token && refresh(token)}>
          Erneut versuchen
        </button>
      </div>
    );
  }

  const { card, qr } = state;
  return (
    <div className="space-y-5">
      <StampCard
        business={card.business}
        stampCount={card.stampCount}
        threshold={card.threshold}
        reward={card.reward}
        eligible={card.eligible}
        blocked={card.status === "blocked"}
      />
      {offline && (
        <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          Offline: Der angezeigte Stand ist eventuell nicht aktuell.
        </p>
      )}
      <section className="rounded-3xl bg-white p-5 text-center shadow-sm" aria-label="Code zum Vorzeigen">
        <p className="text-sm font-medium text-stone-600">An der Kasse vorzeigen</p>
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element -- generated data URL
          <img src={qr} alt="QR-Code deiner Stempelkarte" className="mx-auto mt-2 aspect-square w-full max-w-[260px]" />
        ) : (
          <div className="mx-auto mt-2 aspect-square w-full max-w-[260px] animate-pulse rounded-xl bg-stone-100" />
        )}
        <p className="mt-3 text-sm text-stone-600">Falls der Scan nicht klappt, Code nennen:</p>
        <p className="font-mono text-3xl font-bold tracking-widest" data-testid="manual-code">
          {formatManualCode(card.manualCode)}
        </p>
      </section>
      <p className="text-sm text-stone-600">
        Tipp: Füge diese Seite zum Home-Bildschirm hinzu oder speichere sie als Lesezeichen. Ohne den Link lässt sich die Karte
        nicht wiederherstellen.
      </p>
    </div>
  );
}
