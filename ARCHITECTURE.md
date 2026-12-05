# ARCHITECTURE.md

Stand: 03.12.2026 (abends, nach MVP-Slice). Status jeder Entscheidung siehe ADR-Liste. „Vorgeschlagen“ heißt, dass die Entscheidung vom Gründer bestätigt werden muss.

> **Umgesetzter Stand:** ADR-010 (ohne Docker) ersetzt Teile von ADR-001/004/005. Das tatsächlich implementierte Schema steht in `db/migrations/`. Die Abschnitte unten sind entsprechend aktualisiert.

## 1. Überblick

```
Endkunde (Browser)                 Mitarbeitende/Owner (Browser)
   │ /k#<token> (Fragment!)           │ Session-Cookie (Better Auth)
   │ POST /api/card {token}           │ Server Actions (Origin-Prüfung durch Next.js)
   ▼                                  ▼
Next.js App Router (Server Components, Server Actions, Route Handlers, proxy.ts für CSP)
   │ Rolle app_runtime                │ Rolle app_auth (nur Schema "auth")
   │ set_config('app.user_id', …)     │
   ▼                                  ▼
PostgreSQL 17: Schema "app" (RLS, SECURITY-DEFINER-Funktionen, Ledger) | Schema "auth" (Better Auth)
   │
   └─► Worker (V1): wallet_sync_jobs → Apple APNs / Google Wallet REST
```

Die Datenbank ist die einzige Quelle der Wahrheit. Wallet-Karten und Browser-Ansicht sind nur Anzeigen.

## 2. Stack (Versionen am 03.12.2026 per `npm view` geprüft)

| Baustein | Wahl | Version | Lizenz | Hinweis |
|---|---|---|---|---|
| Framework | Next.js (App Router) | 16.5.0 | MIT | Node ≥ 20.9 nötig, lokal Node 22.22 vorhanden |
| UI | React | 19.3.1 | MIT | |
| Sprache | TypeScript | 6.0.3 | Apache-2.0 | 7.x nicht möglich: `eslint-config-next` 16.5 verlangt `<6.1` |
| Styling | Tailwind CSS | 4.3.5 | MIT | shadcn/ui bisher nicht nötig (wenige, einfache Komponenten) |
| Datenbank | PostgreSQL 17 über `pg` | 8.23.1 | MIT | Produktion: beliebiger EU-Postgres-Hoster (z. B. Supabase nur als DB), siehe ADR-007 |
| Auth | Better Auth (E-Mail + Passwort, keine Selbstregistrierung) | 1.7.29 | MIT | ADR-010; Telemetrie ausgeschaltet |
| Lokale DB | embedded-postgres (echte PG-17-Binärdateien aus npm) | 17.12.0-beta.19 | MIT | nur Dev/Test, kein Docker nötig |
| Validierung | zod | 4.6.7 | MIT | |
| QR erzeugen | qrcode | 1.5.4 | MIT | |
| QR scannen | nativer `BarcodeDetector`, Fallback `barcode-detector` (zxing-wasm) | 3.2.5 | MIT | ADR-008; WASM liegt unter `/vendor`, kein CDN |
| Unit-Tests | Vitest | 5.1.2 | MIT | |
| E2E | Playwright | 1.65.2 | Apache-2.0 | |
| Apple Wallet (V1) | passkit-generator | 3.7.0 | MIT | |
| Google Wallet (V1) | google-auth-library, jose | 11.3.4 / 6.2.19 | Apache-2.0 / MIT | |

## 3. Datenmodell

> **Umgesetzt** in `db/migrations/0002_core.sql` (Schema `app`, nicht `public`). Abweichungen vom Entwurf unten: `profiles` entfällt (Better-Auth-Tabelle `auth.user` + `app.platform_admins`); Logo als `bytea` ≤ 256 KB in `businesses`; `loyalty_programs` hat zusätzlich `max_stamps_per_action` (1–5) und `max_stamps_per_day`; `actor_id` in Ledgern ohne FK (Historie bleibt bei Kontolöschung); `rate_limits`-Tabelle. Rollen: `app_runtime` darf nur ausgewählte Spalten lesen (kein `token_hash`) und Funktionen ausführen, **keine** direkten Schreibrechte.

