# Implementierungsplan MVP (P0)

Stand: 03.12.2026. Grundlage: CLAUDE.md, COMPETITORS.md (Fassung 17:57), PRODUCT.md, ARCHITECTURE.md. Der Fortschritt wird in ROADMAP.md abgehakt.

## 1. Feature-Matrix

Evidenz: **A** = Anbieteraussage auf öffentlicher Website (nicht selbst getestet), **–** = keine Evidenz. Kein Wettbewerber wurde mit eigenem Konto getestet.

| Funktion | Prio | Evidenz bei Wettbewerbern | Unsere Umsetzung (eigenständig) | Status |
|---|---|---|---|---|
| Mandantenfähige Web-App | P0 | A (alle) | Postgres-RLS + zusammengesetzte Tenant-FKs + Prüfung in DB-Funktionen | ✓ M2 |
| Händlerlogin | P0 | A (alle) | Better Auth, E-Mail + Passwort, keine Selbstregistrierung | ✓ M3 |
| Mitarbeiterrollen owner/employee, Sperren wirkt sofort | P0 | A Treubar, Hillcard; DigitaleStempelkarte nur Team-PIN | `memberships` mit Rolle/Status, bei jeder Buchung geprüft | ✓ M3/M5 |
| Branding: Name, Logo, Farben | P0 | A (alle) | Logo PNG/JPEG/WebP ≤ 256 KB in DB, Magic-Byte-Prüfung, Kontrastwarnung | ✓ M5 (Logo-Upload nur Unit-getestet) |
| Programm: Stempelziel + Prämie | P0 | A (alle) | `rules_version`, laufende Runde behält Snapshot (ADR-006) | ✓ M2/M5 |
| Konfigurierbares Stempellimit | P0 | A DigitaleStempelkarte | max. Stempel pro Vorgang (1–5) und pro Karte und Tag | ✓ M2 |
| Öffentlicher Registrierungs-QR (≠ Stempel-QR) | P0 | A (alle) | `/r/<slug>` mit Button, rate-limitiert, kann nichts stempeln | ✓ M4 |
| Zufällige, nicht erratbare Kartenkennung | P0 | – (nicht prüfbar) | 256-Bit-Token, nur SHA-256 in DB; 8-stelliger Code für manuelle Eingabe | ✓ M2 |
| Keine Pflichtangaben (Name, Geburtstag, E-Mail) | P0 | A Hillcard ja; Treubar, Clever Stempel, DigitaleStempelkarte verlangen Daten | Registrierung ohne jedes Formularfeld | ✓ M4 |
| Browser-Karte mit Fortschritt | P0 | A Hillcard, DigitaleStempelkarte | `/k#<token>`: Token im URL-Fragment, gelangt nicht in Serverlogs | ✓ M4 |
| Kamerascanner mit manueller Eingabe | P0 | A Hillcard (Kartennummer), DigitaleStempelkarte (Scanner/PIN) | Native `BarcodeDetector`, sonst Polyfill (zxing-wasm, lokal ausgeliefert, kein CDN) | ✓ M4 (manuelle Eingabe E2E-getestet; Kamera nur gebaut, auf echten Geräten ungetestet) |
| Atomare Stempel/Einlösung + Idempotenz | P0 | – (intern, nicht prüfbar) | Postgres-Funktionen, `FOR UPDATE`, Unique-Constraints, Parallelitätstest | ✓ M2 |
| Audit-Log | P0 | – | `audit_logs` ohne Token/PII, geschrieben in den DB-Funktionen | ✓ M2 |
| Fehlerrückmeldung | P0 | – | Einheitliche Fehlercodes, deutsche Meldungen, keine Existenz-Leaks | ✓ M4 |
| Grundlegende Statistik | P0 | A (alle) | Karten gesamt, Stempel/Einlösungen 7/30 Tage, aktive Karten | ✓ M5 |
| Druckbarer QR-Aufsteller | P0 | A Clever Stempel (Druckvorlagen laut Website, nicht verifiziert) | Druckseite A6 mit Print-CSS | ✓ M5 (Ausdruck ungeprüft) |
| Apple/Google Wallet | P1 | A (fast alle) | offizielle APIs, Outbox mit Retry | nicht begonnen |
| Kartenwiederherstellung | P1 | A Clever Stempel/DigitaleStempelkarte über E-Mail | MVP: Karte zusätzlich im Browser-Speicher. Freiwillige Wiederherstellung später. | teilweise (localStorage) |
| Einladungen per E-Mail, Export, Backups, Rechnungen, Admin-UI | P1 | – | – | nicht begonnen |
| Push/Marketing, NFC, Offline-Stempeln, Filialen, Kasse | P2 | A Treubar, Clever Stempel | nicht vor Kundenvalidierung | – |

## 2. Gefundene Widersprüche zwischen den Dokumenten

