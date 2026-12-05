# ROADMAP.md – Meilensteine mit tatsächlichem Status

Legende: `[x]` erledigt und geprüft · `[~]` begonnen · `[ ]` offen. **G** = Gründer, **C** = Claude/Codex, **G+C** = gemeinsam.
Planbudget: 92 h Gründerzeit. Claude-Arbeitszeit wird nicht gezählt, aber jedes Review durch dich schon.

## Phase 1 – Analyse & Vorbereitung (03.–09.12., 5 h)

- [x] C: Umgebung inspiziert → docs/environment.md
- [x] C: Projektdokumente angelegt (README, AGENTS, PRODUCT, ARCHITECTURE, SECURITY, ROADMAP, COMPETITORS)
- [x] C: Öffentliche Seiten von 4 Wettbewerbern ausgewertet → COMPETITORS.md
- [x] C: Interview-Leitfaden → docs/interview-guide.md
- [x] C: Lokales Git-Repository angelegt (ohne Remote)
- [x] C: Feature-Matrix, Widerspruchsliste und Implementierungsplan → docs/IMPLEMENTATION_PLAN.md
- [x] G: Entscheidung Stack ohne Docker (ADR-010, 03.12.)
- [ ] G: Dokumente lesen, ADR-001 bis ADR-006 und ADR-009 bestätigen oder ändern (≈ 45 min)
- [ ] G: Testkarten bei Hillcard, DigitaleStempelkarte, Clever Stempel anlegen und auf dem eigenen Handy durchspielen (≈ 60 min)
- [ ] G: Fünf Inhaber persönlich befragen (≈ 2 h inkl. Wege), Notizen nach Leitfaden
- [x] ~~Projektpfad/Colima~~ entfällt durch ADR-010; Code bleibt auf der SSD (Build und Tests laufen dort)
- [ ] G: GitHub-Account (privat, nicht Arbeitgeber) + `brew install gh` + `gh auth login` (erst wenn gepusht werden soll)
- [ ] G: Widersprüche W2, W3, W5, W11 in docs/IMPLEMENTATION_PLAN.md entscheiden
- [ ] C: Nach den Gesprächen PRODUCT.md anpassen
- **Gate Woche 1:** mindestens 2 von 5 Inhabern ernsthaft interessiert → sonst Segment/Angebot überdenken, bevor Code entsteht.

## Stand 03.12.2026 abends: MVP-Slice vorgezogen
Auf Auftrag des Gründers wurden Phase 2 und der Kern von Phase 3 bereits lokal umgesetzt (ohne Kosten, ohne Deployment). Gate Woche 1 gilt weiter für alle **Ausgaben** und für Wallet-Arbeit.

| Meilenstein | Status | Nachweis |
|---|---|---|
| M1 Fundament (Next 16, TS 6, Tailwind 4, ESLint, Vitest, Playwright, Postgres 17 lokal, Migrationen, CI-Datei) | [x] | `npm run check` grün |
| M2 DB-Kern (Schema, Rollen, RLS, Buchungsfunktionen, Rate-Limit, Audit) | [x] | 68 DB-Tests grün (G1, G2, G4; G3 teilweise) |
| M3 Auth + Händlerkontext + Seed (2 Händler) | [x] | E2E-Login, Owner B sieht A nicht (404) |
| M4 Kunden-Workflow (Registrierung, Browser-Karte, Scanner, Stempeln, Einlösen) | [x] lokal | E2E grün; **Kamera auf echten Geräten ungetestet** |
| M5 Owner-Funktionen (Branding/Logo, Programm, Team, Statistik, QR-Aufsteller) | [x] lokal | E2E (Programm, Team-Sperre), Logo-Upload nur Unit-getestet |
| M6 Sicherheitsheader, Doku | [x] | E2E-Header-Test |
| M7 Sicherheitshärtung 1 (04.12.): fälschungssichere Client-IP, Login-Drosselung je Konto, Passwort ändern mit Session-Widerruf, Rate-Limit Kartenabruf, Schema-Invariantentests (ADR-013) | [x] lokal | 110 Vitest + 9 E2E grün; Drosselung live mit 10 IPs geprüft |
| Kamera-Scan auf 2 echten Smartphones über HTTPS | [ ] G | siehe README „Kamera auf dem Handy testen“ |
| Ausdruck QR-Aufsteller prüfen | [ ] G | |

## Phase 2 – Technisches Fundament (10.–16.12., 9 h; vor dem 12.12. nur leicht) – ursprüngliche Planung

