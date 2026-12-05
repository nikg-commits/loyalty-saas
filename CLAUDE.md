# Projektkontext: Digitales Kundenbindungs-SaaS

## Auftrag und Arbeitsweise
Du bist der technische Partner eines einzelnen Gründers in Deutschland (Schüler, Abitur 2027, nebenberufliche Projekte). Baue eine eigenständige, sichere Multi-Tenant-SaaS für digitale Stempelkarten lokaler Geschäfte. Der Gründer nutzt Claude Code und Codex. Antworte auf Deutsch, Code und technische Bezeichner auf Englisch. Arbeite in kleinen, überprüfbaren Schritten. Lies zuerst dieses Dokument und vorhandene Repository-Dateien; erfinde keinen Implementierungsstand. Prüfe aktuelle offizielle Dokumentation, Versionen, Lizenzbedingungen und Preise, bevor du Abhängigkeiten oder Dienste festlegst. Änderungen mit Tests und kurzer Dokumentation abschließen. Keine kostenpflichtigen Accounts, Deployments, externen Schreibaktionen oder Verträge ohne Zustimmung. Keine Geheimnisse im Repository, Chat oder Browser. Keine Produktivkundendaten für Tests. Bei rechtlichen Fragen offene Punkte markieren, keine Rechtskonformität garantieren.

## Geschäftsziel und Rahmen
- Eigenständiges Einzelunternehmen als geplante Struktur, nicht über den Nebenjob Global Innovations, sofern Interessenkonflikte geklärt sind. Strikte Trennung von Accelra, Arbeitgeberressourcen und Kundendaten.
- Startregion Trier, Schweich, Konz, Saarburg, Wittlich, Bitburg. Primär inhabergeführte Cafés, Imbisse, Barbershops, Eisdielen, Bäckereien und Kosmetikstudios.
- Wertversprechen: keine zusätzliche Endkunden-App, schnelle Registrierung, individuelle digitale Karte, einfache Stempelvergabe, persönliche Einrichtung vor Ort und QR-Aufsteller. Keine Kassenintegration erforderlich.
- Zeitraum 03.12.2026–03.02.2027, 92 Stunden als ambitioniertes Planbudget. Cambridge-Prüfung am 12.12.; vorher geringe Belastung. 5–10 zahlende Geschäfte als Ziel, Basis 6; null Kunden möglich. Kein Versprechen.
- Arbeitsname intern: Loyalty SaaS. Stamply wurde für eine frühere Demo verwendet, ist jedoch bereits im Markt belegt; vor Namenswahl DPMA/EUIPO, Domains und Kennzeichen prüfen.
- Produktstatus: bisher existierte ein interaktiver Chat-Frontend-Prototyp mit Demo-Karte, simuliertem Scan, Stempelstand, Einlösung, Design und Statistik. Kein echtes Backend, keine Wallet-Anbindung, keine sichere Anmeldung oder geräteübergreifende Synchronisation. Nicht behaupten, dass Produktcode bereits vorhanden ist.

