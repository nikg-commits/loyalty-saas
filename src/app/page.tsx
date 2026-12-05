import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <h1 className="font-display text-3xl font-bold">Digitale Stempelkarte</h1>
      <p className="text-stone-600">
        Kundinnen und Kunden erhalten ihre Karte über den QR-Aufsteller im Geschäft. Für Inhaber und Mitarbeitende:
      </p>
      <Link href="/login" className="rounded-xl bg-accent px-5 py-3 text-center font-semibold text-accent-ink">
        Anmelden
      </Link>
    </main>
  );
}