Ursprünglicher Entwurf:

Alle Tabellen in `public` mit aktiviertem RLS. `id uuid default gen_random_uuid()`. Zeitstempel `timestamptz`.

```sql
businesses(id, name, slug unique, logo_path, brand_primary, brand_background,
           status check in ('active','suspended','terminated'), created_at, updated_at)

profiles(id = auth.users.id, display_name null, is_platform_admin bool default false, created_at)

memberships(user_id, business_id, role check in ('owner','employee'),
            status check in ('active','suspended','removed'), created_at,
            primary key (user_id, business_id))

loyalty_programs(id, business_id, threshold int check 2..50, reward_description,
                 rules_version int, active bool, created_at,
                 unique (business_id, id))          -- Ziel für zusammengesetzte FKs
  -- höchstens ein aktives Programm je Händler: partial unique index (business_id) where active

customer_cards(id, business_id, program_id, public_token_hash bytea unique,
               manual_code text,                    -- kurzer Code für Fallback-Eingabe
               stamp_count int >= 0, cycle int >= 1,
               cycle_threshold int, cycle_reward text,   -- Snapshot zu Rundenbeginn (ADR-006)
               status check in ('active','blocked'), version int, created_at, updated_at,
               unique (business_id, id), unique (business_id, manual_code),
               foreign key (business_id, program_id) references loyalty_programs(business_id, id))

stamp_transactions(id, business_id, card_id, actor_id, idempotency_key uuid,
                   delta int check 1..5, cycle int, created_at,
                   unique (business_id, idempotency_key),
                   foreign key (business_id, card_id) references customer_cards(business_id, id))

redemptions(id, business_id, card_id, cycle, actor_id, idempotency_key uuid,
            threshold_at_redemption int, reward_description text, created_at,
            unique (card_id, cycle), unique (business_id, idempotency_key),
            foreign key (business_id, card_id) references customer_cards(business_id, id))

audit_logs(id, business_id null, actor_id, event_type, metadata jsonb, created_at)
  -- metadata ohne Token, ohne PII

-- V1:
wallet_devices(...), wallet_sync_jobs(card_id, version, provider, attempts, next_retry_at, status),
subscriptions(business_id, plan, status, provider_ref null)
```

**Tenant-Schutz durch Constraints:** Zusammengesetzte Fremdschlüssel `(business_id, card_id)` verhindern, dass eine Transaktion von Händler A auf eine Karte von Händler B zeigt, auch wenn eine Policy fehlerhaft wäre.

`stamp_transactions` und `redemptions` sind append-only: keine UPDATE/DELETE-Policy, zusätzlich ein Trigger, der UPDATE/DELETE ablehnt.

## 4. Buchungslogik (Postgres-Funktionen)

`add_stamps(p_card_id uuid, p_delta int, p_idempotency_key uuid) returns card_state`
1. `auth.uid()` muss eine aktive Membership für den Händler der Karte haben (owner oder employee), und der Händler muss `active` sein.
2. Wenn schon eine Transaktion mit `(business_id, idempotency_key)` existiert, wird ohne neue Buchung der aktuelle Stand zurückgegeben.
3. `SELECT … FROM customer_cards WHERE id = p_card_id FOR UPDATE` sperrt die Kartenzeile.
4. Transaktion einfügen, dann `stamp_count += p_delta` und `version += 1`, danach Outbox-Eintrag (V1).
5. Alles in einer Transaktion.

`redeem_reward(p_card_id, p_idempotency_key)`
1. Berechtigung wie oben, Zeile sperren.
2. `stamp_count >= cycle_threshold`, sonst Fehler `NOT_ELIGIBLE`.
3. `INSERT INTO redemptions (card_id, cycle, …)`. Der Unique-Constraint `(card_id, cycle)` ist eine zweite Sicherung gegen Doppeleinlösung.
4. `stamp_count -= cycle_threshold`, `cycle += 1`, neuer Schwellen-Snapshot aus dem aktiven Programm.