| # | Meilenstein | Prüfbar durch | Wer |
|---|---|---|---|
| 2.1 | Next.js-Grundgerüst, Tailwind, shadcn, ESLint, Vitest, Playwright, `.env.example` | `npm run lint && npm run typecheck && npm test && npm run build` grün | C |
| 2.2 | Supabase lokal läuft, Migration 0001 (businesses, profiles, memberships, programs, cards, transactions, redemptions, audit_logs) | `npx supabase db reset` ohne Fehler | C |
| 2.3 | RLS-Policies + pgTAP-Tests für 2 Händler × 3 Rollen (Gate G1/G2) | `npx supabase test db` grün | C |
| 2.4 | Magic-Link-Login lokal (Mails im lokalen Inbucket/Mailpit) | Login im Browser | C, G testet |
| 2.5 | Dashboard-Skelett mit Händlerauswahl, Seed mit zwei Demo-Händlern | Demo: Owner A sieht nur A | C, G testet |
| 2.6 | CI-Workflow (lint/typecheck/test/build, gitleaks) als Datei – Aktivierung erst beim Push | Datei vorhanden, lokal mit `act` optional | C |

## Phase 3 – Kernprodukt (17.–23.12., 14 h)

| # | Meilenstein | Prüfbar durch | Wer |
|---|---|---|---|
| 3.1 | Bonusprogramm anlegen/ändern mit `rules_version` | Unit + DB-Test | C |
| 3.2 | Öffentliche Registrierung + Token + Browser-Karte + QR | Playwright | C |
| 3.3 | `add_stamps` / `redeem_reward` als DB-Funktionen (Gate G3/G4 inkl. Parallelitätstest) | Integrationstests | C |
| 3.4 | Scanner-Seite mit Kamera + manueller Eingabe | Test auf 2 echten Smartphones über HTTPS-Tunnel oder LAN-HTTPS | C baut, **G testet** |
| 3.5 | Minimalstatistik | Unit-Test + Sichtprüfung | C |
| 3.6 | Vollständiger E2E-Flow (PRODUCT.md § 7) | Playwright Chromium + WebKit | C |
| 3.7 | Demo-Modus für Verkaufsgespräche (lokal oder Preview) | G führt 2-min-Demo vor | G+C |

## Phase 4 – Wallets (24.–30.12., 15 h)
Nur nach Gate Monat 1 und deiner Zustimmung zu den Accounts.
- [ ] G: Google Pay & Wallet Console Issuer-Account + Cloud-Projekt (kostenlos, Konto auf dich)
- [ ] G: Apple Developer Program (≈ 99 USD/Jahr), **erst nach Validierung**. Hinweis: Mitgliedschaft unter 18 Jahren nicht möglich, Alter und Vertragsfähigkeit prüfen.
- [ ] C: LoyaltyClass/Object, Save-Link-JWT, Outbox + Worker + Retry
- [ ] C: .pkpass-Erzeugung, Apple-Webservice, APNs-Update
- [ ] G: Tests auf echten iPhones/Android-Geräten

## Phase 5 – Sicherheit & Gründung (31.12.–06.01., 12 h)
- [ ] C: Gates G5–G7, Backup-Restore-Probe, Hosting-ADR-007 mit AVV-/Subprozessor-Vergleich
- [ ] G: Nebentätigkeit/IP schriftlich mit Arbeitgeber, Krankenkasse, Gewerbeanmeldung vor Geschäftsbetrieb, ELSTER, Rechtsprüfung (Impressum, Datenschutz, AVV, AGB), Domain/Name nach DPMA/EUIPO-Recherche
- [ ] G: Zustimmung zu Produktions-Accounts (Supabase Pro ≈ 25 USD/Monat, Hosting)

## Phasen 6–8 – Piloten, Optimierung, Vertrieb (07.01.–03.02., 37 h)
Wie in CLAUDE.md. Echte Daten erst, wenn die Gates G1–G4, G6–G8 erfüllt sind und die rechtlichen Punkte geklärt sind. C liefert: QR-Aufsteller-PDF, Onboarding-Checkliste, Supportanleitung, Rechnungsvorlage (vom Steuerstatus abhängig, von dir prüfen lassen), Fehlerbehebung aus Pilot-Feedback.

## Aufgabenteilung im Überblick

**Nur du (G) kannst:** Gespräche mit Inhabern, Vertrieb und Demos vor Ort, Accounts auf deinen Namen (GitHub, Supabase, Google, Apple, Domain), Zahlungen, Verträge, Gewerbe/ELSTER/Krankenkasse, Klärung mit Arbeitgeber, Beauftragung der Rechtsprüfung und des Security-Reviews, Tests auf echten Geräten, Freigaben (Push, Deploy, Ausgaben), Endentscheidungen bei ADRs und beim Namen.

**Ich (C) kann automatisiert:** Code, Migrationen, RLS-Policies, Tests, CI-Konfiguration, Dokumentation, ADR-Entwürfe, öffentliche Recherche (Preise, Doku, Lizenzen), Entwürfe für Leitfäden, Checklisten, Demo-Daten, QR-Aufsteller-Layout, Rechnungs- und Vertragsentwürfe **als Entwurf zur Prüfung**, Kostenrechnungen.

**Gemeinsam:** Produktentscheidungen nach Feedback, Testen auf Geräten (ich schreibe die Testskripte), Fehleranalyse im Pilot.
