# PRODUCT.md – Anforderungen und Abnahmekriterien

Stand: 03.12.2026, Entwurf. Wird nach den Inhaber-Gesprächen (Phase 1) überarbeitet.

## 1. Positionierung (Hypothese)

Persönlich eingerichtete digitale Stempelkarte für lokale Geschäfte in Trier und Umgebung, ohne App und ohne Pflichtangaben für Endkunden, mit Daten in der EU.

Mögliche Unterschiede zu öffentlich beschriebenen Wettbewerbern (Belege in COMPETITORS.md; vor Vertrieb erneut prüfen):
- **Persönliche Einrichtung vor Ort** inklusive QR-Aufsteller. Alle vier untersuchten Anbieter setzen auf Self-Service.
- **Keine Pflichtdaten für Endkunden.** Clever Stempel verlangt laut Datenschutzerklärung Name und E-Mail, DigitaleStempelkarte eine E-Mail, Treubar Vorname, Nachname und Geburtsdatum.
- **EU-Hosting als Ziel.** Clever Stempel nennt Hosting bei Namecheap in den USA.
- **Lokaler Ansprechpartner.** Clever Stempel ist ebenfalls aus Trier, deshalb ist das allein kein Unterschied.
- **Wechselangebot für Treubar-Kunden**: Treubar wird laut eigener Website zum 31.12.2026 eingestellt.

## 2. Rollen

| Rolle | Darf | Darf nicht |
|---|---|---|
| Platform admin | Händler anlegen/sperren, Status, Support | Ohne protokollierten Grund auf Kartendaten zugreifen |
| Owner | Profil, Branding, Programm, Mitarbeitende, Statistik des eigenen Händlers | Daten anderer Händler sehen |
| Employee | Karten des eigenen Händlers scannen, stempeln, einlösen | Programm ändern, Statistik exportieren, Mitarbeitende verwalten |
| Endkunde (anonym) | Karte anlegen, eigene Karte per Token ansehen | Stempel selbst buchen, andere Karten sehen |

## 3. MVP 0.1 – User Stories mit Abnahmekriterien

**M-1 Login.** Owner und Employee melden sich mit E-Mail und Passwort an (ADR-010). Konten legt nur der Admin (Owner) bzw. der Owner (Mitarbeitende) an, keine Selbstregistrierung. Jeder Nutzer kann sein Passwort unter „Konto“ ändern (min. 12 Zeichen, andere Geräte werden abgemeldet). Magic Link/Reset per Mail: P1.
- AK: Ohne Session kein Zugriff auf `/dashboard` und `/scan`. Gesperrte Mitgliedschaft → keine Aktion möglich.

**M-2 Händler und Rollen.** Der Admin legt einen Händler an und lädt einen Owner ein. Der Owner lädt Mitarbeitende ein.
- AK: Eine Person kann Mitglied mehrerer Händler sein. Jede Aktion läuft im Kontext genau eines Händlers.

**M-3 Branding.** Name, Logo (PNG/JPEG/WebP, max. 256 KB, Magic-Byte-Prüfung serverseitig), Primär- und Hintergrundfarbe.
- AK: Die Karte zeigt das Branding. Bei zu geringem Kontrast warnt das System (WCAG AA 4,5:1).

**M-4 Bonusprogramm.** Schwelle (2–50 Stempel), Prämientext, Stempellimit pro Vorgang (1–5) und optional pro Karte und Tag (P0 laut COMPETITORS.md).
- AK: Eine Änderung erzeugt eine neue `rules_version`. Laufende Runden behalten ihre Schwelle (siehe ARCHITECTURE.md, ADR-006).

**M-5 Registrierung.** Der Endkunde scannt den öffentlichen Registrierungs-QR und bekommt sofort eine Karte. Name, E-Mail und Telefon werden nicht abgefragt.
- AK: Der Kartentoken hat mindestens 128 Bit Zufall. Die Registrierung ist rate-limitiert. Der Registrierungs-QR kann keine Stempel auslösen.

