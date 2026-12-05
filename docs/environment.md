# Entwicklungsumgebung (geprüft am 03.12.2026)

## Ist-Zustand

| Komponente | Befund | Bewertung |
|---|---|---|
| Rechner | Intel Core i5-1030NG7 (x86_64), **8 GB RAM**, macOS 15.7.9 | Ausreichend, aber knapp für den Supabase-Container-Stack |
| Projektordner | `/Volumes/SSD- Karte Päter/Online Kundenkarte ` (externes APFS-Volume, 219 GB frei) | Funktioniert für Build und Tests trotz Umlaut/Leerzeichen (geprüft 03.12.) |
| Node.js / npm | 22.22.2 / 10.9.7 | OK für Next.js 16 |
| git | 2.50.1 | OK |
| Homebrew | 7.0.10 | OK |
| Python | 3.14.8 | nicht benötigt |
| Deno | 2.9.2 | nicht benötigt |
| pnpm, bun | fehlen | nicht nötig (ADR-009: npm) |
| GitHub CLI `gh` | fehlt | für privates Repo nötig |
| Docker / Container-Runtime | **fehlt** | für lokales Supabase nötig |
| Supabase CLI | fehlt | wird als npm-devDependency installiert |

## Problem 1: Pfad mit Leerzeichen, Umlaut und Leerzeichen am Ende

Der Ordnername endet mit einem Leerzeichen (`Online Kundenkarte `), und das Volume heißt `SSD- Karte Päter`. Viele Werkzeuge (Shell-Skripte, Docker-Volume-Mounts, manche npm-Skripte) kommen mit solchen Pfaden schlecht zurecht.
Außerdem gibt Colima standardmäßig nur `$HOME` und `/tmp/colima` an die Container weiter, **nicht `/Volumes`**.

**Empfehlung:** Den Code in `~/dev/loyalty-saas` anlegen. Die Planungsdokumente bleiben entweder hier oder ziehen mit um. Alternative: SSD-Ordner ohne Sonderzeichen umbenennen und in `~/.colima/default/colima.yaml` unter `mounts` freigeben.

## Problem 2: Container-Runtime auf Intel-Mac

Laut Supabase-Doku (https://supabase.com/docs/guides/local-development/cli/getting-started) braucht der lokale Stack eine Container-Runtime. Für macOS empfiehlt die Doku OrbStack; Colima, Podman und Rancher Desktop werden ebenfalls genannt. Die „native runtime“ ohne Container unterstützt nur Apple Silicon.

| Option | Kosten/Lizenz | Bewertung |
|---|---|---|
| **Colima** | MIT, kostenlos, unterstützt Intel | **Empfohlen.** `brew install colima docker`, Start mit `colima start --cpu 2 --memory 4` |
| Docker Desktop | kostenlos für Unternehmen < 250 Mitarbeitende und < 10 Mio. USD Umsatz | möglich, verbraucht mehr RAM |
| OrbStack | kommerzielle Nutzung kostenpflichtig (Lizenz vor Nutzung prüfen) | nicht ohne Zustimmung |

Mit 8 GB RAM wird der Stack schlank gestartet: nicht benötigte Dienste werden ausgeschlossen, z. B. `npx supabase start -x studio,imgproxy,edge-runtime,logflare,vector,realtime` (die genauen Namen beim ersten Start prüfen).

**Fallback, wenn der Container-Stack zu langsam ist:** Ein kostenloses Supabase-Cloud-Projekt (Region `eu-central-1`) nur für Entwicklung mit synthetischen Daten. Laut Pricing-Seite: 2 aktive Projekte, Pausierung nach einer Woche Inaktivität, keine Backups. Das erfordert einen Account (Zustimmung des Gründers) und ist nicht für Produktion geeignet.

## Einrichtungsschritte (vom Gründer auszuführen oder freizugeben)

```bash
brew install colima docker gh
colima start --cpu 2 --memory 4
gh auth login                      # interaktiv, mit eigenem GitHub-Account
mkdir -p ~/dev && cd ~/dev         # falls Empfehlung zu Problem 1 angenommen
```

Danach (Phase 2, durch Claude): `create-next-app`, `npm i -D supabase`, `npx supabase init`, Migrationen, Tests.

## Getrennte Konten
GitHub, Supabase, Apple und Google: mit einer **privaten bzw. neuen Geschäfts-E-Mail**, nicht mit der Arbeitgeber-Adresse (Trennung von Global Innovations/Accelra, siehe CLAUDE.md).

## Nachtrag 03.12.2026: Entscheidung ohne Docker (ADR-010)
Colima/Docker werden nicht benötigt. `embedded-postgres` lädt echte PostgreSQL-17-Binärdateien als npm-Paket in `node_modules`. Die oben beschriebenen Pfadprobleme betrafen nur Docker-Mounts.

**Speicherplatz:** Die interne Platte war am 03.12. voll (ENOSPC beim `npm install`). Große Caches liegen deshalb auf der SSD:

```bash
export npm_config_cache="/Volumes/SSD- Karte Päter/.cache/npm"
export TMPDIR="/Volumes/SSD- Karte Päter/.cache/tmp/"
export PLAYWRIGHT_BROWSERS_PATH="/Volumes/SSD- Karte Päter/.cache/playwright"
```

Empfehlung: diese Zeilen in `~/.zshrc` eintragen. Der alte npm-Cache unter `~/.npm` (ca. 9 GB) kann mit `npm cache clean --force` gelöscht werden.
