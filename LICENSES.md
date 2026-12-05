# LICENSES.md – Verwendete Open-Source-Software

Stand: 03.12.2026, aus `package-lock.json` ausgewertet. Keine Rechtsberatung. Vor dem Marktstart erneut prüfen, z. B. mit `npx license-checker --summary`.

## Direkte Abhängigkeiten (Laufzeit)

| Paket | Version | Lizenz | Zweck |
|---|---|---|---|
| next | 16.5.0 | MIT | Web-Framework |
| react, react-dom | 19.3.1 | MIT | UI |
| better-auth | 1.7.29 | MIT | Login, Sessions, Passwort-Hashing, Rate-Limit (Telemetrie aus) |
| pg | 8.23.1 | MIT | PostgreSQL-Treiber |
| zod | 4.6.7 | MIT | Eingabevalidierung |
| qrcode | 1.5.4 | MIT | QR-Codes erzeugen |
| barcode-detector (+ zxing-wasm 3.1.8) | 3.2.5 | MIT (ZXing-C++: Apache-2.0) | QR-Scanner-Fallback; WASM wird selbst ausgeliefert, kein CDN |
| server-only | 0.0.1 | MIT | verhindert Server-Code im Browser-Bundle |

## Entwicklungswerkzeuge
TypeScript 6.0.3 (Apache-2.0), Tailwind CSS 4.3.5 (MIT), ESLint 9 + eslint-config-next (MIT), Vitest 5.1.2 (MIT), Playwright 1.65.2 (Apache-2.0), embedded-postgres 17.12.0-beta.19 (MIT; enthält PostgreSQL-Binärdateien unter der PostgreSQL-Lizenz, nur lokal/Test), tsx (MIT).

## Lizenzverteilung aller installierten Pakete
MIT 490, Apache-2.0 38, ISC 27, MPL-2.0 13, LGPL-3.0-or-later 10 (+4 gemischt), BSD-2/3-Clause 9, BlueOak 3, 0BSD 2, CC0 1, CC-BY-4.0 1, Python-2.0 1.

**Hinweise:**
- **LGPL-3.0:** nur `@img/sharp-libvips-*`, optionale Abhängigkeit von Next.js für die Bildoptimierung. Wird unverändert und dynamisch genutzt, nicht ausgeliefert an Endkunden. Bei SaaS-Betrieb nach üblicher Lesart unkritisch. Offen: bei Weitergabe von Software (On-Premise) erneut prüfen.
- **MPL-2.0:** `lightningcss` (CSS-Build) und `axe-core` (nur Entwicklung). Dateibezogenes Copyleft, nur relevant bei Änderung dieser Dateien.
- **CC-BY-4.0:** `caniuse-lite` (Browserdaten), Namensnennung über die Paketmetadaten.
- Keine AGPL/GPL-Abhängigkeiten gefunden.

Fremde Loyalty-Systeme, fremder Code und fremde Designs wurden **nicht** übernommen (Clean-Room, siehe COMPETITORS.md).
