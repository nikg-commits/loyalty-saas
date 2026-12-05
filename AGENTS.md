# AGENTS.md – Regeln für Codex und andere KI-Agenten

Ausgangskontext ist **[CLAUDE.md](CLAUDE.md)**. Lies sie vor jeder Aufgabe. Diese Datei wiederholt sie nicht, sondern fasst nur die verbindlichen Arbeitsregeln zusammen. Bei Widersprüchen gilt: ADR in ARCHITECTURE.md > CLAUDE.md > diese Datei.

## Sprache
- Antworten und Dokumentation: Deutsch.
- Code, Bezeichner, Commit-Messages, Migrationsnamen: Englisch.

## Vor dem Arbeiten
1. README.md, ROADMAP.md und den betroffenen Abschnitt von ARCHITECTURE.md lesen.
2. Den tatsächlichen Stand im Repository prüfen. Keinen Implementierungsstand erfinden.
3. Vor neuen Abhängigkeiten: aktuelle Version, Lizenz und Wartungsstatus prüfen und in ARCHITECTURE.md (Abschnitt „Abhängigkeiten“) eintragen.

## Grenzen (ohne ausdrückliche Zustimmung des Gründers verboten)
- Kostenpflichtige Accounts, Deployments, Domains, Wallet-Konten.
- Externe Schreibaktionen: Push zu GitHub, E-Mails, Formulare, Veröffentlichungen.
- Geheimnisse in Repository, Logs, Chat oder Browser-Code. `.env*` (außer `.env.example`) niemals committen.
- Produktivkundendaten in Tests. Nur synthetische Seed-Daten.
- Login in Konkurrenzprodukte, Umgehung von Zugangssperren, Übernahme fremder Texte, Designs oder Assets.

## Technische Pflichtregeln
- Jede Stempel- und Einlöseaktion wird serverseitig geprüft, idempotent und atomar gebucht (siehe ARCHITECTURE.md, „Buchungslogik“).
- RLS ist deny-by-default. Jede neue Tabelle braucht Policies **und** einen Tenant-Isolationstest.
- `service_role`-Schlüssel nur in Server-Code, nie in `NEXT_PUBLIC_*`-Variablen.
- Kartentoken nie loggen, nur ihren Hash speichern.

## Definition of Done
- lint, typecheck, Unit- und DB-Tests grün; bei UI-Flows Playwright.
- Kurze Doku-Änderung (README-Status, ROADMAP-Haken, ggf. ADR).
- Abschlussbericht: Was geändert, Tests/Ergebnisse, offene Risiken, nächster kleinster Schritt.
- Rechtliche Fragen als offen markieren, nie als „konform“ bezeichnen.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