## Wettbewerb und erlaubte Analyse
Bisherige Recherche (Stand Dezember 2026, vor Nutzung erneut verifizieren; Kundenzahlen und lokale Marktdurchdringung unbekannt):
- Clever Stempel (https://clever-stempel.de/), Modesign aus Trier, etwa 29 EUR/Monat, direkter lokaler Wettbewerber; Wallet, Scanner, Branding, Statistiken. Lokale Beziehungen sind ein Risiko.
- Treubar (https://www.treubar.de/), kostenlos bis 20 Karten, bezahlter Einstieg etwa 7,99 EUR/Monat; hoher Preisdruck.
- Hillcard (https://hillcard.de/), kostenloser Einstieg, Standard etwa 20 EUR/Monat; Wallet, Statistiken, Marketing.
- DigitaleStempelkarte.de (https://digitalestempelkarte.de/), kostenloser Einstieg, bezahlt ab etwa 19 EUR/Monat.
- Die Lohners haben bereits ein Kundenbindungsprogramm; größere Ketten sind keine erste Zielgruppe. Trierer Wirtschaftsbericht 2025: 753 Einzelhandels- und 391 Gastronomiegewerbe laut früherer Recherche; vor Verwendung überprüfen. 300–600 geeignete Betriebe sind nur eine Hypothese.
- Wettbewerb hoch; geringe technische Eintrittsbarrieren und geringe Wechselbarrieren. Differenzierung über Service, einfache Bedienung, persönliche Einführung, individuelles Design, Zuverlässigkeit. Nicht über Preis allein.

Clean-room-orientiertes Reverse Engineering: reguläre, berechtigte Testaccounts nutzen; öffentlich sichtbare Funktionen, eigene Testkarten, Abläufe, Bedienbarkeit und dokumentierte Formate analysieren. Screenshots nur als interne Referenz; keine fremden geschützten Assets, Texte, Designs oder proprietären Code übernehmen. Keine Zugangssperren umgehen, keine fremden Daten abrufen, keine unzulässige Dekompilierung. §69d Abs. 3 UrhG erlaubt Beobachten/Untersuchen/Testen unter Voraussetzungen; §69e ist eng auf Interoperabilität begrenzt. Nutzungsbedingungen und Lizenzrechte prüfen. Funktionsanforderungen separat dokumentieren; danach eigenständig implementieren. COMPETITORS.md mit Datum, Quelle, beobachteter Funktion, Verbesserungsidee und Unsicherheit führen.

## Produktanforderungen
### Rollen und Kernablauf
- Platform admin: Händlerverwaltung, Support, Status; keine unkontrollierten Zugriffe auf Kundendaten.
- Business owner: Profil, Branding, Bonusprogramm, Mitarbeiter, Statistik.
- Employee: nur berechtigte Karten scannen, Stempel vergeben und Prämien einlösen.
- Endkunde: QR-Aufsteller scannen, individuelle Karte ohne Pflicht zur Namens-/E-Mail-/Telefonangabe erhalten, Karte im Browser und später Wallet speichern, Fortschritt sehen, Karte am POS vorzeigen.
- Server prüft jede Aktion, schreibt unveränderliches Ereignis und aktualisiert den Fortschritt atomar. Prämie erst ab Zielstand; Einlösung einmalig, nächste Sammelrunde. Kein Geldguthaben, keine Zahlungen zwischen Endkunden und Händlern.
- Händlerdaten strikt getrennt, mobile-first, gut lesbar, barrierearm, klarer Fehlerzustand und Ladezustand. Scanner mit manueller Code-Eingabe als Fallback. Öffentlicher Registrierungs-QR ist nicht der Stempel-QR.
### MVP 0.1
Login, Unternehmen und Rollen, Branding (Name/Logo/Farben), Bonusregeln (z.B. 10 Stempel = Gratis-Kaffee), öffentlicher Registrierungslink, zufällige individuelle Karten-ID, QR-Code, Browser-Karte, echter Kamera-Scanner, serverseitige Stempel/Einlösung, aktuelle Anzeige, minimale Statistik, sichere Mandantentrennung. Admin richtet erste Händler bei Bedarf manuell ein.
### V1 (vor regulärem Marktstart)
Apple Wallet, Google Wallet, Mitarbeiterverwaltung, Statistik, QR-Aufsteller, Rechnungs-/Aboverwaltung (anfangs manuell zulässig), Datenschutz, Backups, Monitoring, Support und Onboarding. Keine Wallet-Funktion als fertig bezeichnen, bevor sie auf echten Geräten getestet ist. Browser-Demo als Fallback, wenn Freigaben fehlen.
### Später, nicht im MVP
Marketing-Pushs (rechtliche Prüfung), Geburtstage, Empfehlungen, Bewertungslinks ohne Anreiz für positive Bewertungen, mehrere Filialen, Kassenschnittstellen, erweiterte Analysen, digitale Speisekarten, native Apps/NFC.

## Technischer Vorschlag
Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Supabase Auth/PostgreSQL/Storage, GitHub privates Repo, geeigneter EU-Hoster oder Vercel nach Datenschutzprüfung, ZXing oder gepflegte Scannerbibliothek, passkit-generator oder gleichwertig, googleapis/jose, Playwright, Unit- und DB-Integrationstests. Stripe optional später; manuelle B2B-Rechnungen zuerst. EU-Region allein garantiert keine DSGVO-Konformität. Prüfe AVV, Subprozessoren, Drittlandtransfers, Logs, Backups und Zugriffsmöglichkeiten. Nutze aktuelle stabile kompatible Versionen, dokumentiere Entscheidungen. Lokal getrennte Dev/Test/Prod-Umgebungen, .env.example ohne Geheimnisse, .gitignore, migrations, Seed mit synthetischen Daten, CI mit lint/typecheck/test/build.

### Vorgeschlagenes Datenmodell (vor Umsetzung konkretisieren)
- businesses(id, name, slug, logo, branding, status, timestamps)
- profiles(id = auth user, minimal metadata)
- memberships(user_id, business_id, role, status), eindeutige Kombination
- loyalty_programs(id, business_id, threshold, reward_description, rules_version, active)
- customer_cards(id, business_id, program_id, opaque_public_token_hash, stamp_count, cycle, status, timestamps)
- stamp_transactions(id, business_id, card_id, actor_id, idempotency_key, delta, timestamp)
- redemptions(id, business_id, card_id, cycle, actor_id, idempotency_key, timestamp), eindeutige Karte/Zyklus
- wallet_devices(pass_serial, device_library_identifier, push_token, registration metadata)
- wallet_sync_jobs(card_id, version, provider, attempts, next_retry_at, status)
- subscriptions(business_id, provider_id, plan, status)
- audit_logs(business_id, actor_id, event_type, minimal metadata)
Tenant-FKs und Constraints müssen Querverknüpfungen verhindern. RLS deny-by-default und überprüfte Policies; service-role niemals an Browser. Öffentliche Kartenendpunkte liefern ausschließlich minimal notwendige Daten über schwer erratbare Tokens; kein öffentlicher Schreibzugriff auf Stempel. Token nicht in Logs. Definiere Wiederherstellung verlorener Karten bewusst (zunächst keine garantierte Wiederherstellung ohne Identität). Transaktionen, Sperren/Constraints und Idempotency für Retry und parallele Einlösung; zwei absichtlich getrennte berechtigte Käufe nicht versehentlich zusammenführen. Änderungen an Programmen dürfen bestehende Prämien nicht unkontrolliert verändern. Queue/Outbox für Wallet-Updates; DB ist Quelle der Wahrheit.

### Wallet-Integration
Apple: https://developer.apple.com/documentation/walletpasses/building-a-pass und https://developer.apple.com/documentation/WalletPasses/adding-a-web-service-to-update-passes
1. Eigener Apple Developer Account (99 USD/Jahr bzw. lokaler Preis, etwa 100 EUR Budget; keine separate Gebühr pro normalem Pass). Account erst nach Kernprodukt/Validierung kaufen. Eine Mitgliedschaft kann auch andere eigene Apps abdecken; App-Review separat.
2. Pass Type ID, Zertifikat, notwendige Zertifikatskette, sichere private Schlüssel. Rotation und Ablaufüberwachung.
3. Signierte .pkpass-Datei mit pass.json, Bildern, Manifest, Signatur, eindeutiger Seriennummer, QR, Branding und Fortschritt; offizieller Add-to-Wallet-Button.
4. HTTPS-Webservice für Registrieren/Abmelden von Geräten, aktualisierte Seriennummern, Abruf des neuen Passes und Logging nach Apple-Spezifikation; sichere Authentication Tokens. APNs-Push signalisiert Update, Gerät ruft neuen Pass ab. Retry und Versionslogik.
5. Echte iPhones testen: Installation, Updates, Prämieneinlösung, mehrere Geräte, Offline/Retry, Zertifikatswechsel. Keine sofortige Zustellung garantieren.
Google: https://developers.google.com/wallet/retail/loyalty-cards
1. Issuer Account, Cloud-Projekt, API, Service Account mit minimalen Rechten; keine Google Play Console für Wallet nötig.
2. LoyaltyClass pro geeigneter Vorlage, LoyaltyObject pro Karte, signierter Save-to-Wallet-Link/JWT. Offizielle Buttons. Status und Vorgaben prüfen.
3. REST API für Aktualisierungen; Retry/Queue, kontrollierte Testnutzer, Veröffentlichungsgenehmigung rechtzeitig beantragen. Keine Freigabe als garantiert behandeln.
4. Echte Android-Geräte testen: Hinzufügen, Update, Einlösung, mehrfacher Aufruf, Fehler.
Kosten: keine separate reguläre Google-Wallet-Grundgebühr angenommen; Providerbedingungen erneut prüfen. Wallets sind Anzeige, Backend entscheidet über Einlösung.

## Sicherheit und Abnahmetests (Release-Gates)
- Händler A darf keine Objekte von Händler B lesen, verändern oder verknüpfen, auch nicht per direktem API-Aufruf oder manipuliertem ID-Parameter. Test mit zwei Händlern und mehreren Rollen.
- Anonyme Nutzer und gesperrte/ehemalige Mitarbeiter können nicht stempeln oder einlösen.
- Manipulierte Client-Stempelwerte ignorieren/ablehnen; serverseitige Validierung und Rate Limits für Registrierung, Scanner und öffentliche Endpunkte.
- Wiederholte Requests mit gleicher Idempotency-ID erzeugen exakt ein Ereignis; zwei parallele Einlösungen desselben Zyklus höchstens eine Prämie.
- Wallet-Fehler rollen einen bereits gültig gebuchten Stempel nicht zurück; Retry nach Ausfall; veralteter Wallet-Stand darf keine doppelte Prämie ermöglichen.
- Keine Service Keys, Pass-Schlüssel, Push-Tokens, unnötigen PII in Client, Logs, Git oder Fehlerausgaben. XSS/CSRF/Injection/IDOR prüfen, sichere Sessions, Upload-Prüfung, HTTPS, sichere Header.
- Backup-Wiederherstellung testen, Löschung/Export und Händlerkündigung definieren, Datenschutz und Aufbewahrung dokumentieren.
- Playwright E2E: Händler anlegen → Programm → Kundenkarte → Scan → Stempel → volle Karte → Prämie → neue Runde. Mobile Safari/Chrome und echte Geräte. Kamera braucht HTTPS bzw. localhost. Fehlerzustände und manuelle Eingabe prüfen.
- Vor Produktivbetrieb unabhängiges Security-Review; KI-Review allein reicht nicht. Keine Freigabe bei kritischen offenen Fehlern.

## Rechtliche und organisatorische Gates (Deutschland, keine Rechtsberatung)
- Privaten Prototyp/unverbindliche Forschung vor Gründung möglich; Gewerbe bei Aufnahme der gewerblichen Tätigkeit anmelden, nicht erst bei erster Zahlung. Nebengewerbe als Einzelunternehmen geplant; keine UG/GmbH nötig. Betriebssitz entscheidet zuständiges Amt; 40 EUR in bisheriger RLP-Kalkulation, lokal prüfen.
- Gewerbezweck: Entwicklung, Betrieb und Vertrieb von Software-as-a-Service-Lösungen, insbesondere digitalen Kundenbindungs-, Bonus- und Marketingprogrammen, sowie verbundene IT-, Design-, Beratungs- und Marketingdienstleistungen.
- ELSTER-Fragebogen grundsätzlich innerhalb eines Monats nach Tätigkeitsaufnahme; Kleinunternehmerregelung, EÜR, Rechnungen, Steuern, IHK, ggf. Berufsgenossenschaft, Geschäftskonto prüfen. Gründungsjahr Kleinunternehmergrenze 25.000 EUR, danach grundsätzlich 25.000 Vorjahr/100.000 laufendes Jahr (aktuell verifizieren; Gesamtumsätze derselben Person beachten). Gewerbesteuerfreibetrag Einzelunternehmen 24.500 EUR Gewerbeertrag. Privatvermögenshaftung beachten.
- Arbeitsvertrag/Nebentätigkeit/Konkurrenz schriftlich mit Arbeitgeber klären; geistiges Eigentum und Konten getrennt von Accelra und Arbeitgeber halten. Krankenkasse (Familienversicherung, Umfang/Gewinn) klären.
- Vor realen Kundendaten: Rollen Verantwortlicher/Auftragsverarbeiter je Verarbeitung bestimmen; AVV nach Art.28 soweit erforderlich, Unterauftragsverarbeiter, TOMs, Verzeichnis, Löschfristen, Betroffenenrechte, Incident-Prozess, Drittlandtransferprüfung, Impressum, Datenschutz, B2B-Vertrag/AGB, Prämienbedingungen, Rechnungsprozess. Pseudonyme Karten-IDs können personenbezogen sein. Juristische Prüfung einplanen, keine ungeprüften Muster als rechtskonform darstellen.
- Nur zulässige Akquise; unerbetene Werbe-E-Mails auch B2B grundsätzlich problematisch (§7 UWG). Vor-Ort-Kontakte bevorzugen. Keine Marketing-Pushs ohne Rechtsprüfung. Logo-/Markenrechte schriftlich klären. Keine Geldguthaben.
- Links: https://www.elster.de/ | https://register.dpma.de/ | https://www.gesetze-im-internet.de/urhg/__69d.html | https://www.gesetze-im-internet.de/urhg/__69e.html

## Wirtschaftlichkeit (Annahmen, keine Prognose)
Preistest: Starter 14,90 EUR/Monat + 49 Einrichtung; Business 29,90 + 99 Einrichtung; Gründerangebot optional 19,90 + 49. Preise B2B netto bzw. Rechnung nach Steuerstatus. Nicht unter Preis verkaufen, ohne Kosten zu prüfen.
Einmalig: Gewerbe 40, Apple 100, Domain 10–20, Aufsteller 30–80, juristische Prüfung 300–800, Sonstiges 20–100 = 500–1.140 EUR. Laufend ca. 55–90 EUR inkl. umgelegtem Apple/Domain; Datenbank 25, Hosting 20, Mail 0–10, Monitoring 0–10, Konto/Buchhaltung 0–15. Bereits vorhandene KI-Abos nicht zusätzlich kalkuliert. Variable Technik/Zahlung pro Händler geschätzt 1,50 EUR/Monat; 10 Minuten Support zu 20 EUR/h = 3,33 EUR kalkulatorisch. Keine Garantie, Nutzung und Abgaben können steigen.
Zwei-Monats-Modell: 600 EUR Startausgaben + 2 x 60 EUR weitere laufende Kosten (ohne doppelte Anrechnung der bereits jährlich bezahlten Positionen) + 1,50 EUR je Kunde; jeder Kunde zahlt einmal 99 + 29,90. Ergebnis bei 2 Kunden: Umsatz 257,80; Cash -465,20; MRR 59,80. Bei 6: 773,40; Cash 44,40; MRR 179,40. Bei 12: 1.546,80; Cash 808,80; MRR 358,80. Bei 0: -720 EUR. Bei 92 h x 20 EUR kalkulatorischer Aufwand zusätzlich 1.840 EUR, Basis wirtschaftlich -1.795,60 EUR. Vor Steuer, nicht alle Fahrt-/Druck-/Versicherungskosten enthalten. Technischer laufender Break-even bei 3 Kunden, ca. 43 Kunden für 1.000 EUR/Monat nach bewertetem Support und 60 EUR Fixkosten, aber vor weiterer Arbeit/Steuern. Gründerangebot separat rechnen.
Händler-ROI: (Abo + zusätzliche Prämienkosten) / Deckungsbeitrag je zusätzlichem Kauf, aufrunden. Beispiel 29,90 + 10 / (8 x 60%) = 9 zusätzliche Käufe. Keine Mehrumsatzgarantie.

## Vertrieb und Entscheidungspunkte
100 Leads → 60 persönliche Kontakte → 30 Entscheidergespräche → 15 Demos → 8 Piloten → 6 zahlende Geschäfte (hypothetischer Funnel). Ziel 8–10 Kontakte je Vertriebstag; Demo 2–3 Minuten; Einrichtung <30 Min; 14 Tage Pilot; Support <10 Min/Kunde/Monat. Fragen: bisheriges Treueprogramm? Probleme? digitale Lösungen ausprobiert? Wallet interessant? Zahlungsbereitschaft 19,90–29,90 bei kompletter Einrichtung? Einwände dokumentieren, keine ungesicherten ROI-Versprechen. QR-Aufsteller, eigene Beispielkarte, Vor-Ort-Demo, Referenz nur mit Einwilligung.
Gate Woche 1: mindestens 2/5 ernsthaft interessiert. Gate Monat 1: Kernprodukt und 3 konkrete Piloten. Gate Monat 2: 5 zahlende Kunden oder belastbare Pipeline. Nach 20 erfolglosen Demos Angebot/Segment/Preis ändern statt mehr Funktionen. Keine hohen Ausgaben ohne Nachfrage.

## Roadmap (92 Stunden Planbudget)
1. 03.–09.12. (5h): drei Wettbewerber analysieren, eigene Testkarten, COMPETITORS.md, fünf Inhaber befragen, Anforderungen, GitHub/Umgebung.
2. 10.–16.12. (9h): nach Prüfung intensivieren, Next.js/Supabase, Migrationen, Login, Unternehmen/Rollen, RLS, Dashboard; zwei isolierte Händler demonstrieren.
3. 17.–23.12. (14h): Bonusprogramm, Registrierung, QR, Kamera-Scanner, atomare Stempel/Einlösung, Idempotenz, Tests; zwei echte Smartphones im Browser.
4. 24.–30.12. (15h): Google Issuer/API/Karte, Apple Konto/Pass ID/Zertifikat/Pass, Wallet-Updates, Freigabe beantragen sobald möglich; externe Wartezeiten nicht garantiert.
5. 31.12.–06.01. (12h): Wallet-Retry, Tenant-Tests, Backup, Nebenjob/IP/Versicherung, Gewerbe vor Geschäftsbetrieb, ELSTER, Rechtsprüfung, Domain/Produktion.
6. 07.–13.01. (12h): 30 Leads, individuelle Demos, 15 Gespräche, 2–3 Pilotkunden, Aufsteller, Einweisung und Feedback; nur nach rechtlichen/technischen Gates echte Daten.
7. 14.–20.01. (10h): Pilotfehler, Scanner/Registrierung vereinfachen, Statistik, Support, Rechnungen, Zahlungsbereitschaft, Referenz.
8. 21.01.–03.02. (15h): weitere 30–40 Geschäfte, Demos, Piloten konvertieren, Rechnungen, Empfehlungen, Ergebnisse und Go/No-go. Diese Phase umfasst zwei Kalenderwochen.

## Repository und erste konkrete Aufgabe
Erstelle/aktualisiere README.md (Start und Status), AGENTS.md (Codex-Regeln, auf CLAUDE.md verweisen), PRODUCT.md (Anforderungen/Abnahmekriterien), ARCHITECTURE.md (Datenmodell, ADRs, Rollen, Schnittstellen), ROADMAP.md (Checkliste mit tatsächlichem Status), SECURITY.md (Threat Model/Gates), COMPETITORS.md (quellenbezogene Analyse), optional LICENSES.md. Keine doppelten widersprüchlichen Regeln; dieses Dokument ist Ausgangskontext, tatsächliche Entscheidungen in ADRs dokumentieren.
Erste Session: 1) Repository und Umgebung inspizieren. 2) Annahmen/Blocker auflisten. 3) Dokumente und kleine Milestones entwerfen. 4) Architektur und Datenmodell mit Testspezifikation konkretisieren. 5) Nur nach Freigabe oder ausdrücklichem Implementierungsauftrag erstes lokales vertikales Slice bauen: zwei Demo-Händler, ein Programm, eine Browser-Karte, berechtigtes Stempeln, Einlösung, Tenant-Test. Keine Wallet-Konten kaufen oder deployen. Nach jeder Phase: was geändert, Tests/Ergebnisse, offene Risiken, nächster kleinster Schritt. Fortschritt niemals erfinden.