**M-6 Browser-Karte.** Die Karte zeigt Branding, Fortschritt (x/n), Prämie und einen QR-Code mit dem Kartentoken. Sie funktioniert ohne Login, das Lesezeichen bzw. „Zum Home-Bildschirm“ wird empfohlen.
- AK: Lädt auf Mobile Safari und Chrome Android. Der Stand ist nach einer Stempelbuchung innerhalb von 5 s sichtbar (Polling oder Aktualisieren). Verlust des Links bedeutet Verlust der Karte; das wird beim Anlegen angezeigt.

**M-7 Scanner.** Der Employee scannt den QR der Karte mit der Kamera. Fallback: manuelle Eingabe eines kurzen Codes.
- AK: Funktioniert unter HTTPS/localhost. Klare Zustände für fehlende Kamera-Berechtigung, ungültigen Code und fremden Händler (ohne zu verraten, ob die Karte existiert).

**M-8 Stempel buchen.** Ein Tipp bucht +1 (optional +n bis maximal 5 pro Vorgang).
- AK: Gleicher Idempotency-Key → genau ein Ereignis. Vom Client gesendete Stempelstände werden ignoriert.

**M-9 Prämie einlösen.** Ab Zielstand erscheint „Einlösen“. Nach der Einlösung beginnt die nächste Runde, der Überschuss wird übertragen (siehe ADR-006).
- AK: Zwei parallele Einlösungen derselben Runde → genau eine Prämie.

**M-10 Statistik (minimal).** Karten gesamt, neue Karten 7 Tage, aktive Karten 30 Tage, Stempel und Einlösungen der letzten 7 und 30 Tage.

**M-12 Mitarbeitende (P0-Teil).** Owner legt Mitarbeiterkonten an (Initialpasswort wird einmal angezeigt), sperrt, entsperrt, entfernt. Sperre wirkt bei der nächsten Aktion. E-Mail-Einladungen: P1.

**M-13 QR-Aufsteller (P0).** Druckseite A6 mit Name, Logo, Prämie, Registrierungs-QR und URL.

**M-14 Audit-Log (P0).** Konfigurationsänderungen (Branding, Logo, Programm, Mitarbeiterstatus) in `audit_logs`; Buchungen in den unveränderlichen Tabellen `stamp_transactions`/`redemptions`.

**M-11 Mandantentrennung.** Siehe SECURITY.md, Gate G1.

## 4. Nicht im MVP
Wallet (V1), Push-Nachrichten, Geburtstage, Empfehlungen, mehrere Filialen, Kassen-Anbindung, native Apps, NFC, Zahlungen. Die Kartenwiederherstellung ohne Identität wird nicht garantiert; die Karte wird zusätzlich im Browser-Speicher des Geräts gemerkt. Optional V1: freiwillige E-Mail zur Wiederherstellung.

## 5. V1 (vor regulärem Marktstart)
Apple Wallet, Google Wallet, Mitarbeiter-Einladungen per E-Mail, Passwort-Reset, Admin-Oberfläche, erweiterte Statistik, manuelle Rechnungen, Datenschutzdokumente, Backups, Monitoring, Onboarding-Checkliste.

## 6. Nicht-funktionale Anforderungen
- Mobile-first, 320 px Breite, Bedienung mit einer Hand am POS.
- Ziel: Stempelvorgang ≤ 5 s vom Scan bis zur Bestätigung.
- Barrierearmut: WCAG 2.2 AA als Ziel, ausreichende Schriftgrößen, keine reine Farbcodierung.
- Lade- und Fehlerzustände in jeder Ansicht.
- Deutsch als einzige UI-Sprache im MVP.

## 7. End-to-End-Abnahmeszenario (Playwright)
Händler anlegen → Programm (3 Stempel) → Registrierungslink → Karte → Scan (manueller Code) → 3 × Stempel → Prämie einlösen → neue Runde mit 0 → zweiter Händler sieht nichts davon.
