import type { Metadata } from "next";
import { CardView } from "./CardView";

export const metadata: Metadata = { title: "Meine Stempelkarte" };

export default function CardPage() {
  return (
    <main className="mx-auto min-h-dvh max-w-md p-5">
      <CardView />
    </main>
  );
}
