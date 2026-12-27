# Checkliste für den Starttag – shayra.

Reihenfolge von oben nach unten. Abhaken, erst dann weiter.

## A. Vorher erledigt sein muss (bis zur Einreichung)

- [~] Anwalt: verschoben (Angebot 3500 CHF zu teuer, 22.12.). Später evtl. nur Art. 406a OR + Religionsdaten
- [~] Arabische Korrekturen: Start ohne, später per OTA einbauen
- [x] Religiöse Texte – vom Imam freigegeben (19.12.)
- [x] Apple: Vertrag für bezahlte Apps, Bank + Steuer aktiv (21.12.)
- [x] iPhone: Kauf-Test Gold im Sandbox-Modus erfolgreich (22.12.)
- [x] iPhone: Kauf-Test «Interesse mit Nachricht» und «Gold verschenken» (22.12.)
- [x] Sicherheits-Punkt 4 entschieden: Namensänderung bleibt erlaubt (20.12.)
- [ ] Vonage: Guthaben aufladen + automatische Aufladung an
- [x] Sightengine: Start mit Free (2'000/Monat, max. 500/Tag ≈ 60–80 neue Personen/Tag). Bei Werbung Usage täglich prüfen; bei ~1'500/Monat oder Tagen nahe 500 sofort Starter (29 $, 10'000) (22.12.)
- [ ] Vonage: Ticket für 10-€-Limit/Auto-Reload abgeschickt (22.12.), Antwort abwarten
- [x] Stream (Anrufe): auf «Production» umgestellt, Testanruf Jenna↔Karim ok (22.12.)
- [x] RevenueCat: note.3 NICHT löschen (3er-Paket, in Benutzung). 4 Einmalkäufe in ASC vollständig (alle Länder, DE/EN/AR) (22.12.)

## B. Aufräumen der Testdaten (mit OK von Cigdem)

Probelauf (ändert nichts):

```
node scripts/launch-cleanup.mjs
```

Stand Probelauf 20.12.:

| Was | Anzahl |
|---|---|
| Testkonten + eigenes Konto löschen (Cigdem, Jenna, Amina) | 3 (+6 Dateien) |
| Angefangene Anmeldungen ohne Code | 7 |
| Beispiel-Erfolgsgeschichten | 3 |
| Festtags-Testeinstellungen | 2 |
| Prüfkonto «Karim» bleibt, für echte Nutzer unsichtbar | 1 |
| Demo-Profile bleiben (nur für Prüfkonto sichtbar, entschieden 20.12.) | 50 |
| Test-Gold von «Karim» entfernen (Prüfer sollen Kauf sehen) | 1 |
| Testnummern mit festem Code | 54 → 1 |

Cigdem kann sich danach mit ihrer Nummer neu anmelden (sauberes Konto).

- [x] **Aufgeräumt am 27.12.** (OK von Cigdem): Jenna, Cigdem, Amina gelöscht; 7 Anmeldungen, 3 Geschichten, 2 Festtags-Tests gelöscht; Karim versteckt + ohne Gold; nur noch Karims Testnummer (gültig bis 31.01.2027). Danach geprüft: 0 sichtbare Profile, 51 versteckte (50 Demo + Karim).

Wichtig: Die Testnummer des Prüfkontos gilt höchstens 90 Tage.
Alle ~80 Tage verlängern: `npm run testphones -- until <Datum>`.
**Vor dem 31.01.2027 verlängern**, sonst kann sich der Prüfer nicht mehr anmelden.

## C. Einreichen

- [ ] Letztes OTA-Update auf «production» (gleicher Stand wie der Store-Build)
- [ ] Apple: In-App-Käufe/Abos mit der Version einreichen, Prüfkonto + Hinweise eingetragen
- [ ] Google Play: Produktions-Release erstellen (32 Länder), zur Prüfung senden
- [ ] Code auf `main` zusammenführen

## D. Nach der Freigabe (Starttag)

- [ ] Apple: Version veröffentlichen
- [ ] Google: Release veröffentlichen
- [ ] Admin-Web aktualisieren: `npx expo export -p web` und `EAS_NO_VCS=1 npx eas-cli@latest deploy --prod`
- [ ] Selbst-Test mit eigenem Handy: Anmelden mit echter Nummer, SMS kommt, Profil, Foto-Prüfung
- [ ] Mit dem neuen eigenen Konto unter Entdecken prüfen: KEIN Demo-Profil sichtbar
- [ ] Sentry am ersten Tag morgens + abends anschauen
- [ ] Vonage-Guthaben am Abend prüfen
- [ ] Sightengine «Usage» morgens + abends prüfen, Verwaltung: Fotos zur Prüfung von Hand?

## Später

- Indien (DLT), USA/Kanada (Antwort Vonage abwarten)
- Story-Foto/Webseite, Ramadan-Rabatt Gold
