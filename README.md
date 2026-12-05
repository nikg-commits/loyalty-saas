# Loyalty SaaS (Arbeitsname)

Digitale Stempelkarten für inhabergeführte Geschäfte in der Region Trier. Multi-Tenant-SaaS: Händler richten ein Bonusprogramm ein, Endkunden erhalten per QR-Aufsteller eine Karte im Browser (später Apple/Google Wallet), Mitarbeitende stempeln per Kamera-Scanner.

> Der Name „Stamply“ wird **nicht** verwendet (im Markt belegt). Ein Produktname ist offen (siehe ROADMAP.md, Gründer-Aufgaben).

## Status (Stand 04.12.2026)

| Bereich | Status |
|---|---|
| Produktcode | **MVP-Slice (P0) lokal lauffähig:** Registrierung per QR, Browser-Karte, Scanner (Kamera + Code), Stempeln/Einlösen, Branding/Logo, Programm mit Limits, Team, Statistik, QR-Aufsteller, Passwort ändern. Sicherheitshärtung Login (Drosselung je Konto, fälschungssichere IP-Erkennung). Nicht deployt, nicht auf echten Geräten getestet. |
| Tests | 110 Vitest-Tests (DB-Sicherheits- und Invariantentests gegen echtes PostgreSQL 17 + Unit-Tests), 9 E2E-Tests (Playwright, Android-Chrome- und iPhone-Safari-Emulation) – alle grün am 04.12.2026 |
| Wallet | nicht begonnen (P1) |
| Früherer Prototyp | Chat-Frontend-Demo, nicht im Repository, kein Backend |
| `Projektzentrale.html` | Lokales Planungs-Dashboard des Gründers (Checklisten, Finanzrechner). Kein Produktbestandteil. |
| Phase 1 (Analyse) | In Arbeit, siehe ROADMAP.md |
| Git | Lokales Repository, kein Remote |

## Dokumente

| Datei | Inhalt |
|---|---|
| [CLAUDE.md](CLAUDE.md) | Vollständiger Ausgangskontext (Geschäft, Recht, Plan). Maßgebliche Quelle für Ziele und Regeln. |
| [AGENTS.md](AGENTS.md) | Arbeitsregeln für Codex und andere KI-Agenten |
| [PRODUCT.md](PRODUCT.md) | Anforderungen, User Stories, Abnahmekriterien |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Stack, Datenmodell, Schnittstellen, ADRs |
| [SECURITY.md](SECURITY.md) | Threat Model, Release-Gates |
| [ROADMAP.md](ROADMAP.md) | Meilensteine mit tatsächlichem Status, Aufgabenteilung |
| [COMPETITORS.md](COMPETITORS.md) | Quellenbezogene Wettbewerbsanalyse |
| [docs/interview-guide.md](docs/interview-guide.md) | Leitfaden für Inhaber-Gespräche |
| [docs/environment.md](docs/environment.md) | Geprüfte Entwicklungsumgebung und Setup-Schritte |
| [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) | Feature-Matrix, Widersprüche, Meilensteine |
| [LICENSES.md](LICENSES.md) | Open-Source-Lizenzen |

## Lokal starten

Voraussetzung: Node.js ≥ 22.12. Kein Docker nötig (ADR-010).

```bash
npm install          # lädt auch die lokalen PostgreSQL-17-Binärdateien
npm run dev          # startet Datenbank (.data/pg) + App auf http://localhost:3000
```

Beim ersten Start werden `.env.local` mit Zufalls-Secrets und zwei Demo-Händler angelegt:

| Login | Rolle |
|---|---|
| `inhaber@cafe-demo.test` | Owner „Café Demo“ |
| `team@cafe-demo.test` | Mitarbeiter „Café Demo“ |
| `inhaber@barber-demo.test` | Owner „Barber Demo“ |
| `team@barber-demo.test` | Mitarbeiter „Barber Demo“ |

Passwort für alle: `demo-passwort-123` (nur lokal, synthetische Daten).
Kundensicht: http://localhost:3000/r/cafe-demo

| Befehl | Zweck |
|---|---|
| `npm run check` | lint + typecheck + Tests + Build |
| `npm test` | Unit- und Datenbanktests (eigener Wegwerf-Cluster) |
| `npm run test:e2e` | Playwright (startet `npm run dev`, falls nicht aktiv) |
| `npm run db:reset` | lokale Datenbank löschen und neu befüllen |
| `npm run admin -- create-business --name "…" --slug … --owner-email … --reward "…"` | Händler anlegen (MVP ohne Admin-Oberfläche) |

**Kamera auf dem Handy testen:** Der Browser erlaubt die Kamera nur über HTTPS oder `localhost`. Für Tests im WLAN: `npm run dev -- --experimental-https` (selbstsigniertes Zertifikat) und `BETTER_AUTH_URL` in `.env.local` auf die HTTPS-Adresse setzen.

**Speicherplatz:** Auf diesem Mac liegen npm-Cache, Temp-Dateien und Playwright-Browser auf der SSD (`/Volumes/SSD- Karte Päter/.cache`), siehe docs/environment.md.