Die Funktionen sind `SECURITY DEFINER` mit festem `search_path = ''`, prüfen die Berechtigung selbst und sind nur für die Rolle `authenticated` ausführbar. Vom Client kommen nur `card_id`, `delta` (begrenzt) und Idempotency-Key, niemals ein Stempelstand.

**Zwei echte Käufe vs. Retry:** Der Client erzeugt pro Tipp auf „Stempeln“ einen neuen Idempotency-Key und verwendet ihn nur für Retries desselben Tipps. Zwei Tipps erzeugen also zwei Buchungen. Die UI zeigt die letzte Buchung 10 s lang mit „Rückgängig“ (V1, als Gegenbuchung, nicht als Löschung).

## 5. Öffentliche Endpunkte

| Endpunkt | Auth | Liefert/tut |
|---|---|---|
| `GET /r/<slug>` + Server Action `registerCardAction` | anonym, rate-limitiert (10/h je IP-HMAC und Händler, 500/h je Händler) | legt Karte an, gibt Token einmalig an den Browser, Weiterleitung zu `/k#<token>` |
| `GET /k` + `POST /api/card {token}` | Token | Branding, Stand, Prämie, manueller Code. Keine IDs, keine Historie. Token nie in URL-Pfad oder Query. |
| `GET /api/logo/<slug>` | öffentlich | Logo mit `nosniff` und `sandbox`-CSP |
| Server Actions `lookupCardAction`, `addStampsAction`, `redeemAction` | Session; Berechtigung in der DB-Funktion | `find_card` (60/min je Nutzer), `add_stamps`, `redeem_reward` |
| Server Actions Owner (Branding, Logo, Programm, Team) | Session; Owner-Prüfung in der DB-Funktion | `update_branding`, `set_logo`, `update_program`, `add_employee`, `set_employee_status` |
| `/api/auth/*` | Better Auth | nur Anmelden/Abmelden/Session; `sign-up` deaktiviert, Login 10/min je IP |
| Wallet-Webservice (V1) | Apple-Auth-Token pro Pass | nach Apple-Spezifikation |

Kartentoken: 32 Byte aus `crypto.randomBytes`, base64url. Die DB speichert `sha256(token)`. Der Klartext steht nur im URL-**Fragment** beim Endkunden (`/k#…`, wird vom Browser nie an Server gesendet), im `localStorage` des Endgeräts und im QR-Code.

Manueller Code: 8 Zeichen aus einem Alphabet ohne verwechselbare Zeichen (ca. 40 Bit), nur von eingeloggten Mitarbeitenden und nur im eigenen Händler auflösbar, rate-limitiert.

## 6. ADRs

