import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StampCard, type StampCardBusiness } from "@/components/StampCard";
import { readableTextColor } from "@/lib/contrast";
import { callJson } from "@/server/db";
import { RegisterButton } from "./RegisterButton";

type PublicBusiness = StampCardBusiness & { threshold: number; reward: string };

async function load(slug: string) {
  if (!/^[a-z0-9-]{3,40}$/.test(slug)) return null;
  return callJson<PublicBusiness | null>(null, "select app.get_public_business($1) as r", [slug]);
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const b = await load((await params).slug);
  return { title: b ? `Stempelkarte ${b.name}` : "Stempelkarte" };
}

export default async function RegisterPage({ params }: { params: Promise<{ slug: string }> }) {
  const business = await load((await params).slug);
  if (!business) notFound();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 p-5">
      <StampCard business={business} stampCount={0} threshold={business.threshold} reward={business.reward} eligible={false} />
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-bold">Deine digitale Stempelkarte</h1>
        <p className="text-stone-700">
          Ohne App und ohne Anmeldung. Wir fragen weder Namen noch E-Mail oder Telefonnummer ab.
        </p>
      </div>
      <RegisterButton
        slug={business.slug}
        name={business.name}
        color={business.brandPrimary}
        textColor={readableTextColor(business.brandPrimary)}
      />
      <p className="text-sm text-stone-600">
        Wichtig: Die Karte ist an den Link gebunden. Speichere ihn als Lesezeichen oder auf dem Home-Bildschirm. Geht der
        Link verloren, können wir die Karte nicht wiederherstellen.
      </p>
    </main>
  );
}
