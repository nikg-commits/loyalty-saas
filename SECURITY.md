# SECURITY.md – Threat Model und Release-Gates

Stand: 03.12.2026, nach dem ersten MVP-Slice. „Automatisiert geprüft“ heißt: Tests grün **lokal**. Das ersetzt kein unabhängiges Review (G10).

## 1. Schützenswerte Werte
1. Integrität von Stempeln und Prämien (Händler verliert Geld bei Betrug).
2. Mandantentrennung der Händlerdaten.
3. Kartentoken (wer den Token hat, sieht die Karte).
4. Zugangsdaten und Sessions von Owner und Mitarbeitenden.
5. Geheimnisse: Supabase service_role, später Apple-Pass-Schlüssel, Google-Service-Account, APNs-Schlüssel.
6. Personenbezogene Daten: E-Mail-Adressen der Händler und Mitarbeitenden, pseudonyme Karten-IDs, IP-Adressen in Logs.

## 2. Bedrohungen (STRIDE-Auswahl) und Gegenmaßnahmen

| Bedrohung | Beispiel | Gegenmaßnahme |
|---|---|---|
| Spoofing | Angreifer fälscht `X-Forwarded-For`, um IP-Limits zu umgehen | IP nur aus einem konfigurierten Header (`CLIENT_IP_HEADER`) und nur mit `TRUST_PROXY=1`; Listen werden verworfen; IPv6 auf /64 gekürzt (`src/server/client-ip.ts`). Gilt für Better Auth und eigene Limits. |
| Spoofing | Passwort raten verteilt über viele IPs | Drosselung je Konto: 10 Fehlversuche je 15 min (HMAC der E-Mail, `app.login_throttle_*`). Unbekannte E-Mails werden gleich behandelt. |
| Spoofing | Endkunde stempelt sich selbst | Stempeln nur mit Session + aktiver Membership. Registrierungs-QR ≠ Karten-QR. |
| Tampering | Client sendet `stamp_count=10` | Server ignoriert Stände, nur `delta` 1–5. Stand wird in der DB-Funktion berechnet. |
| Tampering | Doppelte Einlösung durch zwei Geräte | Zeilensperre + `unique(card_id, cycle)` |
| Repudiation | Mitarbeiter bestreitet Buchung | append-only Transaktionen mit `actor_id` |
| Information disclosure | IDOR: `card_id` eines fremden Händlers | RLS + Berechtigungsprüfung in der Funktion + zusammengesetzte FKs. Einheitliche Fehlermeldung „Karte nicht gefunden“. |
| Information disclosure | Token in Logs/Referer | Token nur gehasht gespeichert, Log-Filter, `Referrer-Policy: no-referrer` auf `/c/*` |
| DoS | Massenregistrierung von Karten | Rate-Limit pro IP und Händler, Turnstile/Captcha erst bei Bedarf |
| Elevation | Ex-Mitarbeiter stempelt weiter | Membership-Status bei jeder Aktion prüfen, nicht nur beim Login |
| Elevation | service_role im Browser | Nur Server-Code. CI-Check: kein `SERVICE_ROLE` in `NEXT_PUBLIC_*` oder im Client-Bundle. |
| XSS | Prämientext mit HTML | React-Escaping, kein `dangerouslySetInnerHTML`, CSP |
| Upload | SVG-Logo mit Skript | Nur PNG/JPEG/WebP, Magic-Byte-Prüfung, Größenlimit |

## 3. Release-Gates (alle mit automatisiertem Test, sofern möglich)

| Gate | Prüfung | Test | Status |
|---|---|---|---|
| G1 | Händler A kann Objekte von Händler B weder lesen noch ändern noch verknüpfen, auch nicht über direkte API mit manipulierter ID. Zwei Händler × Rollen owner/employee/anon. | `tests/db/tenant-isolation.test.ts`, E2E | **automatisiert geprüft** |
| G2 | Anonyme, gesperrte und entfernte Mitarbeitende können nicht stempeln oder einlösen | `tests/db/authorization.test.ts`, E2E (Sperre wirkt in offener Session) | **automatisiert geprüft** |
| G3 | Manipulierte Client-Werte werden abgelehnt, Rate-Limits greifen | `tests/db/booking.test.ts`, `public.test.ts`, `security-invariants.test.ts`, `src/server/security.test.ts` | **weitgehend (04.12.):** Delta/Limits/Registrierung/Code-Suche; Login je Konto (10 Fehlversuche/15 min, live mit 10 verschiedenen IPs geprüft) und je IP; Kartenabruf 300/min je IP; IP nur aus vertrauenswürdigem Proxy-Header. Offen: Proxy-Header beim echten Hoster prüfen |
| G4 | Gleiche Idempotency-ID → genau 1 Ereignis. 2 parallele Einlösungen → genau 1 Prämie. | `tests/db/booking.test.ts` (10 parallele Verbindungen) | **automatisiert geprüft** |
| G5 | Wallet-Fehler macht keine Buchung rückgängig, Retry funktioniert, veralteter Wallet-Stand erlaubt keine Doppelprämie | Integration (V1) | offen |
| G6 | Keine Secrets/Token/PII in Client-Bundle, Logs, Git, Fehlerausgaben | CI-Bundle-Check + gitleaks (`.github/workflows/ci.yml`, aktiv erst nach Push) | **teilweise:** Bundle lokal geprüft; Token nie in URL-Pfad; gitleaks noch nicht gelaufen |
| G7 | Sichere Header (CSP, HSTS, X-Frame-Options/frame-ancestors, Referrer-Policy), CSRF-Schutz bei Server Actions, Upload-Prüfung | E2E-Header-Test, Unit-Test Magic Bytes | **teilweise:** CSP mit Nonce, Header, Magic-Byte-Prüfung umgesetzt; HSTS nur in Produktion, dort ungetestet |
| G8 | Backup-Wiederherstellung getestet, Lösch-/Exportprozess definiert | manuell, dokumentiert | offen |
| G9 | E2E-Flow auf Mobile Safari und Chrome sowie auf echten Geräten | Playwright + manuell | offen |
| G10 | Unabhängiges Security-Review durch einen Menschen, keine kritischen offenen Punkte | extern | offen |