| Nr. | Entscheidung | Status |
|---|---|---|
| ADR-001 | Next.js App Router + Supabase (Postgres/Auth/Storage), TypeScript, Tailwind, shadcn/ui | Vorgeschlagen (entspricht CLAUDE.md) |
| ADR-002 | Stempel und Einlösung ausschließlich über Postgres-Funktionen mit Zeilensperre, Idempotency-Unique-Constraint und append-only-Ereignistabellen | Vorgeschlagen |
| ADR-003 | Opaque Kartentoken (256 Bit), nur Hash in der DB, getrennter Registrierungs-QR pro Händler | Vorgeschlagen |
| ADR-004 | Händler-Login per E-Mail Magic Link (Supabase Auth). Mitarbeitende werden vom Owner eingeladen. Keine Social Logins im MVP. | Vorgeschlagen |
| ADR-005 | Lokale Entwicklung: Supabase CLI + Colima (MIT) als Container-Runtime auf Intel-Mac, Repo unter `$HOME` statt auf dem externen Volume, oder Colima-Mount konfigurieren (siehe docs/environment.md) | Vorgeschlagen, **Gründer entscheidet** |
| ADR-006 | Programmänderungen erzeugen eine neue `rules_version`. Die laufende Runde einer Karte behält ihren Schwellen-/Prämien-Snapshot, die neue Regel gilt ab der nächsten Runde. Überschüssige Stempel werden übertragen. | Vorgeschlagen |
| ADR-007 | Hosting Produktion: offen. Kandidaten: Supabase Pro `eu-central-1` + Vercel (EU-Funktionsregion) oder EU-Hoster. AVV/Subprozessor-Prüfung vor Entscheidung. | Offen (Phase 5) |
| ADR-008 | Scanner: `@zxing/browser`, alternativ native `BarcodeDetector` mit Feature-Detection. Vor Festlegung auf iPhone Safari + Android Chrome testen. | Offen (Phase 3) |
| ADR-009 | Paketmanager: npm (vorhanden) statt pnpm, um Setup-Aufwand zu sparen | Umgesetzt |
| ADR-010 | **Ohne Docker:** lokal echte PostgreSQL-17-Binärdateien aus npm (`embedded-postgres`), Login über **Better Auth** (E-Mail + Passwort, Konten nur durch Admin/Owner) statt Supabase Auth, Logos in Postgres statt Storage. App spricht direkt Postgres mit zwei Rollen (`app_runtime`, `app_auth`). Der Server setzt den handelnden Nutzer je Transaktion (`app.user_id`); RLS + Prüfung in SECURITY-DEFINER-Funktionen. Ersetzt die Auth-/Storage-Teile von ADR-001, ADR-004 und ADR-005. Folge: Supabase bleibt als reiner Postgres-Hoster möglich, ist aber nicht mehr nötig. | **Entschieden vom Gründer am 03.12.2026** |
| ADR-011 | Kartentoken im URL-Fragment (`/k#token`), Abruf per POST. Verhindert Token in Server-Logs und Referer. | Umgesetzt |
| ADR-012 | Stempellimits je Programm: max. 1–5 pro Vorgang, optional max. pro Karte und Kalendertag (Europe/Berlin). | Umgesetzt |
| ADR-013 | **Client-IP und Login-Schutz:** Die App vertraut genau einem IP-Header (`CLIENT_IP_HEADER`, Standard `x-real-ip`) und nur mit `TRUST_PROXY=1`; Better Auth bekommt dieselbe Regel. Zusätzlich Drosselung je Konto (10 Fehlversuche/15 min) als Wrapper um `/api/auth/sign-in/email`, Zähler als HMAC in `app.rate_limits` (Migration 0003). Grund: IP-Header sind fälschbar, verteilte Angriffe umgehen IP-Limits. | Umgesetzt 04.12.2026 |

## 7. Umgebungen
- **dev:** `npm run dev` startet Postgres aus `.data/pg` (git-ignoriert) und Next.js. `.env.local` wird mit Zufallswerten erzeugt. Seed: zwei synthetische Händler.
- **test:** `npm test` startet je Lauf einen eigenen Wegwerf-Cluster; jede Testdatei bekommt eine eigene Datenbank aus einem migrierten Template. `npm run test:e2e` nutzt den Dev-Server.
- **prod:** offen (ADR-007, Phase 5, nur nach Zustimmung). Benötigt: Postgres 17 in der EU, Rollen `app_runtime`/`app_auth` mit Login-Passwort, HTTPS, `TRUST_PROXY=1` und IP-Header-Konfiguration hinter einem Proxy.

## 8. Open-Source-Wiederverwendung
Bewusst genutzt: Better Auth statt eigener Login-Logik (Passwort-Hashing, Sessions, Rate-Limit), ZXing (über `barcode-detector`) für das Scannen, `qrcode`, PostgreSQL-eigene Mechanismen (RLS, Constraints, Zeilensperren) statt App-Logik. RLS-/Tenant-Tests laufen mit Vitest gegen echtes PostgreSQL statt pgTAP. Eigenentwicklung nur: Migrationsrunner (~50 Zeilen) und DB-basiertes Rate-Limit. Später: passkit-generator für .pkpass. Fertige Loyalty-Open-Source-Systeme werden nicht übernommen: Das Kernmodell ist klein, und fremde Multi-Tenant-Sicherheitsannahmen zu prüfen kostet mehr Zeit als es spart.
