import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Stempelkarte", template: "%s · Stempelkarte" },
  description: "Digitale Stempelkarte",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#faf7f2",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Reading headers makes every page dynamic, which the CSP nonce requires.
  await headers();
  return (
    <html lang="de">
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