Kein Produktivbetrieb mit echten Kundendaten, solange G1–G4, G6, G7 und G8 nicht erfüllt sind. G10 ist vor dem regulären Marktstart Pflicht.

## 3a. Bekannte Restrisiken (Stand 04.12.2026)
1. **Server ist Vertrauensgrenze:** Wer SQL als `app_runtime` ausführen kann, kann `app.user_id` setzen und jeden Nutzer spielen. Schutz: parametrisierte Queries, keine dynamischen SQL-Strings, Rolle ohne direkte Schreibrechte.
2. **Login-Limits:** Je IP nur mit `TRUST_PROXY=1` und einem Header, den der Proxy **überschreibt** (Vercel/nginx: `x-real-ip`, Cloudflare: `cf-connecting-ip`). Ohne das teilen sich alle Clients einen Zähler (sicher, aber Verfügbarkeitsrisiko; Server warnt beim Start). Die Drosselung je Konto erlaubt einem Angreifer, der eine Händler-E-Mail kennt, deren Login für 15 min zu blockieren (bewusst in Kauf genommen; Admin kann helfen). Fester 15-min-Fenster: an der Fenstergrenze sind bis zu 20 Versuche möglich.
3. **Passwörter:** Initialpasswörter werden generiert (16 Zeichen) und persönlich übergeben. Seit 04.12. können Nutzer sie unter „Konto“ ändern (min. 12 Zeichen, andere Sessions werden beendet, 5 Versuche/5 min). Es gibt **keinen Zwang** zur Änderung beim ersten Login und keinen Abgleich mit geleakten Passwörtern. Reset per E-Mail fehlt (P1, braucht Mailanbieter).
4. **E-Mail-Existenz:** Owner erfahren beim Anlegen, ob eine E-Mail bereits ein Konto hat.
5. **Better-Auth-Sessions** speichern IP-Adresse und User-Agent der Händler (PII, Löschfrist definieren).
6. **Kartenverlust:** Karte hängt am Link/localStorage. Keine Wiederherstellung ohne Identität (bewusst, PRODUCT.md).
7. **Öffentliche Endpunkte:** Kartenabruf (300/min) und Registrierung (10/h) sind je IP nur begrenzt, wenn die IP vertrauenswürdig ist. Die Registrierung hat zusätzlich ein Händler-Gesamtlimit von 500/h: Ein Angreifer kann damit die Registrierung eines Händlers für bis zu 1 h blockieren und Müllkarten erzeugen. Abhilfe bei Bedarf: Captcha (z. B. Turnstile) oder WAF beim Hoster.
9. **Schema-Invarianten** werden automatisch geprüft (keine Funktion für PUBLIC ausführbar, `search_path` in jeder SECURITY-DEFINER-Funktion, RLS auf allen Tabellen, keine Schreibrechte für `app_runtime`). Neue Migrationen, die das verletzen, lassen `npm test` scheitern.
8. **Dev-Server** lauscht auch im LAN (für Handy-Tests). Nur synthetische Daten verwenden.

## 4. Geheimnisse
- Lokal nur in `.env.local` (git-ignoriert). Vorlage: `.env.example` ohne Werte.
- Produktion: Secret-Store des Hosters. Pass-Zertifikate mit Ablaufdatum in ROADMAP.md vermerken.
- Bei Leck: Schlüssel rotieren, betroffene Sessions invalidieren, Incident-Notiz anlegen.

## 5. Meldung von Sicherheitslücken
Vor dem Marktstart eine Kontaktadresse (security@<domain>) und `/.well-known/security.txt` einrichten.
