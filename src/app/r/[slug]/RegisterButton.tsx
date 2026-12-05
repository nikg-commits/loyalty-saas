"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { loadCards, saveCard, type StoredCard } from "@/lib/card-storage";
import { registerCardAction } from "./actions";

export function RegisterButton({ slug, name, color, textColor }: { slug: string; name: string; color: string; textColor: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [existing, setExisting] = useState<StoredCard | null>(null);

  useEffect(() => {
    // Reading localStorage is only possible after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setExisting(loadCards().find((c) => c.slug === slug) ?? null);
  }, [slug]);

  function create() {
    setError(null);
    startTransition(async () => {
      const result = await registerCardAction(slug);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      saveCard({ token: result.data.token, slug, name });
      router.push(`/k#${result.data.token}`);
    });
  }

  const buttonClass = "w-full rounded-2xl px-5 py-4 text-lg font-semibold shadow-sm disabled:opacity-60";

  return (
    <div className="space-y-3">
      {existing ? (
        <>
          <a href={`/k#${existing.token}`} className={`${buttonClass} block text-center`} style={{ backgroundColor: color, color: textColor }}>
            Meine Karte öffnen
          </a>
          <button type="button" onClick={create} disabled={pending} className="w-full py-2 text-sm underline">
            {pending ? "Wird erstellt …" : "Neue Karte erstellen"}
          </button>
        </>
      ) : (
        <button type="button" onClick={create} disabled={pending} className={buttonClass} style={{ backgroundColor: color, color: textColor }}>
          {pending ? "Karte wird erstellt …" : "Stempelkarte erstellen"}
        </button>
      )}
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
