# Wettbewerbsanalyse und Clean-Room-Implementierungsbrief
Stand: 3. Dezember 2026. Ergänzung zu CLAUDE.md; bei Widersprüchen Anforderungen explizit klären. Arbeitsname des Produkts nicht als geprüfte Marke behandeln.

## Evidenz und Grenzen
Öffentliche Anbieterinformationen wurden recherchiert. Keine Konten erstellt, keine geschützten Dashboards getestet, keine eigenen Browser-Screenshots aufgenommen, keine internen Frameworks oder APIs verifiziert. Marketingangaben sind keine unabhängigen Funktionstests. Preise vor Kauf erneut prüfen.

## Wettbewerber
| Anbieter | Preis/Monat laut Anbieter | Stärken | Offene Punkte |
|---|---|---|---|
| Treubar | Free 20 Pässe; Start 7,99 EUR; Pro 39 EUR; Max 69 EUR | Beide Wallets, Teamzugänge, optional NFC, Offline-Queue laut FAQ | widersprüchliche Netto-/Bruttoangaben; verpflichtend Name und Geburtstag; Mitarbeiter-App |
| Hillcard | Free; Standard 20 EUR netto; Plus 40 EUR netto | Browser/PWA, manuelle Kartennummer, datensparsame Registrierung, beide Wallets bezahlt | Scanner-Tarifdetails in Quellen teilweise uneinheitlich |
| DigitaleStempelkarte.de | Free 50 Karten; Medium 19 EUR netto; Pro 39 EUR netto | Browser, Apple Wallet, Scanner/PIN, Stempellimits, E-Mail-Login | Google Wallet nicht bestätigt |
| Clever Stempel (Modesign Trier) | Pro 29 EUR/500 Kunden; Enterprise 79 EUR/5000 Kunden | Beide Wallets, Marketing, lokale Agentur | widersprüchliche Monatsangaben, tatsächliche Traktion unbekannt, Beispielbewertungen ausdrücklich keine echten Kundenstimmen |

## Quellen (öffentliche Seiten)
- https://www.treubar.de/faq
- https://www.treubar.de/blog/digitale-stempelkarte-kosten
- https://www.treubar.de/funktionen/wallet-karte
- https://www.treubar.de/vergleich/digitale-stempelkarte-anbieter
- https://hillcard.de/preise
- https://hillcard.de/funktionen
- https://hillcard.de/faq
- https://digitalestempelkarte.de/
- https://digitalestempelkarte.de/preise
- https://clever-stempel.de/

## Priorisierte Anforderungen
P0: sichere mandantenfähige Web-App; Händlerlogin und Mitarbeiterrollen; Programm mit Logo, Farben, Stempelziel und Prämie; öffentlicher Registrierungs-QR; zufällige nicht erratbare Kartenkennung; keine verpflichtenden Namen oder Geburtstage; Browser-Karte; authentifizierter Browser-Kamerascanner mit manueller Eingabe; serverseitige atomare Stempelvergabe und Einlösung; Idempotenz; Audit-Log; konfigurierbares Stempellimit; Rückmeldung bei Fehlern; Kartenfortschritt; grundlegende Statistik; druckbarer QR-Aufsteller.
P1: Apple Wallet und Google Wallet mit offiziellen APIs, sichere Wiederherstellungsoption, Wallet-Synchronisationsqueue mit Retries, Export, Mitarbeiter-Einladungen und Widerruf, Backups, Supportprozess, Rechnungsstellung. Wallet-Freigaben als externe Abhängigkeit markieren.
P2: Marketing mit rechtlicher Prüfung, NFC, Offline-Stempeln, Filialen, Speisekarte, Kassenintegration. Nicht vor Kundenvalidierung implementieren.

## Akzeptanztests
- Händler A kann keine Daten oder Karten von B lesen oder ändern.
- Unauthentifizierte Stempelversuche werden abgewiesen; öffentliche Registrierungslinks erteilen keine Stempelrechte.
- Wiederholte identische Transaktion und parallele Einlösung erzeugen keine Doppelbuchung.
- Mitarbeiterwiderruf wirkt sofort; manuelle Eingabe unterliegt denselben Berechtigungen wie Scanner.
- Wallet-Ausfall verändert nicht die autoritative Datenbank; Wiederholung der Synchronisation möglich.
- QR-Scanner auf echten iOS-/Android-Geräten über HTTPS testen; bei Kameraverweigerung manuelle Alternative.
- Datenschutz, Löschung, Wiederherstellung und Mandantentrennung vor Pilotbetrieb prüfen.

## Clean-room-Regeln
Nur öffentlich zugängliche Informationen und rechtmäßig zugängliche eigene Testabläufe verwenden. Keine Zugangssperren umgehen, keine fremden Kundendaten, proprietären Quellcodes, Marken, Texte oder Assets übernehmen. Eigenständiges Design und Implementierung; Open-Source-Lizenzen dokumentieren. Keine unbekannten internen APIs als Abhängigkeit verwenden. Eigene Beobachtungen, Anbieteraussagen und Hypothesen getrennt dokumentieren. Keine Registrierung oder Zahlung ohne Nutzerfreigabe. Technische Vermutungen nicht als Fakten ausgeben.

## Vertrieb und Wirtschaftlichkeit
Treubar setzt erheblichen Preisdruck; Clever Stempel ist ein direkter lokaler Wettbewerber. Lokale Marktanteile unbekannt. Persönliche Einrichtung allein ist kein garantierter USP. Teste 19,90 EUR/Monat plus 49 EUR Einrichtung versus 29,90 EUR plus 99 EUR Einrichtung bei unterschiedlichen Interessenten, ohne irreführende Versprechen. 15–20 Gespräche, drei ernsthafte Pilotinteressenten vor größerer Investition. Ziel: fünf bis zehn zahlende Kunden bis 3. Februar 2027, keine Prognosegarantie. Bei sechs Kunden zu 29,90 EUR: 179,40 EUR MRR. Bei 60 EUR Fixkosten und 1,50 EUR variablen Kosten pro Kunde: 110,40 EUR monatlicher technischer Überschuss vor Steuern und Arbeitszeit. Einrichtungsumsätze getrennt behandeln.

## Arbeitsauftrag für Claude Code
Lies CLAUDE.md und diese Datei. Prüfe Repository und bestehende Anforderungen; dokumentiere Widersprüche und offene Fragen. Erstelle eine Feature-Matrix mit Evidenzstatus und priorisiere P0. Entwirf unabhängige UX-Flows, Datenmodell, Sicherheitsmodell und Tests. Implementiere zuerst einen vertikalen Browser-Flow mit zwei Testmandanten und echten serverseitigen Transaktionen. Keine Live-Deployments, Zahlungen oder Registrierungen ohne Freigabe. Keine echten personenbezogenen Daten in Testdaten. Dokumentiere nach jedem Meilenstein Tests und Restrisiken. Nutze offizielle Wallet-Dokumentation statt Nachbau proprietärer Schnittstellen.