| # | Widerspruch | Auflösung (Vorschlag) | Wer entscheidet |
|---|---|---|---|
| W1 | COMPETITORS.md wurde um 17:57 ersetzt. Die alte Fassung (Treubar-Einstellung, Hosting, Pflichtdaten, Mitarbeiterkonten) ist ohne Git-Commit verloren. PRODUCT.md und README verweisen noch auf die alten Inhalte. | Teil wiederhergestellt in `docs/competitors-public-pages-2026-12-03.md`. **Sofort committen**, damit das nicht wieder passiert. | G |
| W2 | Treubar: Laut alter Fassung wird der Dienst zum **31.12.2026 eingestellt**. Die neue Fassung erwähnt das nicht und nennt Treubar als Quelle „erheblichen Preisdrucks“. | Banner auf treubar.de selbst prüfen. Bei Einstellung: Preisdruck fällt weg, dafür Wechselkunden als Chance. | G (2 min im Browser) |
| W3 | Preistest: CLAUDE.md Starter 14,90 + 49 / Business 29,90 + 99 / Gründer 19,90 + 49. COMPETITORS.md 19,90 + 49 vs. 29,90 + 99. Interview-Leitfaden 19,90–29,90. | Vorschlag: zwei Varianten wie in COMPETITORS.md testen, 14,90 nicht anbieten (CLAUDE.md: nicht unter Preis verkaufen). | G |
| W4 | P0 (COMPETITORS.md) enthält QR-Aufsteller, Audit-Log, Stempellimit und Mitarbeiterrollen. In CLAUDE.md/PRODUCT.md stehen QR-Aufsteller und Mitarbeiterverwaltung erst in V1, Stempellimit fehlt ganz. | Umgesetzt wird P0 laut deinem Auftrag. PRODUCT.md wird angepasst. Mitarbeitende: Anlegen + Sperren ist P0, E-Mail-Einladung P1. | erledigt (C) |
| W5 | Gate Woche 1 („2 von 5 Inhabern interessiert, bevor Code entsteht“) vs. Auftrag, jetzt zu implementieren. | Der Code ist lokal und kostet kein Geld. Das Gate gilt weiter für alle **Ausgaben** (Apple, Hosting, Domain) und für Wallet-Arbeit. | G |
| W6 | ADR-001/004/005 (Supabase Auth/Storage, lokales Supabase mit Docker) vs. Entscheidung vom 03.12.: ohne Docker. | ADR-010 ersetzt sie (siehe ARCHITECTURE.md). Supabase bleibt als **Postgres-Hoster** möglich. | erledigt (G hat entschieden) |
| W7 | PRODUCT.md M-1 „Magic Link oder Passwort“, ADR-004 Magic Link. Ohne Mailversand ist Magic Link lokal nicht sinnvoll. | MVP: Passwort. Magic Link/Passwort-Reset per Mail kommt mit dem Mailanbieter (P1). Bis dahin setzt der Admin per Skript zurück. | erledigt (C) |
| W8 | ARCHITECTURE.md: Karte unter `/c/<token>`, SECURITY.md: „Logs filtern `/c/*`“. | Token im URL-Fragment (`/k#token`). Browser senden das Fragment nie an den Server, also wird nichts gefiltert. | erledigt (C) |
| W9 | PRODUCT.md M-3 Logo max. 1 MB. | 256 KB reichen für Kartenlogos und halten die DB klein (Speicherung als `bytea`, kein Storage-Dienst nötig). | erledigt (C) |
| W10 | CLAUDE.md-Datenmodell enthält `profiles`. Mit Better Auth übernimmt dessen `user`-Tabelle diese Rolle. | Plattform-Admins in eigener Tabelle `platform_admins`. | erledigt (C) |
| W11 | ROADMAP Phase 4: Apple Developer Program erst ab 18. Der Gründer ist Schüler (Abitur 2027). | Alter und Vertragsfähigkeit vor Wallet-Planung klären, sonst nur Google Wallet/Browser. | G |

Die Wirtschaftlichkeitszahlen in CLAUDE.md und COMPETITORS.md habe ich nachgerechnet. Sie sind untereinander konsistent: 6 × 29,90 = 179,40 MRR; 179,40 − 60 − 9 = 110,40; 773,40 − 729 = 44,40.

## 3. Meilensteine

Stand 03.12.2026 abends: M0–M6 lokal erledigt, Details und Nachweise in ROADMAP.md. „✓“ in der Matrix = umgesetzt und automatisiert getestet, nicht auf echten Geräten.

Jeder Meilenstein endet mit grünen Checks (`npm run check`) und einem ROADMAP-Eintrag.

| # | Inhalt | Abnahme |
|---|---|---|
| M0 | Plan, Feature-Matrix, Widersprüche, ADR-010 | dieses Dokument |
| M1 | Fundament: Next.js 16, TS 6, Tailwind 4, ESLint, Vitest, Playwright, eingebettetes Postgres 17, Migrationsrunner, CI-Datei | lint/typecheck/test/build grün |
| M2 | DB-Kern: Schema, Rollen, RLS, `add_stamps`/`redeem_reward`/Registrierung/öffentliche Kartenansicht, Rate-Limit, Audit | DB-Tests für G1–G4 grün |
| M3 | Auth + Händlerkontext: Better Auth, Login, Händlerauswahl, Seed mit 2 synthetischen Händlern | Login im Browser, Owner A sieht nur A |
| M4 | Kunden-Workflow: Registrierung, Browser-Karte, Scanner (Kamera + Code), Stempeln, Einlösen | E2E-Test mit manuellem Code |
| M5 | Owner-Funktionen: Branding/Logo, Programm, Team (anlegen/sperren), Statistik, QR-Aufsteller | Unit + E2E |
| M6 | Sicherheitsheader (CSP mit Nonce), Doku, Restrisiken | Header-Test, Doku aktuell |

Nicht in diesem Plan: Deployment, Accounts, Wallets, E-Mail-Versand (alles zustimmungspflichtig bzw. P1).
