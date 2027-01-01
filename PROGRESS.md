# shayra. – Fortschritt

Stand: 6. Dezember 2026 (Abend)

## ✅ Erledigt

### Erste Aufgabe: Projekt aufsetzen
- Expo-App (TypeScript, Expo Router) angelegt, Bildschirme liegen in `src/app/`
- Design-Tokens aus SPEC.md: **ein** Theme mit zwei Varianten (Männer Navy, Frauen Hellrosa/Altrosa), Gelb für Hauptbuttons, Gold, Rot fürs Herz (`src/theme/tokens.ts`)
- Schriften Afacad Flux (Überschriften) und Instrument Sans (Text)
- Logo aus dem Stitch-Prototyp (Schirm mit blauem und rosa Herz), die Herzen gleiten aufeinander zu und pochen leise
- Willkommens-Screen: Sprachwahl, Slogan, 4 Kernpunkte, «Ich bin eine Frau / ein Mann» (wechselt die Farben sofort), «Loslegen» (noch ohne Funktion)
- 7 Sprachen (de, en, fr, tr, ar, ur, id), Startsprache = Handysprache, sonst Englisch; Arabisch/Urdu von rechts nach links
- Supabase-Verbindung vorbereitet: Schlüssel nur aus `.env` (Vorlage: `.env.example`), Statuszeile auf dem Willkommens-Screen
- App-Icon (iPhone und Android), Startbild und Browser-Symbol aus deinem Logo; Original-Logodateien liegen in `assets/brand/`
- Automatische Tests (`npm test`): Sprachdateien vollständig, Rechts-nach-links, Farben, Verbindungstest, keine Geheimnisse im App-Code

### Etappe 1: Rest
- Tab-Leiste unten: Entdecken, Matches, Profil (vorerst Platzhalter-Seiten im Stil des Prototyps)
- «Loslegen» führt in die App, «Zurück zum Willkommens-Screen» im Profil
- Wahl «Ich bin eine Frau / ein Mann» bleibt auf dem Handy gespeichert
- Texte mit er/sie in allen 7 Sprachen (z. B. «wenn sie/er auch Interesse zeigt», «Mein idealer Partner» / «Meine ideale Partnerin»)
- Supabase-Verbindung bestätigt («Verbindung OK»)
- Projekt bei Expo angelegt (Konto unickat-aesthetics, Projekt «shasha»)
- Tests: jetzt 62, neu für er/sie und «Frauen sehen Männer, Männer sehen Frauen»

### Supabase umgezogen
- Neues Supabase-Projekt «shasha» in **Frankfurt (eu-central-1)** wie in der SPEC; das erste Projekt lag versehentlich in Irland und ist ersetzt
- Verbindung zum neuen Projekt geprüft

## ✅ Etappe 2: Registrierung und Profil

### ✅ 2.1 Datenbank-Grundlage
- Tabellen `profiles`, `private_details` (Telefon, Mahr), `consents` (Zustimmungen mit Version), `app_config` (5 / 25 / 3)
- Zugriffsregeln (RLS) auf jeder Tabelle; zusätzlich darf die App nur ausgewählte Felder ändern
- Gesperrt für die App: Geschlecht, Geburtsdatum, Telefon, Gold, Verifizierung, Ghost, Markt
- Registrierung nur über Serverfunktion: angemeldet, Telefon bestätigt, ab 18, alle 3 Zustimmungen, nur einmal
- 19 Datenbank-Sicherheitstests (`npm run db:test`), alle bestanden
- Gegenprobe von aussen mit dem öffentlichen Schlüssel: Profile und private Angaben gesperrt, Einstellungen lesbar

### ✅ 2.2 Anmeldung per Telefon
- 3 Schritte: Handynummer (Länderwahl, Schweiz zuerst) → 6-stelliger SMS-Code → Geschlecht, Geburtsdatum, 3 Zustimmungen
- Geschlecht ist nach der Registrierung fest (Hinweis auf dem Bildschirm, Server erlaubt keine Änderung)
- Unter 18 wird schon in der App und nochmals auf dem Server abgelehnt
- Ausdrückliche, widerrufbare Zustimmung für Glaubensangaben (besondere Daten)
- Anmeldung bleibt verschlüsselt auf dem Handy gespeichert (iPhone-Schlüsselbund); «Abmelden» im Profil
- App-Seiten nur nach abgeschlossener Registrierung erreichbar
- Alle Texte in 7 Sprachen; AGB/Datenschutz vorerst als Platzhalter-Seite «Entwurf»
- Test-Nummern ohne SMS-Kosten: +41 79 000 00 01 bis 04, Code immer 123456 (gültig bis 30.06.2027)
- Echter SMS-Versand: seit 11.12.2026 über Vonage (siehe «Echte Anmelde-SMS»)

### ✅ 2.3 Profil-Assistent
- 5 Schritte, jeder wird sofort gespeichert: Das bist du · Beruf und Ausbildung · Ehrlich auf einen Blick · Sprachen und mehr · In deinen Worten
- Länderliste mit Flaggen und Suche (alle Länder, Namen in allen 7 Sprachen); Sprachen in ihrem eigenen Namen (z. B. «Türkçe», «العربية»)
- Frauen: Kopftuch/Niqab (freiwillig), Mahr-Vorstellung (freiwillig, privat, nur sie selbst sieht sie)
- Männer: Einkommen in festen Stufen (freiwillig)
- Pflichtfelder: Vorname, Nationalität, Wohnland, Wohnort, Beruf, Ausbildung, Grösse, Zivilstand, Kinder, Heiratszeitpunkt, Umzug, mind. 1 Sprache, «Über mich» (mind. 20 Zeichen). Freiwillig: Gewicht, Bedeckung, Mahr, Einkommen, idealer Partner/ideale Partnerin
- Dieselbe Pflichtfeld-Regel in App und Datenbank (`profile_missing_fields`), beide getestet
- Wer das Profil nicht fertig hat, landet beim Assistenten statt in der App
- Profil-Tab zeigt «Über mich» und idealen Partner, mit «Profil bearbeiten»
- Tests: 24 Datenbank-Tests, 106 App-Tests

### ✅ 2.4 Fotos mit Unschärfe auf dem Server
- Schritt 6 im Assistenten: bis 6 Fotos, erstes = Hauptfoto, ★ macht ein anderes zum Hauptfoto, ✕ löscht (mit Rückfrage)
- Schalter «So sehen andere dich vor dem Match» zeigt die unscharfe Version
- Serverfunktion `photos` (Supabase Edge Function): prüft Format/Grösse, entfernt versteckte Angaben (z. B. Aufnahmeort), verkleinert auf max. 1600 px und erzeugt selbst die unscharfe Version (auf 16 Bildpunkte Breite gemittelt und weichgezeichnet – Gesicht nicht mehr erkennbar)
- Zwei private Ablagen (scharf/unscharf), die App bekommt nur 10 Minuten gültige Links; öffentliche Links gehen nicht
- Hochladen/Löschen nur über die Serverfunktion; die App kann nicht selbst in die Ablagen schreiben
- Wer welches Foto sehen darf, regelt eine einzige Funktion (`can_view_photo`). Heute: nur die Person selbst. Etappe 3: unscharf für Vorschläge, scharf nach Match
- Profil ist erst mit mind. 1 Foto vollständig (App und Datenbank)
- Server-Rolle hat nur die nötigen Rechte (Profile lesen, Fotos verwalten)
- Getestet von aussen: Fremde bekommen keinen Link, können nicht herunterladen und nicht löschen
- Tests: 32 Datenbank-Tests, 123 App-Tests
- Serverfunktion hochladen: `npm run fn:deploy photos`

### ✅ 2.5 Werte-Fragebogen
- 10 Fragen in 6 Kategorien wie im freigegebenen Entwurf (`docs/werte-fragebogen-entwurf.md`), in allen 7 Sprachen
- Pro Frage: eigene Antwort, akzeptierte Antworten (anfangs alle ausgewählt), Wichtigkeit (wenig / wichtig / sehr wichtig / Dealbreaker)
- Freiwillig: wird direkt nach dem Profil angeboten («Später» möglich), jede Frage überspringbar; im Profil-Tab «x von 10 beantwortet» mit Knopf zum Ausfüllen/Ändern
- Antworten privat: nur die Person selbst sieht sie (Glaubensangaben)
- Übereinstimmung schon auf dem Server berechnet (`value_match`), genau nach SPEC-Formel, Dealbreaker in beide Richtungen, unter 5 gemeinsamen Fragen kein Prozentwert. Die App darf das nicht selbst aufrufen – Etappe 3 nutzt es für die Vorschläge
- Tests: 39 Datenbank-Tests (u. a. Formel 82 %-Beispiel, Dealbreaker, Datenschutz), 132 App-Tests

### ✅ 2.6 Sicherheits-Check
- Bericht: `docs/sicherheits-check-etappe-2.md` – 13 Punkte (1× hoch, 6× mittel/später mittel, 6× tief)
- Neue Testreihe `supabase/tests/090_sicherheit.sql`: prüft die ganze Datenbank (RLS überall, Besucher-Rechte, Schreibrechte, sichere Funktionen, private Ablagen, A sieht/ändert nichts von B)
- Angriffe von aussen auf die laufende App: alle abgewehrt; nachgewiesen: App kann selbst lange gültige Foto-Links erzeugen (Punkt 3)
- Behoben: alter Signatur-Schlüssel widerrufen und alte API-Schlüssel abgeschaltet (nur noch neue Schlüssel), SMS-Mindestabstand 60 s, Schutz vor Bild-Bomben, max. 30 Foto-Uploads pro Tag, keine technischen Fehlerdetails, Foto-Prüfung nicht mehr öffentlich aufrufbar
- Tests: 49 Datenbank-Tests, 135 App-Tests

## 🚧 Etappe 3 – Entdecken und Match (Branch `etappe-3/entdecken`)

### ✅ 3.1 Regeln in der Datenbank
- Neue Tabellen: Bewertungen (Interesse/Überspringen), Matches, Blockierungen, Tagesvorschläge – alle mit RLS; die App kann dort nichts direkt schreiben
- `get_daily_suggestions()`: Tagesvorschläge genau nach «Wer wen sieht» (anderes Geschlecht, ab 18, Telefon bestätigt, vollständig mit Foto, nicht pausiert/gesperrt, Ghost nur nach dessen Interesse, keine Blockierung in beide Richtungen, kein Dealbreaker, nicht in den letzten 30 Tagen bewertet, kein bestehender Match)
- 5 gratis / 25 Gold (aus app_config); gleicher Tag = gleiche Auswahl, neu um Mitternacht Ortszeit
- Reihenfolge: höchste Werte-Übereinstimmung zuerst (ohne Fragebogen zählt 50 %), etwas Zufall, kleiner Vorteil für neue Profile
- Karten enthalten Alter, aber nie Geburtsdatum, Telefon, Mahr
- Filter Alter, Länder (mehrere), Zivilstand – vom Server geprüft
- Interesse/Überspringen nur für heutige offene Vorschläge; gegenseitiges Interesse → Match; Blockieren beendet einen Match
- Testprofile nur für Testkonten sichtbar
- Tests: 69 Datenbank-Tests (20 neue), 135 App-Tests

### ✅ 3.2 Foto-Links nur über den Server
- Neue Serverfunktion `photo-links`: gibt Links nur für Fotos, die man sehen darf, gültig fest 5 Minuten
- Regel in der Datenbank (`photo_access`, nur für den Server aufrufbar): selbst = scharf + unscharf; aktiver Match = scharf; heutiger Vorschlag = unscharf (scharf, wenn die Person die Unschärfe abgeschaltet hat); alle anderen = nichts; abgelehnte Fotos nur für sich selbst
- Direkter Zugriff auf die Foto-Ablagen abgeschaltet – auch eigene Links mit langer Dauer sind nicht mehr möglich (Sicherheits-Check Punkt 3 behoben)
- Profil-Tab: Schalter «Fotos nicht unscharf zeigen» (alle 7 Sprachen)
- Getestet von aussen: eigene Links ok, fremde leer, Unsinn 400, falscher Login 401, 1-Jahres-Link 400
- Tests: 75 Datenbank-Tests, 141 App-Tests
- Serverfunktion hochladen: `npm run fn:deploy photo-links`

### ✅ 3.3 Testprofile
- 20 erfundene Profile (10 Frauen, 10 Männer) in CH, DE, AT, FR, GB, AE, QA, mit gezeichneten Figuren (keine echten oder KI-Gesichter), Aufschrift «TESTPROFIL», Text beginnt mit «Testprofil –»
- Angelegt über den echten Ablauf (Anmeldung mit Testnummern +41 79 999 00 01–20, Registrierung, Profil, Foto-Upload mit Server-Unschärfe, Fragebogen bei 16 von 20)
- Sichtbar nur für Testkonten: die 4 Testnummern +41 79 000 00 01–04 (Liste in app_config `tester_phones`, für die App nicht lesbar)
- Daten: `scripts/demo/profiles.json`, Zeichnungen: `python3 scripts/demo/draw.py <ordner>`, anlegen: `node scripts/demo/seed.mjs add <ordner>`
- Tests: 76 Datenbank-Tests

### ✅ 3.4 Entdecken-Bildschirm
- Eine Karte nach der anderen mit Zähler («2 von 5»), unscharfem Foto (antippen = nächstes Foto), Abzeichen «Testprofil» / «Neu»
- Name, Alter, Werte-Übereinstimmung in % mit gemeinsamen Themen (ab 5 gemeinsamen Fragen), Eckdaten (Wohnort mit Flagge, Nationalität, Zivilstand, Kinder, Heiraten, Umzug, Grösse, Beruf, Ausbildung, Sprachen, Kopftuch/Niqab bzw. Einkommen), Über mich, ideale Partnerin / idealer Partner
- Rotes, leise pochendes Herz an der unteren Fotokante (scrollt mit), unten dezent «✕ Überspringen»
- Gegenseitiges Interesse → Match-Animation (seit 3.5)
- Filter: Alter von–bis, Wohnländer (mehrere, Standard alle), Zivilstand; Knopf zeigt «Filter aktiv»
- Leer-Zustände: «Für heute bist du durch» bzw. «Gerade keine passenden Profile»
- Foto-Links werden für die aktuelle und die nächste Karte geholt und nach 4 Minuten aufgefrischt
- Alle Texte in 7 Sprachen; Tests: 151 App-Tests

### ✅ Name geändert: «shayra.»
- Schriftzug überall «shayra.» (klein, mit Punkt), im Fliesstext «shayra»; Stil, Farben und Schriften (Afacad Flux, Instrument Sans) bleiben
- App-Name «shayra.», App-Kennung `ch.unickat.shayra`, Link-Schema `shayra://`, SMS-Text «shayra: Dein Code ist …»
- Bleibt intern beim alten Namen (für Nutzer unsichtbar): Expo-Projekt «shasha», Repository, Supabase-Projekt
- Neues Logo folgt (aktuell noch Schirm mit zwei Herzen)
- Willkommensseite neutral (weiss, Navy, Logo und Name nebeneinander gross oben); zwei Knöpfe «Ich bin eine Frau» (dunkles Rosa #9A4F67) und «Ich bin ein Mann» (Hellblau #93C5FD wie im Herz) führen direkt zur Anmeldung; erst danach bekommt die App die Farben der Version. Registrierte behalten ihre Farben aus dem Profil.

### Eingeplant aus dem Sicherheits-Check
- [x] Etappe 3: Foto-Links nur über eine Serverfunktion mit fester kurzer Dauer (Punkt 3) – erledigt in 3.2
- [ ] Etappe 3: einfacher Filter gegen Telefonnummern, E-Mails und Links in Freitexten (Punkt 7)
- [ ] Etappe 7: Konto löschen inkl. Fotodateien, Suche nach verwaisten Dateien (Punkt 4)
- [x] Etappe 7: Zustimmung für Glaubensangaben widerrufen → Angaben löschen (Punkt 5) – erledigt 11.12.2026
- [ ] Vor dem Start: Test-Telefonnummern entfernen, nur Demo-Konto für Apple behalten (Punkt 2)
- [ ] Vor dem Start: Testprofile löschen (`npm run demo:remove`) und `tester_phones` in app_config leeren
- [ ] Vor dem Start: SMS-Betrugsschutz bei Twilio (Länder-Beschränkung, Verify), evtl. Captcha (Punkt 6)

## ⏳ Offen – nächste Schritte
- [ ] Neues Logo für «shayra.» (danach App-Symbol und Startbild ersetzen)
- [ ] Marke «shayra.» im Markenregister prüfen und anmelden, Domain sichern
- [x] Apple Developer Program: freigegeben (09.12.2026)
- [x] App-Kennung festgelegt: `ch.unickat.shayra` (am 6.12.2026 von `ch.unickat.shasha` geändert, vor der ersten Einreichung)
- [ ] App Store Connect API-Schlüssel erstellen und bei Expo hinterlegen
- [x] Erste iPhone-Test-App über TestFlight (09.12.2026, Bau vom Mac der Gründerin mit EAS)
- [ ] RevenueCat später wieder auf Version 12 heben, sobald Expo den neuen iPhone-Installationsweg (Swift Package Manager) fest unterstützt – im Moment Version 11.1.1, weil Version 12 nicht mehr über CocoaPods kommt (Bau-Fehler 09.12.2026)
- [ ] Arabisch/Urdu: Tab-Leiste und Navigation ganz spiegeln (braucht einen Neustart der App beim Sprachwechsel)
- [ ] Übersetzungen von Muttersprachler·innen prüfen lassen (v. a. ar, ur, tr, id)
- [ ] Schrift für Arabisch und Urdu wählen (Afacad Flux/Instrument Sans haben keine arabischen Buchstaben; im Moment springt die Handy-Schrift ein)
- [ ] Code-Prüfung (Lint) einrichten – das Werkzeug liess sich in der Cloud-Umgebung nicht nachladen
- [ ] Statuszeile «Supabase: …» wieder entfernen, sobald die Registrierung steht
- [x] SMS-Anbieter Vonage für die Anmeldung eingerichtet (11.12.2026) – vor dem Start: Guthaben aufladen
- [ ] AGB und Datenschutzerklärung schreiben und prüfen lassen
- [ ] Datenschutzerklärung: Bürgende (Name, Text, Telefon-Fingerabdruck), Vonage, Kontaktadresse und Löschweg für Bürgende (5b.6)
- [ ] Support-Adresse in App und Webseite (Verifizierung verweist bei Abweichungen an den Support) (5.5.3)
- [ ] Veriff: Live-Integration «shayra Live» anlegen (Webhook-Adresse wie bei «shayra Test»), Schlüssel als «master signature key» wählen (sonst weist unser Server alle Meldungen mit 403 ab), Tarif «Essential» buchen, Secrets auf Live-Schlüssel umstellen, dann einmal echt prüfen (Fall «passt → Häkchen» ging im Testzugang nicht); Datenschutzerklärung: Veriff (Irland, 3 Monate) (5.5.3)
- [ ] Konto löschen: auch Veriff-Daten löschen lassen (falls Veriff das anbietet), sonst klarer Satz in der Datenschutzerklärung (bis 3 Monate bei Veriff); Datenschutzerklärung: Ausweis-Fingerabdruck gegen Mehrfachkonten (5.5.4)
- [ ] Datenschutzerklärung und App-Store-Datenschutz-Etikett: RevenueCat (USA) erhält interne Konto-Nummer und Kaufdaten («Käufe», mit Konto verknüpft) (6.6)
- [ ] Bürgen-Seite: Schutz gegen Einbetten prüfen, sobald die eigene Domain steht (5b.6)
- [ ] Entscheiden: Einkommensstufen (im Moment netto pro Monat in CHF/EUR: unter 3000 … über 12 000) – passt das für Türkei, Pakistan, Indonesien?
- [ ] Bildprüfung (Nacktheit, kein Gesicht im Hauptfoto) – Etappe 5; bis dahin haben neue Fotos den Status «wartet»
- [x] Unschärfe ganz abschalten (Einstellung laut SPEC) – Schalter im Profil-Tab (3.2)
- [ ] Text der iPhone-Berechtigung für Fotos in alle Sprachen übersetzen (im Moment Englisch)
- [ ] Entscheiden: Soll Kopftuch/Niqab für Frauen Pflicht sein? (im Moment freiwillig)

## 📝 Notizen und Entscheidungen
- 08.12.2026: SMS-Anbieter Vonage statt Twilio (Twilio-Konto liess sich nicht einrichten; Kosten ähnlich, ca. 10–13 Rappen pro Code in die Schweiz). Tazkiya-Codes über Vonage Verify v2 (Secrets VONAGE_API_KEY / VONAGE_API_SECRET); Anmeldung in der App vor dem Start in Supabase Auth auf Vonage umstellen.
- Kernpunkt «Jedes Profil mit Ausweis und Selfie verifiziert» aus dem Prototyp geändert in «Profile mit Selfie verifiziert», weil die Ausweisprüfung laut SPEC erst in Phase 2 kommt.
- Etappe 2.2: Die Anmeldung liegt jetzt verschlüsselt im Schlüsselbund des Handys (vorher normaler App-Speicher).
- Etappe 1 (Rest): Pronomen er/sie über Sprach-Platzhalter, Tabs Entdecken/Matches/Profil, ausführliche Logo-Animation.

### Registrierung ganz in Navy / Rosa
- Nach «Ich bin ein Mann» sind Handynummer, Code, Angaben, Profil-Assistent und Fragebogen ganz in Navy (gelbe Akzente), nach «Ich bin eine Frau» in Rosa – wie die frühere Willkommensseite.
- Eigene Farbpalette `theme.register`; die Bausteine (Eingabefelder, Häkchen, Auswahl) passen sich automatisch an.
- Fehler behoben: Im Web übernahm eine Seite den Hintergrund der vorherigen Seite (gleiche Verlaufs-ID).

### 3.5 Match-Animation, Matches-Liste, Profil eines Matches
- Match-Animation laut SPEC: Schirm schwebt ein, blaues Herz von links und rosa Herz von rechts treffen sich und pochen, danach ca. 3,5 s Konfetti mit Sternen. Ganz in Navy bzw. Rosa. Mit Titelbild (jetzt scharf), Werte-Match, «Nachricht schreiben» und «Später». Bei «Bewegung reduzieren» nur das ruhige Endbild.
- Matches-Tab: Liste aller Matches, neueste oben, scharfes Titelbild, Ort, Werte-Match, rotes «Neu» (48 Stunden), «Wartet auf einen freien Platz» bei wartenden Matches.
- Profil eines Matches: ganzes Profil mit scharfen Fotos; «Nachricht schreiben» zeigt vorerst den Hinweis, dass der Chat in Etappe 4 kommt.
- Keine neuen Serverfunktionen nötig: get_matches und photo-links (scharf nur bei Match) gab es schon und sind getestet.
- Tests: 159 Jest-Tests (neu: «Neu»-Regel, Sortierung, nur eigene Matches auffindbar).

### 3.6 Textfilter für Kontaktangaben
- Server (Trigger, Migration 20261207100000_kontakt_filter.sql): Vorname, Ort, Beruf, Ausbildung, «Über mich», «Idealer Partner» und Mahr-Notiz dürfen keine Telefonnummern (ab 8 Ziffern, auch arabische Ziffern), E-Mail-Adressen (auch «(at)/(dot)»), Links, Domains oder Profilnamen (@name) enthalten → Fehler contact_not_allowed.
- Erlaubt bleiben normale Zahlen, Jahre (2010-2015) und Daten (12.03.1990).
- App: gleiche Regeln in src/lib/contact.ts, rote Warnung direkt unter dem Feld, «Weiter» gesperrt.
- Tests: 3 neue DB-Tests (82 total), 25 neue Jest-Tests (184 total).

### Sicherheits-Check Etappe 3 – behoben (Punkte 1 und 2)
- 1 Testnummern: Ablaufdatum der festen SMS-Codes von 30.06.2027 auf 31.01.2027 vorgezogen. Neues Werkzeug `npm run testphones -- status | until JJJJ-MM-TT | off` (höchstens 90 Tage voraus; `off` entfernt alle Testnummern – vor dem Start ausführen, zusammen mit `npm run demo:remove`).
- 2 Blockieren: Knopf «Name blockieren» im Profil eines Matches, mit Bestätigung. Beendet den Match; beide sehen sich nirgends mehr (Server-Regeln und Tests gab es schon). «Melden» folgt in Etappe 6.
- Offen gelassen (auf Wunsch): 3 Textfilter austricksbar → Etappe 6; 4 Match beenden → Etappe 5; 5 Bremse für Foto-Links → behoben am 08.12.2026 (siehe Etappe 5, «Foto-Links-Schutz»); 6 Passwort-Warnung → nicht relevant.

## Etappe 4 – Chat und Anrufe (Zweig etappe-4/chat)

Entscheidungen: Anrufe mit Stream (Daten in Europa); zuerst 4.1–4.4 (Expo Go), Push und Anrufe nach Apple-Freigabe; «Gelesen»-Anzeige ja, abschaltbar (wer sie ausschaltet, sieht sie auch bei anderen nicht).

### 4.1 Nachrichten-Datenbank
- Tabelle messages (Text und – vorbereitet – Sprachnachricht bis 60 s), Echtzeit eingeschaltet.
- Lesen nur für die zwei Personen eines aktiven Matches; nicht bei wartend, beendet, blockiert oder gesperrtem Gegenüber.
- Schreiben nur über send_message(): höchstens 500 Zeichen, nicht leer, höchstens 20 Nachrichten pro Minute.
- Erste 3 eigenen Nachrichten pro Chat: Telefonnummern, E-Mails, Links → Nachricht ausgeblendet (Text wird gar nicht gespeichert), Hinweis für beide.
- Lesestände in chat_reads, nur über Funktionen: mark_chat_read(), get_partner_read() (nur wenn beide «Gelesen» eingeschaltet haben). Neue Profil-Einstellung read_receipts.
- get_matches() liefert jetzt auch letzte Nachricht und Zahl der ungelesenen; sortiert nach letzter Bewegung.
- Tests: 8 neue DB-Tests (87 total), App 185.

### 4.2 Chat-Bildschirm
- Neuer Bildschirm /chat/[id]: Nachrichten in Echtzeit, Tages-Trennlinien, Uhrzeit, ältere Nachrichten beim Hochscrollen, Zeichen-Zähler ab 450 Zeichen.
- Ausgeblendete Nachrichten: gestrichelter Hinweis für beide (Text wurde nie gespeichert). Hinweis zur 3-Nachrichten-Regel über dem Eingabefeld, solange man selbst weniger als 3 Nachrichten geschrieben hat.
- «Gelesen» unter der letzten eigenen gelesenen Nachricht (alle 10 s nachgeschaut), Schalter «Gelesen anzeigen» im Profil.
- Kopfzeile mit Foto und Name (öffnet das Profil), Menü ⋯: Profil ansehen, Blockieren (gemeinsamer BlockDialog).
- Matches-Liste: letzte Nachricht («Du: …», «Ausgeblendete Nachricht»), Uhrzeit, rote Zahl ungelesener Nachrichten; Tipp öffnet den Chat. «Nachricht schreiben» (Animation und Profil) öffnet den Chat.
- Live mit zwei Konten getestet (Amina ↔ Omar): Echtzeit, Ausblenden, Gelesen.
- Tests: App 194.

### 4.3 Sprachnachrichten
- Private Ablage «voice» (1,5 MB, nur Audio-Formate). Pfad <match>/<absender>/<zufalls-id>.<endung>.
- Hochladen nur in den eigenen Ordner eines aktiven Matches, höchstens 30 Dateien in 10 Minuten; kein Ändern oder Löschen.
- Abspielen nur für die zwei Personen des Matches und nur für wirklich gesendete Dateien; Links 5 Minuten gültig. Nach Blockieren nicht mehr abspielbar.
- send_voice_message(): prüft Pfad, Datei, Besitz, Dauer 1–60 s, jede Datei nur einmal, gleiche Spam-Bremse wie Text.
- App (expo-audio): Mikrofon gedrückt halten (Zeitanzeige, automatisch Schluss nach 60 s), danach anhören, löschen oder senden. Ein gemeinsamer Abspieler mit Fortschritt. Mono 64 kbit/s (60 s ≈ 0,5 MB).
- Mikrofon-Erlaubnis-Text in app.json (wirkt erst in der eigenen Test-App; Expo Go fragt mit eigenem Text).
- Für den Sicherheits-Check 4.7 vormerken: gesprochene Telefonnummern lassen sich nicht filtern; nicht gesendete Aufnahmen bleiben in der Ablage (Aufräumen); Dateiinhalt wird nicht geprüft.
- Tests: 4 neue DB-Tests (91 total), App 200. Live mit simuliertem Mikrofon getestet (Amina → Omar).

### 4.4 Hinweise in der App
- get_inbox_count(): Zahl für den Tab «Matches» = ungelesene Nachrichten + neue Matches, deren Chat noch nie geöffnet wurde. Blockierte, beendete und gesperrte zählen nicht.
- Echtzeit auch für Matches (neuer Match → Zahl stimmt sofort). Leseregeln gelten auch in Echtzeit.
- Rote Zahl am Tab «Matches» (ab 100: «99+»). Aktualisiert bei neuer Nachricht, neuem Match, Chat gelesen und beim Zurückkehren in die App.
- Einblendung oben «Neue Nachricht von …» mit Vorschau (Text gekürzt, «Sprachnachricht» oder «Ausgeblendete Nachricht» – der versteckte Inhalt wird nie gezeigt). Nicht für den gerade offenen Chat, verschwindet nach 6 s, Antippen öffnet den Chat, ✕ schliesst. Ohne Bewegung bei «Bewegung reduzieren».
- Matches-Liste aktualisiert sich live, solange sie offen ist.
- Tests: 2 neue DB-Tests (93 total), App 214. Live getestet (Omar schreibt → Amina sieht Zahl und Einblendung).

### 4.7 Sicherheits-Check Etappe 4 (Befunde)
Geprüft live mit echten Anmeldungen (Bilal ohne Match, Adam mit anderem Match, Omar beteiligt) und Echtzeit-Mithören.
Hält: fremde Chats lesen/schreiben/als gelesen markieren, «Gelesen» abfragen, fremde Sprachnachrichten laden/verlinken/auflisten, in fremde Ordner hochladen, fremde Audiodatei weiterverwenden, direkt in Tabellen schreiben/ändern/löschen, Lesestand fälschen, Dateien überschreiben, Textdateien hochladen, 501 Zeichen; Echtzeit liefert Fremden nichts. Sicherheitsberater: nur die 2 bekannten Hinweise.
1. Unsichtbare Zeichen (z. B. 079​123​45​67 mit Null-Breite-Zeichen) umgehen den Kontakt-Filter – im Chat und in Profiltexten.
2. Beteiligte können selbst Links zu Sprachnachrichten mit 1 Jahr Gültigkeit erzeugen; der Link funktioniert auch nach dem Blockieren weiter.
3. Speicher: bis 30 Dateien à 1,5 MB pro 10 Min, nie gesendete Dateien bleiben für immer (1 Testdatei von heute liegt noch dort, lässt sich ohne Aufräum-Funktion nicht löschen).
4. Dateiinhalt wird nicht geprüft (HTML als «Audio» angenommen).
5. Filter-Lücken: ausgeschriebene Zahlen, O/l statt 0/1, «at … dot» ohne Klammern, Instagram/Snapchat/Telegram-Namen.
6. Gesprochene Nummern in Sprachnachrichten nicht filterbar.
7. Keine Tagesgrenze für Nachrichten (nur 20 pro Minute).
8. Echtzeit für die Hinweise hört auf alle eigenen Chats; bei sehr vielen gleichzeitigen Nutzern später umstellen.
~~Noch offen aus Etappe 3: CORS «*» und keine Bremse bei photo-links.~~ Behoben am 08.12.2026 (siehe Etappe 5, «Foto-Links-Schutz»). Testnummern gelten bis 31.01.2027.

**Behoben (OK für 1, 2, 3, 4, 5, 7):** Migration 20261208120000_sicherheit_chat.sql, Serverfunktion «voice»
- 1: Unsichtbare Zeichen und besondere Leerzeichen werden vor der Prüfung entfernt und auch nicht gespeichert (Chat, Profil, Mahr). Emojis (ZWJ) und Urdu (ZWNJ) bleiben ganz. Nachrichten nur aus unsichtbaren Zeichen gelten als leer.
- 2: Die App kann keine Links mehr selbst erzeugen und nicht mehr direkt hochladen. Links nur über «voice», 5 Minuten gültig, nur im aktiven, nicht blockierten Match.
- 3: Sprachnachrichten: höchstens 10 in 10 Minuten und 100 pro Tag. Datei wird nur abgelegt, wenn gesendet werden darf; scheitert das Speichern, wird sie sofort gelöscht. Liegengebliebene Dateien (älter als 1 h) räumt die Funktion bei jedem Senden weg.
- 4: Die Funktion prüft den Dateianfang (M4A, WebM, Ogg, AAC). HTML, JPEG, PDF usw. werden abgelehnt.
- 5: Filter erkennt jetzt auch «at … dot/punkt», Mail-Anbieter (gmail, bluewin …), Ziffern als Wörter (de, en, fr, tr, id), O/l statt 0/1, Instagram/Snapchat/Telegram/WhatsApp-Namen. App-Prüfung (src/lib/contact.ts) gleich.
- 7: Tagesgrenze 500 Nachrichten in 24 Stunden (Text und Sprache), Meldung in 7 Sprachen.
- Tests: DB 100, App 248. Live geprüft: alle Angriffe abgewiesen, echte Sprachnachricht senden und abspielen im Browser ok.
- Bekannt: Dateien über 1,5 MB werden abgewiesen, die Verbindung bricht dabei aber ohne saubere Meldung ab (App schickt nie so grosse Dateien).
- Sicherheitsberater: Hinweise «Funktion für angemeldete Personen aufrufbar» gelten bewusst für die App-Funktionen (jede prüft selbst). Die neuen Dienst-Funktionen (voice_*) sind für die App gesperrt.


### 4.5 Push-Nachrichten (vorbereitet für die erste TestFlight-App)
- Geräte-Adressen in push_tokens (nur Server liest; App meldet über register_push_token an, beim Abmelden ab; Gerät gehört immer der zuletzt angemeldeten Person; höchstens 5 Geräte pro Person; Gerätesprache wird mitgespeichert).
- Neue Nachricht/Sprachnachricht/Match → Trigger → private.push_outbox → pg_net → Serverfunktion «push» → Expo. Passwort für den Aufruf liegt im Vault (nie im Code). Nur bei offenem Chat (nicht blockiert/beendet/gesperrt), Schalter an, Gerät vorhanden; höchstens 1 pro Chat und Minute. Match: nur die andere Person (wer gerade Interesse gezeigt hat, sieht es in der App).
- Standard ohne Name und Text («Neue Nachricht auf shayra»). Schalter im Profil: «Benachrichtigungen» und «Vorschau anzeigen» (Name + Anfang, höchstens 80 Zeichen; ausgeblendete Nachrichten nie mit Text). 7 Sprachen.
- App fragt nicht sofort: nach fertigem Profil einmal eigener Hinweis «Nichts verpassen?», erst danach fragt das Handy. Abgelehnt → Hinweis und Sprung in die Handy-Einstellungen. Tipp auf Benachrichtigung öffnet Chat bzw. Match (nur diese Ziele erlaubt). Offene App: keine System-Benachrichtigung, dafür die Einblendung aus 4.4.
- Tests: 6 neue DB-Tests (124 total), App 299. Live: Kette Datenbank → Funktion → Expo geprüft (Test-Adresse wurde als ungültig gemeldet und automatisch gelöscht); Funktion ohne Passwort → 403. Echte Zustellung: mit der TestFlight-App testen.

## Etappe 5: Sicherheit und Verifizierung
Entscheidungen (8.12.2026): Bildprüfung mit Sightengine (Konto bereit). Selfie-Prüfung mit Veriff (Selfie mit Profilfoto vergleichen, ohne Ausweis), freiwillig mit Abzeichen. Vor 5.5 klärt der Gründer mit Veriff: Preis, Speicherung in der EU, Auftragsverarbeitungsvertrag, Vorfall Dez. 2025.

### 5.1 Melden
- Tabelle reports (nur Moderation; App kann weder lesen noch direkt schreiben). Gründe: falsches Profil, unangemessene Fotos, Belästigung, Geld, Kontakt ausserhalb, minderjährig, anderes. Text freiwillig, höchstens 500 Zeichen, unsichtbare Zeichen entfernt.
- report_user(): nur Profile, die man kennt (Vorschlag, Interesse oder Match), nicht sich selbst; jede Person nur einmal (doppelt zählt nicht, Antwort verrät nichts); höchstens 10 Meldungen in 24 Stunden; «auch blockieren» standardmässig an. Meldung geht auch, wenn man selbst schon blockiert wurde.
- Melden-Bildschirm (/report/[id]) mit Bestätigung; erreichbar auf der Entdecken-Karte, im Match-Profil und im Chat-Menü. 7 Sprachen.
- Tests: 4 neue DB-Tests (104 total), App 254. Live im Browser getestet (Testmeldung danach gelöscht).

### 5.2 Automatische Pause nach Meldungen
- profiles.review_paused_at (nur Server). Nach Meldungen von 3 verschiedenen Personen (app_config «report_pause_threshold») automatisch gesetzt. Es zählen nur nicht verworfene Meldungen von aktiven Konten; melden kann ohnehin nur, wer das Profil kennt.
- Wirkung: in niemandes Vorschlägen, kein Interesse mehr möglich (in beide Richtungen), selbst keine Vorschläge. Bestehende Matches und Chats bleiben.
- moderation_resume(id) (nur Moderation/Dienst): Pause aufheben, offene Meldungen gelten als geprüft. Admin-Seite folgt in Etappe 7.
- App: Hinweis «Dein Konto wird geprüft» in Entdecken (ohne Filter-Knopf) und im Profil; eigenes Profil wird beim Öffnen von Entdecken neu geladen.
- Tests: 4 neue DB-Tests (108 total), App 254. Live geprüft mit Demo-Konto Bilal (danach wieder freigegeben).
- Hinweis: Text verweist auf den Support – Support-Adresse kommt in Etappe 7.

### 5.3 Textfilter: Geld und Beleidigungen, Sicherheits-Tipps
- Wortliste private.moderation_terms (Geldforderungen, Beleidigungen in 7 Sprachen, auch Urdu lateinisch), ergänzbar ohne App-Update; die App kann sie nicht lesen. Dazu IBAN-Erkennung.
- Manche Begriffe nur im Chat verdächtig (z. B. Bitcoin, PayPal, Überweisung) – im Profil erlaubt.
- Chat: Nachricht bleibt sichtbar, wird aber markiert (messages.flag 'money'/'insult') für die Moderation (Etappe 7). Beim Gegenüber erscheint ein Hinweis unter der Nachricht mit «… melden».
- Profiltexte: Beleidigungen und Geldforderungen werden abgelehnt (Hinweis im Assistenten). Mahr-Notiz: nur Beleidigungen (Beträge sind dort normal).
- Sicherheits-Tipps im Chat (öffentlicher Ort, Familie/Wali informieren, nie Geld schicken, melden und blockieren), einmal bis «Verstanden». Wali-Satz nur für Frauen.
- Tests: 5 neue DB-Tests (113 total), App 259. Live geprüft (Testnachricht danach gelöscht).
- Grenzen: Abwandlungen wie «A*schloch» oder Zahlen statt Buchstaben werden nicht erkannt; Liste bewusst kurz und eindeutig, damit normale Texte nicht blockiert werden.

### 5.4 Bildprüfung (Sightengine)
- Serverfunktion «photos» schickt jedes neue Foto (bereits neu kodiert, ohne versteckte Angaben) an Sightengine: Modelle nudity-2.1 und face-analysis = 2 Operationen pro Foto. Gratis-Kontingent: 2000 Operationen/Monat (max. 500/Tag), also ca. 1000 Fotos.
- Regeln (supabase/functions/photos/moderation.ts): nackt/sexuell → abgelehnt; Unterwäsche, Bikini, sehr freizügig → abgelehnt (abgelehnte Fotos werden gar nicht gespeichert). Hauptfoto ohne echtes, erkennbares Gesicht → abgelehnt (Zeichnungen, Puppen, Masken zählen nicht). Mit Niqab (eigene Angabe) genügt ein stark verdecktes Gesicht, nicht aber ein ganz verdecktes. Grenzfälle (Badekleid, freier Oberkörper, unsichere Werte) → «In Prüfung» für die Moderation (Etappe 7).
- Sightengine nicht erreichbar → Foto «In Prüfung» (unchecked), wird beim nächsten eigenen Upload oder über die Nachprüfung (nur mit Dienstschlüssel, höchstens 5 Versuche) nochmals geprüft. Zeitplan für die Nachprüfung: Etappe 7.
- Sichtbarkeit: Andere sehen nur noch geprüfte Fotos. In Vorschlägen erscheint nur, wessen Hauptfoto geprüft ist. Als Hauptfoto geht nur ein Foto mit Gesicht, das nicht abgelehnt ist; wird das Hauptfoto gelöscht, rückt das erste Foto mit Gesicht nach vorne.
- App: Fotos zeigen «In Prüfung» oder «Abgelehnt», dazu ein Hinweis zum Hauptfoto; neue Fehlermeldungen in 7 Sprachen.
- Schlüssel SIGHTENGINE_API_USER / SIGHTENGINE_API_SECRET nur in den Supabase-Secrets.
- Tests: 5 neue DB-Tests, 118 total (030 angepasst: Server darf jetzt das Prüfergebnis setzen, Pfade weiterhin nicht), App 285. Live geprüft mit Sightengine-Beispielbildern: Landschaft als Zusatzfoto ok, als erstes Foto abgelehnt; Gesicht ok; Landschaft/abgelehntes Foto nicht als Hauptfoto; abgelehntes Foto nicht gespeichert; Match sieht das neue Foto.
- Nicht live getestet: Bikini/Nacktheit (keine geeigneten freien Testbilder) – durch Regeltests abgedeckt; beim Handy-Test mit einem harmlosen Bikini-Bild aus dem Netz prüfen.
- Hinweise: Amina (Testkonto) hat jetzt ein Sightengine-Beispielfoto statt der Zeichnung (Zeichnung wurde korrekt abgelehnt). Demo-Profile haben gezeichnete Fotos und bleiben von Hand freigegeben; ein neues Demo-Seed über die Funktion würde ihre Hauptfotos ablehnen. Datenschutzerklärung (Etappe 7): Fotos gehen zur Prüfung an Sightengine (Frankreich).

### Foto-Links-Schutz (offene Punkte aus Etappe 3, behoben 08.12.2026)
- Herkunft (CORS): Die Serverfunktionen photo-links, photos und voice antworten Webseiten nicht mehr mit «*». Nur erlaubte Adressen (im Moment die lokale Vorschau localhost:4173 und :8081; später die eigene Web-Adresse über das Secret ALLOWED_ORIGINS) bekommen eine Antwort; fremde Webseiten erhalten 403. Die Handy-App schickt keine Herkunft und ist nicht betroffen.
- Bremse für photo-links: höchstens 60 Anfragen pro Minute und 2000 pro Tag und Person, sonst 429. Zähler in private.rate_limits über rate_limit_hit (nur der Server darf ihn aufrufen); alte Zähler werden nach 2 Tagen weggeräumt.
- Migration 20261210130000_foto_links_schutz.sql. Tests: 2 neue DB-Tests (126 total; 120_push zählt jetzt nur eigene Testeinträge), App 312.
- Live geprüft: fremde Herkunft → 403, ohne Herkunft normal, localhost erlaubt; mit Demo-Konto Omar nach 60 Anfragen in einer Minute → 429 (Testzähler danach gelöscht).

### 5.6 Sicherheits-Check Etappe 5 (Befunde, 08.12.2026 – 1, 2 und 6 behoben)
Geprüft: alle Tabellen haben RLS (die 3 Tabellen im Bereich «private» sind für die App gar nicht erreichbar); keine Schlüssel in App-Code oder Git-Verlauf; is_gold, verified_level, gender, birthdate, review_paused_at, Prüfergebnisse der Fotos nicht änderbar; Meldungen, Geräte-Adressen, Push-Ausgang und Zähler für die App unlesbar (durch Tests belegt); Fotos nur über kurze Links und nur geprüfte.
1. Bildprüfungs-Kontingent (mittel): Gratis 500 Operationen/Tag = 250 Fotos/Tag für alle zusammen. Jede Person darf 30 Uploads/Tag (auch abgelehnte kosten). Wenige Konten können das Kontingent leeren; danach bleiben neue Fotos «In Prüfung» und neue Profile unsichtbar, bis nachgeprüft wird (es gibt noch keinen Zeitplan). Vorschlag: Uploads auf 10/Tag senken, Nachprüfung stündlich planen, Warnung bei Kontingent-Ende; vor dem Start bezahltes Paket.
2. Automatische Pause missbrauchbar (mittel): 3 Konten (3 Telefonnummern) können ein Profil pausieren, das ihnen vorgeschlagen wurde; bis zur Admin-Seite (Etappe 7) bleibt es pausiert. Vorschlag: nur Meldungen von Konten zählen, die mind. 7 Tage alt sind oder mit der Person im Match/Interesse waren; selbst pausierte Melder zählen nicht.
3. Meldungen und markierte Nachrichten liest noch niemand (mittel, Ablauf): Apple verlangt rasche Reaktion. Vorschlag: bis Etappe 7 tägliche E-Mail an den Gründer mit neuen Meldungen/Pausen, oder Etappe 7 vor dem Start.
4. Push über Expo ohne Zugangsschlüssel (tief): Wer eine Geräte-Adresse kennt, könnte über Expo Nachrichten an dieses Handy schicken; die Adressen sind aber nur auf dem Server. Vorschlag: bei Expo «erweiterte Push-Sicherheit» einschalten und Expo-Schlüssel als Supabase-Secret.
5. Geräte-Adresse übernehmen (tief): Wer die Geräte-Adresse einer anderen Person kennt, kann sie auf sich anmelden; die Person bekäme dann keine Benachrichtigungen mehr. Vorschlag: mit Punkt 4 erledigt bzw. hinnehmen.
6. CORS-Kopfzeile geteilt zwischen gleichzeitigen Anfragen (tief): In photo-links, photos und voice wird die Antwort-Kopfzeile in einer gemeinsamen Variable gespeichert; zwei gleichzeitige Anfragen von verschiedenen erlaubten Webseiten können die falsche bekommen (nur Störung, kein Zugriff). Vorschlag: pro Anfrage berechnen. Dazu localhost-Adressen nur in der Entwicklung erlauben.
7. Freitext in Meldungen (tief, für später): Die Admin-Seite (Etappe 7) muss den Text als reinen Text anzeigen (sonst Schadcode möglich). Als Regel für Etappe 7 vormerken.
8. Datenschutz (tief): Mit eingeschalteter Vorschau gehen Name und Textanfang über Expo (USA) und Apple/Google; Fotos zu Sightengine (Frankreich). In der Datenschutzerklärung nennen (Etappe 7).
9. Wortfilter (tief, bekannt): Abwandlungen werden nicht erkannt; einzelne Wörter können echte Namen sein (z. B. «Randi»). Vorschlag: Liste beobachten.

**Behoben (OK für 1, 2, 6):** Migration 20261210140000_sicherheit_etappe5.sql, Serverfunktionen photos, photo-links, voice
- 1: Höchstens 10 Foto-Uploads pro Tag und Person (vorher 30; abgelehnte zählen mit). Ungeprüfte Fotos werden jede Stunde (Minute 17) automatisch nachgeprüft (pg_cron, nur wenn es etwas zu prüfen gibt; eigenes Passwort im Vault). Offen: Warnung bei Kontingent-Ende (braucht E-Mail-Versand, Etappe 7) und bezahltes Sightengine-Paket vor dem Start.
- 2: Für die automatische Pause zählen nur Meldende, die aktiv und nicht selbst in Prüfung sind und entweder seit mind. 7 Tagen ein Konto haben oder echten Kontakt hatten (Match, oder die gemeldete Person zeigte ihnen Interesse). Eigenes Interesse zählt nicht als Kontakt. Meldungen werden trotzdem alle gespeichert.
- 6: Herkunfts-Kopfzeilen werden pro Anfrage gesetzt. localhost bleibt erlaubt, solange keine eigene Web-Adresse existiert – vor dem Start ALLOWED_ORIGINS setzen.
- Tests: 3 neue DB-Tests (129 total), App 312. Live geprüft: fremde Herkunft 403, localhost erlaubt, Foto-Links mit Demo-Konto ok, Nachprüfung mit falschem Passwort abgewiesen, mit Passwort aus der Datenbank ok, Zeitplan aktiv.
- Vor dem Start: [ ] ALLOWED_ORIGINS setzen, [ ] Sightengine-Paket, [ ] Expo erweiterte Push-Sicherheit (Punkt 4/5)

## Etappe 5b: Tazkiya und Fokus-Regel (Zweig etappe-5b/tazkiya)

### 5b.1 Tazkiya in der Datenbank
- Tabellen endorsement_invites (Link nur als Fingerabdruck gespeichert) und endorsements, RLS: nur die eigene Person liest, andere nur über get_endorsements() (Vorname mit Initiale, Beziehung, Jahre; Text nur bei Match bzw. für sich selbst).
- Regeln: höchstens 3 Plätze (offene Einladungen + Empfehlungen, Zahl in app_config), Link 14 Tage, «Erinnern» = neuer Link, keine Familie (ausdrückliche Bestätigung), nicht die eigene Nummer, eine Nummer bürgt für höchstens 5 Personen, Text 20–400 Zeichen ohne Kontaktdaten/Beleidigungen, Empfehlung ausblendbar aber nie änderbar. Gesperrter Bürge → seine Empfehlungen markiert und unsichtbar.
- Telefonnummern nie gespeichert, nur HMAC-Fingerabdruck mit Schlüssel im Vault.
- Abweichung von der SPEC: statt «token» wird nur der Fingerabdruck des Links gespeichert (sicherer); darum erzeugt «Erinnern» einen neuen Link.
- Tests: 4 neue DB-Tests (133 total).

### 5b.2 Webseite für Bürgende
- Seite /tazkiya im selben Expo-Code, online über EAS Hosting: https://shasha.expo.app/tazkiya#LINK (der Teil nach # geht nie an einen Server und wird nach dem Öffnen aus der Adresszeile entfernt; Seite nicht für Suchmaschinen).
- Ablauf: Einleitung + «nicht Familie» → Name, Beziehung, Jahre, Text → Handynummer → SMS-Code → gespeichert. 7 Sprachen, Arabisch/Urdu rechts nach links.
- Serverfunktion «tazkiya»: prüft zuerst alle Regeln ohne zu speichern (keine SMS für ungültige Angaben), Bremse 5 SMS/Stunde und 10/Tag pro einladender Person, Code über Vonage Verify v2 (Betrugsschutz von Vonage), Code nur für diesen Link und diese Nummer, 10 Minuten, 5 Versuche.
- Testnummern ohne SMS (Code 123456): 41790000101–103 (app_config tazkiya_test_phones) – vor dem Start leeren.
- Secret ALLOWED_ORIGINS = https://shasha.expo.app (+ localhost für die Vorschau).
- Tests: 1 neuer DB-Test (134 total), App 334. Im Browser geprüft (Deutsch, Arabisch, Türkisch): ganzer Ablauf mit Testnummer, falscher Code, Link danach «schon erledigt», ungültiger Link. Testempfehlung «Yusuf A.» liegt bei Amina (Testkonto).
- Echte SMS über Vonage am 08.12.2026 mit der Nummer der Gründerin erfolgreich getestet (Empfehlung «Cigdem K.» bei Amina; vor dem Start mit den Testdaten löschen).
- Offen: eigene Domain (z. B. shayra.ch) später; Vonage-Guthaben vor dem Start aufladen.

### 5b.3 Tazkiya-Bildschirm in der App
- Profil → «Tazkiya – Empfehlungen» → Bildschirm /endorsements.
- Plätze «x von 3 belegt» (Zahl aus app_config), erhaltene Empfehlungen mit Schalter «Im Profil zeigen» (Text nie änderbar; markierte zeigen «wird geprüft»).
- Einladen: Name (nur für sich) → Link wird erstellt und über das Teilen-Menü des Handys verschickt (WhatsApp, SMS …); der Link steht zusätzlich zum Kopieren da. Offene Einladungen mit «Wartet – gültig bis …» bzw. «abgelaufen», «Erinnern» (neuer Link) und «Zurückziehen» (mit Rückfrage).
- Link-Adresse über EXPO_PUBLIC_WEB_URL änderbar (Standard https://shasha.expo.app).
- Tests: App 339. Im Browser als Amina geprüft: einladen, Link, zurückziehen, ausblenden.

### 5b.4 Abzeichen und Empfehlungen im Profil
- Entdecken-Karte und Match-Profil: Abzeichen «Empfohlen von X» auf dem Foto, unten Abschnitt «Empfehlungen (Tazkiya)».
- Tagesvorschlag: Name mit Initial, Beziehung, Jahre – ohne Text, dazu Hinweis «Text nach einem Match». Match: zusätzlich der Text.
- Was sichtbar ist, entscheidet der Server (get_endorsements); die App zeigt nur an. Ausgeblendete oder markierte Empfehlungen zählen nicht.
- Tests: App 342 (Prüfung der Server-Antwort). Im Browser geprüft: Bilal (Vorschlag, ohne Text), Omar (Match, mit Text), Arabisch rechts-nach-links.

### 5b.5 Fokus-Regel
- Höchstens 3 aktive Gespräche (app_config max_active_conversations). Ein neuer Match wartet, wenn einer von beiden voll ist. Wartend: niemand kann schreiben.
- Wird ein Platz frei (freundlich beendet, Stille, Blockieren, Melden), rückt der älteste wartende Match nach – nur wenn bei beiden Platz ist. Beide bekommen «Gespräch ist jetzt offen».
- Chat-Menü → «Gespräch freundlich beenden» mit Rückfrage. Die Abschiedsnachricht erscheint in der Sprache der lesenden Person (Standardtext aus SPEC).
- Beendete Gespräche bleiben 7 Tage nur zum Lesen sichtbar (focus_ended_visible_days); Blockieren versteckt wie bisher sofort.
- Stille: nach 11 Tagen Erinnerung an beide und Hinweis im Chat («endet am …»), nach 14 Tagen Ende (focus_quiet_days / focus_reminder_days). Ende nur, wenn die Erinnerung mindestens 3 Tage alt ist. Stündliche Prüfung (pg_cron «focus-tick», Minute 41).
- Karte «Fokus-Regel · X von 3» oben in Matches.
- Benachrichtigungen: open, reminder, ended, silence in 7 Sprachen (ohne Nachrichtentext).
- Tests: Datenbank 141 (7 neu, u. a. «4. Gespräch bleibt wartend»), App 349. Live geprüft mit Amina/Karim/Hamza (Testdaten danach gelöscht), auch Arabisch.
- Ein wartendes Gespräch lässt sich auch im Profil (aus der Liste) freundlich beenden (5b.6).

### 5b.6 Sicherheits-Check Etappe 5b
Funde (Problem / Risiko / Vorschlag) und was behoben ist:
1. **Hoch – behoben:** Tazkiya-Testnummern (Code 123456) waren für alle lesbar → man hätte sich ohne SMS selbst empfehlen können. Jetzt: Liste unsichtbar (wie tester_phones), Testnummern gelten nur für Einladungen von Testkonten (profiles.is_tester), und der Server speichert eine Bestätigung ohne SMS nur dann.
2. **Mittel – behoben:** SMS an Bürgende in jedes Land (Gefahr «SMS-Pumping», wir zahlen). Jetzt nur Vorwahlen aus der Länderliste der App (app_config tazkiya_sms_prefixes) und Notbremse höchstens 200 SMS pro Tag insgesamt (tazkiya_sms_daily_cap). Neue Hinweise auf der Webseite in 7 Sprachen.
3. **Mittel – teilweise:** Bürgende (ohne Konto) konnten ihre Daten nicht löschen lassen. Jetzt Hinweis auf der Webseite mit Link zur Datenschutzerklärung. Vor dem Start: Kontaktadresse und Löschweg für Bürgende sowie Vonage in die Datenschutzerklärung.
4. **Niedrig – offen:** Schutz der Bürgen-Seite gegen Einbetten in fremde Seiten (Kopfzeilen) konnte ich von hier nicht prüfen → beim Start mit eigener Domain prüfen.
5. **Niedrig – später:** Nachrücken prüft bei jedem Ende alle wartenden Matches; bei sehr vielen Nutzern nur die zwei Betroffenen prüfen.
- Hinweis: «USA/Kanada» (+1) umfasst auch Karibik-Inseln mit derselben Vorwahl; die Tagesgrenze begrenzt den Schaden.
- Tests: Datenbank 142, App 351. Live geprüft: russische Nummer abgelehnt, Testnummer bei Amina (Testkonto) ok, Testempfehlung danach gelöscht; wartendes Gespräch im Profil beendet (Testdaten gelöscht).


## Etappe 6: Gold und Ghost

Entscheidungen (8.12.2026):
- **Markt** aus der Vorwahl der per SMS bestätigten Handynummer (+41 → CH, +971/+966/+974/+965/+973/+968 → GCC, +44 → UK, EU-Vorwahlen → EU, +1 → NA, +90 → TR, Südostasien → SEA, sonst OTHER). Abweichung von SPEC («App-Store-Region»), weil die Handyangabe fälschbar wäre. Preise legt weiterhin der App Store je Land fest.
- **Gold-Vorteile jetzt:** «Wer hat Interesse gezeigt» und «Erweiterte Filter». «Profil hervorheben» später. «Gelesen» bleibt für alle gratis (Entscheid Etappe 4).
- **Testphase:** 7 Tage gratis beim 1-Monats-Abo (in App Store Connect einstellen).

### 6.1 Datenbank
- profiles.market wird beim Anlegen aus der Handynummer gesetzt (für alle bestehenden nachgetragen); die App kann Markt, Gold und Ghost nicht ändern.
- Tabelle subscriptions (Produkt, Store, Status trial/active/grace/cancelled/expired, Ablauf, verlängert sich?) – nur selbst lesbar, geschrieben nur vom Server (apply_subscription / clear_subscription, nur Server-Rolle).
- Gold gilt bei Testphase, bezahlt, Kulanzzeit und gekündigt-bis-Ablauf. Stündliche Prüfung «gold-expire» (Minute 29) beendet abgelaufene Abos.
- Ghost nur über set_ghost(): erlaubt mit Gold oder als Frau im Markt CH/GCC. Fällt Gold weg und ist Ghost nicht mehr erlaubt, schaltet der Server Ghost aus.
- get_plan(): eigener Stand für die App (Gold bis, Ghost erlaubt/gratis, Markt).
- Tests: Datenbank 145 (3 neu).

### 6.2 Serverfunktion «revenuecat» (Abo-Meldungen)
- Adresse für RevenueCat: https://ftqwvcghdjifdwbmqxvb.supabase.co/functions/v1/revenuecat
- Schutz: Passwort im Authorization-Header (Supabase-Secret REVENUECAT_WEBHOOK_AUTH, mind. 24 Zeichen). Ohne/falsch → 403 (live geprüft).
- Die Meldung sagt nur, wer betroffen ist; den echten Stand holt die Funktion bei RevenueCat (Secret REVENUECAT_SECRET_KEY, «V1»-Schlüssel) und speichert ihn über apply_subscription / clear_subscription. Gefälschte Meldungen können kein Gold geben.
- Berechtigung in RevenueCat heisst «gold». App-Konto-ID in RevenueCat = Supabase-Benutzer-ID.
- Tests: App 362 (11 neu: Betroffene, Passwort, Testphase, Kündigung, Kulanzzeit, Erstattung).
- Offen: RevenueCat-Konto anlegen und die zwei Secrets eintragen (Gründerin).

### 6.3 Gold-Bildschirm
- Neue Seite «shayra Gold» (Profil → «shayra Gold»): Vergleich Gratis/Gold, 3 Laufzeiten (1 / 3 / 12 Monate) mit Preisen aus dem eigenen App Store, Ersparnis in %, 7 Tage gratis beim Monatsabo (kommt aus dem Store-Produkt).
- Kauf über RevenueCat (react-native-purchases). Danach fragt die App den Server, bis Gold da ist (Funktion «revenuecat» mit `{action:'sync'}` und Anmelde-Token, max. 20× pro Stunde). Gold gibt nur der Server.
- «Käufe wiederherstellen», «Abo verwalten», Hinweis zur automatischen Verlängerung, Links zu Nutzungsbedingungen und Datenschutz (Apple-Pflicht).
- Im Browser: Hinweis «nur in der App». Ohne Store-Schlüssel: «Gold ist bald verfügbar».
- Beim Abmelden wird auch der Store-Benutzer abgemeldet.
- Texte in 7 Sprachen; Tests: __tests__/gold.test.ts (Reihenfolge, Ersparnis, Testphase, Vergleich, Texte vollständig). Jest 371/371.
- Funktion «revenuecat» Version 3: Fremde ohne Anmeldung → 403 (live geprüft).
- Offen bei dir: RevenueCat-Projekt einrichten (Entitlement «gold», Schlüssel), später App-Store-Produkte und die öffentlichen SDK-Schlüssel in .env.

### 6.4 Ghost-Schalter
- Profil → Schalter «Ghost-Modus». Wer ihn einschaltet, ist in Entdecken unsichtbar; sichtbar nur für Personen, denen man selbst Interesse gezeigt hat (Regel war schon in der Datenbank, Test 050). Matches bleiben.
- Frauen in der Schweiz und im GCC-Raum: gratis (Hinweis im Schalter). Alle anderen: nur mit Gold. Ohne Gold bleibt der Schalter aus, es erscheint der Hinweis und «Gold ansehen».
- Erlaubt oder nicht entscheidet nur der Server (set_ghost, Test 140). Endet Gold, geht Ghost automatisch aus (ausser gratis).
- Texte in 7 Sprachen. Im Browser geprüft: Amina ein/aus klappt, Yusuf (ohne Gold) bleibt aus. Jest 371/371.
- RevenueCat-Webhook mit Passwort eingerichtet, Test-Meldung von RevenueCat: 200.

### 6.5 Gold-Funktionen
- **Wer hat Interesse gezeigt:** goldener Kasten oben in «Matches» («Interesse an dir: 2»). Ohne Gold: nur die Anzahl und der Weg zu Gold. Mit Gold: die Personen nacheinander als Karte, mit Herz (→ Match) oder Überspringen. Fotos wie bei Vorschlägen (unscharf bis zum Match). Blockierte, pausierte usw. erscheinen nicht.
- **Erweiterte Filter (Gold):** Nationalität, Kinder, Heiratszeitpunkt, Umzug; Männer zusätzlich Kopftuch/Niqab, Frauen zusätzlich Grösse (5-cm-Schritte). Ohne Gold: Kasten mit Hinweis und «Gold ansehen». Endet Gold, wirken diese Filter nicht mehr.
- Server prüft alles: Liste und Antworten nur mit Gold (gold_required / not_available), Gold-Filter ohne Gold abgelehnt, Bedeckungs-Filter nur für Männer, Grössen-Filter nur für Frauen.
- Migration 20261214100000_gold_funktionen.sql (live). Tests: 141_gold_funktionen.sql; DB 147/147, Jest 375/375.
- Im Browser geprüft mit und ohne Gold (Amina bekam kurz ein Test-Abo, danach wieder entfernt).

### 6.6 Sicherheits-Check Etappe 6
- 1 Testkäufe (Apple Sandbox/TestFlight) geben nur noch Testkonten (is_tester) Gold. Spalte subscriptions.sandbox; apply_subscription hat p_sandbox; Funktion «revenuecat» schickt das Kennzeichen mit (Version live, 403 ohne Anmeldung geprüft).
- 2 RevenueCat in Datenschutzerklärung und App-Store-Etikett → Liste vor dem Start.
- 3 «Interesse an dir»: nur die letzten 90 Tage, höchstens 100, Anzeige «99+».
- Migration 20261214110000_sicherheit_6.sql (live). DB 148/148, Jest 376/376.
- Etappe 6 damit abgeschlossen.

## Etappe 5.5: Ausweis + Selfie (Veriff)
Entscheidungen (9.12.2026): Veriff «Essential» (Ausweis + Selfie + Lebendigkeitstest; Selfie allein gibt es nur im Grosskunden-Vertrag). Freiwillig mit Abzeichen «Ausweis geprüft». A1: Abzeichen sofort nach Bestehen, wenn Geburtsdatum und Geschlecht passen; danach vergleicht die Moderation Veriff-Selfie und Hauptfoto. Höchstens 3 Prüfungen in 30 Tagen. Abweichung beim Geburtsdatum/Geschlecht → kein Abzeichen, Hinweis an den Support. Bis zum Start mit dem Veriff-Testkonto, bezahlter Tarif (mind. 49 USD/Monat) erst ab Start. Daten bei Veriff in Irland, Löschung nach 3 Monaten.

### 5.5.1 Datenbank
- Tabelle verifications: nur Stand (gestartet, eingereicht, bestanden, abgelehnt, Abweichung …), Grund, Zeitpunkt. Nie Ausweisnummer, Ausweisbild oder Selfie. Person sieht nur Stand und Grund, nicht die Sitzungsnummer.
- verified_level 1 = Ausweis + Selfie geprüft. Setzt nur der Server (verify_update), doppelte/späte Meldungen ändern einen Entscheid nicht.
- Fotovergleich: private.verify_photo_queue (neu bestanden oder Hauptfoto seither gewechselt), verify_photo_result(user, ok) für die Moderation; passt nicht → Abzeichen weg. Admin-Seite in Etappe 7.
- Grenzen: 3 Entscheide in 30 Tagen (abgebrochene zählen nicht), höchstens 10 Starts pro Tag.
- Migration 20261215100000_verifizierung.sql (live). Tests 150_verifizierung.sql (5); DB 153/153.

### 5.5.2 Serverfunktion «veriff»
- Adresse für Veriff (Webhooks «Decision» und «Events»): https://ftqwvcghdjifdwbmqxvb.supabase.co/functions/v1/veriff
- App → { action: 'start' } mit Anmelde-Token → prüft Grenzen (verify_can_start) → neue Veriff-Sitzung → { url }. An Veriff geht nur unsere interne Nummer (vendorData), kein Name. Rücksprung in die App über shayra://verify-done (falls Veriff das ablehnt: ohne Rücksprung).
- Veriff → Meldung nur gültig mit Unterschrift (X-HMAC-SIGNATURE, HMAC-SHA256 mit VERIFF_SHARED_SECRET) und passendem X-AUTH-CLIENT; sonst 403. Gelesen werden nur Stand, Code, Geburtsdatum, Geschlecht. Inhalte nie im Protokoll.
- Secrets VERIFF_API_KEY / VERIFF_SHARED_SECRET (Sandbox-Integration «shayra Test»).
- Live geprüft: ohne Anmeldung 403, gefälschte Meldung 403, echter Start mit Testkonto → Veriff-Link (Test-Sitzung danach gelöscht). Jest-Tests veriff.test.ts (Unterschrift inkl. bekanntem Prüfwert, Meldung lesen).

### 5.5.3 App
- Profil → «Profil verifizieren» → Erklärseite (/verify): was passiert, Daten bei Veriff (Irland, 3 Monate), shayra speichert nur das Ergebnis, freiwillig. «Jetzt verifizieren» öffnet Veriff im App-Browser (expo-web-browser, Rücksprung shayra://verify-done); danach «Wird geprüft …» (lädt alle 5 s nach, höchstens 2 Minuten), dann Ergebnis.
- Zustände: geprüft, wird geprüft, abgelehnt (nochmals, mit verbleibenden Versuchen), aufgebraucht (30 Tage), Abweichung Geburtsdatum/Geschlecht oder Foto → Support.
- Abzeichen «✓ Ausweis geprüft» auf der Profilkarte (Entdecken, Interesse, Match) und im eigenen Profil.
- Startseite: «Freiwillige Prüfung mit Ausweis und Selfie». Texte in 7 Sprachen. Jest 390/390.
- Neues Modul expo-web-browser → neuer App-Build nötig (kein Update über die Luft).

### 5.5.4 Sicherheits-Check Verifizierung
- 1 Ein Ausweis verifiziert nur ein Konto: Fingerabdruck (HMAC, Schlüssel «doc_hash_key» im Vault) aus Land + Ausweisnummer, nur bei bestandener Prüfung gespeichert; Nummer selbst nie. Gleicher Ausweis beim zweiten Konto → kein Abzeichen, Grund «duplicate», Hinweis an den Support. Für die App unsichtbar.
- 2 Notbremse Kosten: app_config «verify_daily_cap» = 50 neue Prüfungen in 24 Stunden für alle zusammen (für die App unsichtbar); darüber «Prüfung gerade sehr gefragt».
- 3 Im Browser: «Die Prüfung geht nur in der App auf dem Handy».
- 4 Veriff-Daten beim Konto-Löschen → Liste vor dem Start.
- Migration 20261215110000_sicherheit_55.sql (live), Funktion «veriff» neu hochgeladen (403 ohne Anmeldung / gefälschte Meldung, echter Start geprüft, Test-Sitzung gelöscht). DB 155/155, Jest 390/390.

### Handy-Test Verifizierung (09.12.2026)
- App über Expo Go vom MacBook gestartet (Code als ZIP von GitHub, Zweig etappe-6/gold; .env mit öffentlicher Supabase-Adresse und Publishable key).
- Echte Nummern gehen bei der Anmeldung noch nicht (SMS-Versand fehlt) → Testnummer +41 79 000 00 02 (Amina), Code 123456.
- Erster Versuch: Veriff-Meldungen mit 403 abgewiesen – Schlüssel war bei Veriff nicht als «master signature key» gewählt. Danach angenommen.
- Ergebnis nach «Approve» im Testzugang: Veriff schickt kein Geburtsdatum → «passt nicht» (Grund no_birthdate), kein Abzeichen – Regel greift wie geplant. Test-Prüfungen danach gelöscht.

### Erste TestFlight-Version (09.12.2026)
- App Store Connect: App «shayra.» (ch.unickat.shayra, Firma UniCKat Aesthetics GmbH) von Hand angelegt (Expo konnte den Firmennamen beim ersten Mal nicht setzen). TestFlight-Gruppe «Team (Expo)».
- Bau: `EAS_NO_VCS=1 npx eas-cli@latest build -p ios --profile production` (Code als ZIP, darum ohne Git), Upload: `… submit -p ios --latest`. App-Nummer (ascAppId 6845102005) steht in eas.json → Hochladen ohne Apple-Passwort (App-Store-Connect-Schlüssel bei Expo). Zertifikate, Push-Schlüssel und App-Store-Connect-Schlüssel (Rolle APP_MANAGER) liegen bei Expo.
- EAS-Umgebung production: EXPO_PUBLIC_SUPABASE_URL und EXPO_PUBLIC_SUPABASE_ANON_KEY (öffentlich).
- Expo-Bausteine auf SDK-58-Stand gebracht; RevenueCat 11.1.1 statt 12 (12 nur noch über Swift Package Manager).
- Geschäftliches bei Apple: Händler nach EU-Gesetz über digitale Dienste, W-8BEN-E übermittelt. Offen: Bankkonto (Bank nicht in Apples Liste) – nötig, bevor Gold-Abos getestet werden können.
- Rücksprung nach Veriff: Veriff lehnt `shayra://` ab («Only HTTPS return URLs are allowed», per Protokoll bestätigt). Neu: Wegweiser-Seite https://shasha.expo.app/verify-done leitet sofort nach shayra://verify-done weiter (Knopf «Zurück zu shayra» als Rückfall, noindex, liest und speichert nichts); in der App führt der Link direkt zur Prüfseite. Funktion «veriff» gibt Veriff diese Adresse (erst hochladen, wenn die Webseite neu veröffentlicht ist). Kein neuer App-Bau nötig.
- Webseite neu veröffentlicht (EAS Hosting, vom Mac), Funktion «veriff» Version 4 live. Am 09.12.2026 in der TestFlight-App geprüft: nach «Continue» schliesst sich das Veriff-Fenster und die App ist zurück auf «Wird geprüft».


## Design-Etappe (09.12.2026) – App wie die Stitch-Entwürfe (docs/design)
Vergleichsbilder (Entwurf links, App rechts) in docs/design/vergleich.

- D1 Kopfzeile auf jeder Seite: Logo → Entdecken, Ghost-Knopf (an = gefüllt), Filter-Knopf.
- D2 Profil wie Entwurf: Gold-Banner, Karte «Dein Profil» mit Foto, Verifizierung, «Profil vollständig X %» mit Tipp, «Mein Profil ansehen», Schaltergruppe (Ghost, Fotos schützen, Gelesen, Push), Sprache wählbar und gespeichert, Kacheln.
- D3 Entdecken wie Entwurf: Filterleiste «22–45 J. · Weltweit · Alle – Ändern», Werte-Match-Hinweis (unter 3 Antworten), «Heute sorgfältig für dich ausgewählt · 1 von 6», feste Knöpfe «Überspringen» / «Interesse zeigen».
  - A) Zeile «9 Männer aktiv · 3 passen zu deinem Filter» (Server: get_discover_counts).
  - B) Zweiter Stapel «Ausserhalb meines Filters»: gratis 3, Gold 10 pro Tag (app_config daily_outside_free/gold). Filterwechsel füllt ihn nicht neu. Ohne Filter leer (mit Hinweis).
  - Migration 20261216100000_entdecken_zwei_stapel.sql (live). DB 156/156.
- D4 Suchkriterien als eigene Seite: Regionen Weltweit/Europa/GCC/Nordamerika/Asien, Länderliste bleibt offen mit Häkchen, «Alle Länder», «Fertig (n)», Hinweis bei mehr als 60 Ländern. Gleiche Liste für Nationalitäten (Gold). Gold-Felder ohne Gold gesperrt mit «GOLD»-Schild.
- D5 Matches wie Entwurf: dunkles Banner «X Personen haben Interesse an dir gezeigt» mit Gold-Knopf, «GESPRÄCHE · 1 von 3 aktiv», runde Bilder mit Anfangsbuchstabe, Verifiziert-Zeichen, «Neu».
- Jest 410/410. Abweichung vom Entwurf: Filterseite zeigt «Anwenden» statt «6 Profile anzeigen».

### Sicherheits-Check Design-Etappe
- 1 Zähler «aktiv / im Filter»: zählt nur, wer für dich ohnehin sichtbar ist (Ghost, Blockierte, Pausierte usw. nicht). Risiko gering. Bei sehr vielen Profilen wird das Zählen langsam → später zwischenspeichern.
- 2 Aussen-Stapel: Grenze 3/10 nur auf dem Server; kein Weg, ihn durch Filterwechsel neu zu füllen (Test). Gratis-Personen sehen dadurch bis 8 statt 5 Profile pro Tag (so gewünscht).
- 3 Grenzen 3/10 stehen im Hinweistext noch fest in der App; wenn sie in app_config geändert werden, Text anpassen.
- 4 Keine neuen Daten, die andere lesen könnten; Tabelle der Vorschläge bleibt für die App gesperrt (Test).

## Gesperrte Vorschläge und mehr Test-Männer (09.12.2026)
Gewünscht: Gratis mehr sehen, damit die App nicht langweilig ist, und Gold lohnt sich trotzdem.

| | Mein Filter | Ausserhalb |
|---|---|---|
| Gratis | 10 pro Tag, davon 5 offen, 5 gesperrt | 5 pro Tag, davon 3 offen, 2 gesperrt |
| Gold | 25 pro Tag, alle offen | 10 pro Tag, alle offen |

- «Gesperrt»: Karte mit Schloss «Noch 5 Männer warten heute auf dich – Mit Gold freischalten». Der Server schickt für gesperrte Karten keine Daten (keine ID, kein Name, keine Fotos); Interesse/Überspringen dort abgelehnt. Mit Gold sofort offen.
- Fotos bleiben für alle (auch Gold) unscharf bis zum gegenseitigen Interesse (Entscheid: Weg A, Versprechen der Startseite bleibt).
- Zahlen in app_config: daily_free=10, daily_gold=25, daily_outside_free=5, daily_outside_gold=10, open_free=5, open_outside_free=3 (ohne neue App-Version änderbar). Gold-Seite zeigt gratis «5».
- Migration 20261217100000_gesperrte_vorschlaege.sql (live). DB 157/157, Jest 411/411.
- 30 neue Test-Männer (insgesamt 40 Männer, 10 Frauen, alle «Testprofil», nur für Testkonten). Entfernen vor dem Start: `node scripts/demo/seed.mjs remove`.
- Foto-Funktion (Version 47): Testprofile (is_demo, nur von der Verwaltung setzbar) brauchen kein erkanntes Gesicht (gezeichnete Bilder); Nacktheitsprüfung gilt weiter.
- Braucht neuen App-Bau (alte Version zeigt gesperrte Karten leer an).

### Sicherheits-Check gesperrte Vorschläge
- 1 Gesperrte Karten: keine Profildaten, keine Foto-Links, keine Aktionen (Tests). Risiko gering.
- 2 Ausnahme Gesichtspflicht für Testprofile: nur mit is_demo, das Nutzer nicht setzen können (Test). Risiko gering; vor dem Start mit den Testprofilen entfernen.
- 3 Alte App-Version (Build 3) zeigt nach 5 Karten leere Karten. Risiko gering (nur Testerinnen); neuer Bau nötig.

## Startseite Entdecken schöner (10.12.2026)
- Grösseres Logo (56 px) und grössere Wortmarke; darunter der Slogan «Ernsthaft kennenlernen. Mit Werten.» (nur auf Entdecken).
- «Wort zur Ehe»: 10 Zitate (6 Koran, 4 Hadith), alle sehen am selben Tag dasselbe, Wechsel alle 3 Tage (Ortszeit), nach 30 Tagen von vorn (src/lib/quotes.ts, Texte in 7 Sprachen, Arabisch im Original). **Vor dem Start von einem Imam / kundiger Person prüfen lassen.**
- Filter-Knopf oben grösser mit Wort «Filter» (alle Seiten); Filterleiste höher.
- Gold-Karte mit Schloss: für alle dunkelblau (Puderrosa-Versuch auf Wunsch zurückgenommen).
- Zitat-Feld zart eingefärbt: Frauen rosa #FBE8EE, Männer blau #E8EEFB.
- Jest 416/416. Bild: docs/design/vergleich/m2_startseite.png. Braucht neuen App-Bau.

## Profil pausieren (10.12.2026)
- Profil → neuer Schalter «Profil pausieren» (mit kurzer Frage beim Einschalten, Ausschalten sofort). Hinweistext erklärt den Unterschied zu Ghost.
- Während der Pause: niemand sieht dich (Entdecken, «Interesse an dir», Fotos); du selbst bekommst keine Vorschläge und kannst kein Interesse zeigen. Bestehende Matches und Chats laufen weiter.
- Profilkarte zeigt Schild «Pausiert». Entdecken zeigt «Dein Profil ist pausiert» mit Knopf «Pause beenden».
- Migration 20261218100000_profil_pausieren.sql (live): visible_pair prüft jetzt auch die eigene Pause. Texte in 7 Sprachen.
- DB 158/158 (neu: Test 180), Jest 417/417, Typprüfung ok. Bild: docs/design/vergleich/p1_pausieren.png. Braucht neuen App-Bau.

### Sicherheits-Check Profil pausieren
- 1 Nur man selbst kann die eigene Pause ein- und ausschalten (Datenbank-Regel, Test). Risiko gering.
- 2 Pausierte Person bleibt in bestehenden Chats sichtbar (gewollt: Pause stoppt nur Neues). Risiko gering; wer jemanden nicht mehr sehen will, nutzt «Blockieren».
- 3 Keine neuen Daten, die andere lesen können. Risiko keins.

## Konto löschen und Nummern-Sperre (10.12.2026)
- Profil → ganz unten roter Link «Konto löschen» → Erklär-Seite (sofort unsichtbar; Matches/Chats weg, auch bei den anderen; nach 30 Tagen endgültig; bis dahin «Konto behalten»). Bei Gold mit Verlängerung: Hinweis, das Apple-Abo selbst zu kündigen.
- Bestätigung: Wort eintippen (DE «LÖSCHEN», in jeder Sprache ein eigenes Wort; Gross/klein und Umlaute egal). Danach Bestätigung mit Datum, dann abmelden.
- Wieder anmelden innerhalb von 30 Tagen → Seite «Konto wird gelöscht» mit «Konto behalten» oder «Abmelden». Sonst kann das Konto nichts mehr tun (Server: account_deleting).
- Endgültig: neue Serverfunktion **account-purge** (stündlich per Zeitplan, Passwort im Vault). Löscht Fotos (beide Ablagen), Sprachnachrichten der gelöschten Gespräche und die Anmeldung; alles Verknüpfte verschwindet mit. Live getestet mit einem Wegwerf-Konto (gelöscht, nichts übrig). Aufruf ohne Passwort → abgelehnt (403).
- Nummern-Sperre (Entscheid: höchstens 2 Möglichkeiten): Bei einer Sperre speichert der Server nur einen unlesbaren Fingerabdruck der Nummer (HMAC, eigener Schlüssel im Vault) mit Zähler. 1 Sperre → Neuanmeldung möglich, vorher Seite «Wichtiger Hinweis – letzte Chance» mit «Verstanden». 2 Sperren → Nummer dauerhaft gesperrt («Diese Nummer ist für shayra gesperrt.»). Entsperren (Irrtum) zählt zurück. Normale Konten hinterlassen nichts.
- Migration 20261219100000_konto_loeschen.sql (live). DB 160/160 (neu: Test 190), Jest 431/431, Typprüfung ok. Bild: docs/design/vergleich/k1_konto_loeschen.png. Braucht neuen App-Bau.
- Neu: `node scripts/db.mjs test --only 190` testet nur eine Datei.

### Sicherheits-Check Konto löschen
- 1 Nur man selbst kann das eigene Konto löschen oder behalten; endgültig löschen kann nur der Server (Tests). Risiko gering.
- 2 Fingerabdrücke gesperrter Nummern: nicht zurückrechenbar ohne den Schlüssel im Vault; die App kann sie nicht lesen (Test). Muss in der Datenschutzerklärung stehen (Etappe 7: rechtliche Seiten). Risiko gering.
- 3 Daten bei Fremdanbietern bleiben nach dem Löschen: Veriff (Ausweisprüfung) und RevenueCat (Kaufverlauf) haben eigene Löschfristen. Vorschlag: in der Datenschutzerklärung nennen; bei Bedarf später automatisch dort Löschung anfragen. Risiko mittel (rechtlich), braucht deinen Entscheid.
- 4 Google Play verlangt zusätzlich einen Lösch-Link im Web. Vorschlag: zusammen mit den rechtlichen Seiten bauen. Risiko gering (nur für Android).
- Testkonten (10.12.2026): Omar ist jetzt Testkonto (sieht die 10 Test-Frauen). Siti, Hana und Fatima (Testprofile) zeigen Omar Interesse → sofortiges Match beim Testen. Aminas Konto wurde beim Testen aus Versehen gelöscht (Match/Chat mit Omar weg); zurück mit «Konto behalten» bis 09.01.2027.

## Rechtliche Seiten – Entwurf (10.12.2026)
- Deutsche Entwürfe: Datenschutzerklärung, Nutzungsbedingungen, Regeln von shayra., Impressum, Konto löschen (src/legal/de.ts). Anbieterin: UniCKat Aesthetics GmbH (Entscheid 10.12.2026).
- Platzhalter an einer Stelle (src/legal/company.ts): [ADRESSE FOLGT], [E-MAIL FOLGT] (UID CH-412.295.695 eingetragen). Vor dem Start LEGAL_FINAL = true setzen (Test prüft dann, dass keine Platzhalter mehr da sind).
- Offen in den AGB: [ZU PRÜFEN] Art. 406a ff. OR für Gold (Fachperson).
- Datenschutz nennt alle Dienstleister (Supabase Frankfurt, Sightengine, Veriff, Vonage, Expo, RevenueCat, Apple/Google), die 30-Tage-Löschung, den Fingerabdruck gesperrter Nummern und dass Veriff/RevenueCat eigene Fristen haben (Entscheid: so erwähnen).
- App: Profil → Bereich «Rechtliches» (4 Seiten); Gold-Seite und Registrierung verlinken AGB/Datenschutz; Warnung «letzte Chance» verlinkt die Regeln. Andere Sprachen zeigen vorerst die deutsche Fassung mit Hinweis; Übersetzungen nach der Prüfung.
- Web (ohne Anmeldung): /legal/privacy, /legal/terms, /legal/rules, /legal/imprint, /legal/delete (Lösch-Seite für Google Play). Muss vom Mac neu veröffentlicht werden.
- Jest 438/438, Typprüfung ok. Bild: docs/design/vergleich/r1_rechtliches.png.

### Sicherheits-Check rechtliche Seiten
- 1 Nur Text, keine neuen Daten oder Rechte. Risiko keins.
- 2 Texte sind Entwürfe ohne Rechtsprüfung. Risiko mittel (rechtlich); Vorschlag: vor dem Start von einer Fachperson prüfen lassen (SPEC).
- 3 Lösch-Anfrage per E-Mail ohne App: Identität muss geprüft werden (z. B. SMS-Code an die Nummer), sonst könnte jemand fremde Konten löschen lassen. Vorschlag: im Admin-Bereich (Etappe 7) eine Löschung nur nach Code-Bestätigung. Risiko mittel.

## Verwaltung (10.12.2026)
- Webseite **/admin** (nur Browser, nicht für Suchmaschinen): Anmeldung mit E-Mail + Passwort (mind. 12 Zeichen) + Code aus einer Authenticator-App (zweiter Schritt, beim ersten Mal per QR-Code einrichten).
- Nur Adressen in private.admin_emails dürfen ein E-Mail-Konto anlegen (Wächter auf auth.users; die Liste wird direkt in der Datenbank gepflegt, nie im Code). Jede Verwaltungs-Funktion prüft auf dem Server Admin + zweiten Schritt (aal2).
- Bereiche: **Meldungen** (Minderjährig/Geld zuerst, dann am häufigsten gemeldet; Profil mit scharfen Fotos, gemeldeter Chat; Kein Verstoss / Pausieren / Sperren), **Fotos prüfen** (Grenzfälle freigeben/ablehnen), **Konto suchen** (Nummer oder Vorname; pausieren, Pause aufheben, sperren, entsperren, Löschung einleiten), **Protokoll** (jede Aktion, auch jedes Lesen eines Chats).
- Sperren zählt für die Nummern-Regel; Entsperren zählt zurück. «Löschung einleiten» nutzt dieselbe Logik wie «Konto löschen» in der App (30 Tage, Person kann selbst «Konto behalten»).
- Neue Serverfunktion **admin-photos** (scharfe Fotos, Links 5 Min., nur vom Browser der erlaubten Seite, Rechte prüft die Datenbank mit dem Login der Person).
- Supabase-Anmeldung: E-Mail eingeschaltet (nur für die Verwaltung), Passwort mind. 12 Zeichen, Rücksprung nur auf /admin.
- Migration 20261220100000_verwaltung.sql (live). DB 162/162 (neu: Test 200), Jest 447/447. Bild: docs/design/vergleich/a1_verwaltung_login.png (Anmeldung; fremde Adresse abgelehnt). Webseite vom Mac neu veröffentlichen.
- Admin-E-Mail eingetragen (die Adresse des Supabase-Kontos; steht nur in der Datenbank, nicht im Code).
- 10.12.2026: Webseite veröffentlicht, Verwaltung eingerichtet (Konto, zweiter Schritt) und funktioniert.

### Sicherheits-Check Verwaltung
- 1 E-Mail-Anmeldung ist für das ganze Projekt eingeschaltet, aber fremde Adressen werden von der Datenbank abgelehnt (Test, live geprüft: kein Konto entstanden). Risiko gering.
- 2 Zugang nur mit Passwort UND Code vom Handy; App-Konten haben nie Zugang (Tests). Risiko gering.
- 3 Wer das Handy mit der Authenticator-App verliert, kommt nicht mehr hinein. Vorschlag: den Code auf einem zweiten Gerät einrichten oder den Schlüssel sicher aufbewahren; im Notfall setze ich den zweiten Schritt in der Datenbank zurück. Risiko mittel (Aussperren).
- 4 Supabase verschickt Bestätigungs-E-Mails ohne eigenen Mail-Dienst nur an Mitglieder des Supabase-Teams und nur wenige pro Stunde. Vorschlag: als Admin-Adresse die E-Mail des Supabase-Kontos nehmen; später eigenen Mail-Dienst (z. B. für support@). Risiko gering.
- 5 Die Verwaltung sieht Nummern, scharfe Fotos und gemeldete Chats. Jedes Lesen eines Chats steht im Protokoll; das Protokoll kann niemand ändern. Risiko gering.
- 6 Beim Bildschirmfoto: ein Wegwerf-Admin-Konto anzulegen wurde von der Sicherheitsprüfung abgelehnt (richtig so). Darum gibt es nur Bilder der Anmeldeseite; die Bereiche dahinter sind durch Tests geprüft.

## Daten herunterladen (10.12.2026)
- App: Profil → Rechtliches → **«Meine Daten herunterladen»** (Seite /my-data). Erklärt, was drin ist und was nicht; Knopf «Daten anfordern», danach «Herunterladen» (öffnet den Link im Browser; kein neues Zusatzteil in der App).
- Neue Serverfunktion **data-export**: fragt die Datenbank mit dem Login der Person (export_my_data), lädt die eigenen Fotos, baut eine ZIP-Datei (README.txt, data.json, photos/), legt sie privat im Speicher «exports/<id>/» ab und gibt einen Link zurück, der **1 Stunde** gilt.
- Enthalten: Konto (Nummer, Zustimmungen), Profil, private Angaben, Werte-Antworten, Fotos, gegebenes Interesse, Matches (nur Vorname), **nur eigene Nachrichten**, Blockierungen, eigene Meldungen, Empfehlungen, Abo, Verifizierungen. Nicht enthalten: fremde Nachrichten/Profile, IDs anderer Personen, wer mich gemeldet hat, interne Felder und Speicherpfade.
- **1 Anforderung pro Tag** (fehlgeschlagene zählen nicht). Datei wird nach **24 Stunden** gelöscht (stündliche Aufräum-Funktion); beim endgültigen Löschen eines Kontos wird auch der Export-Ordner geleert (account-purge v3).
- Datenschutzerklärung Abschnitt 7 ergänzt. Texte in 7 Sprachen.
- Migration 20261221100000_daten_export.sql (live). DB 163/163 (neu: Test 210), Jest 452/452, Typprüfung ok. Live geprüft mit Testkonto Omar: ZIP mit data.json und Foto, keine Speicherpfade drin; Tagessperre danach für Tests wieder freigegeben. Bild: docs/design/vergleich/daten-herunterladen.png.

### Sicherheits-Check Daten herunterladen
- 1 Wer den Download-Link hat, kann die Datei 1 Stunde lang laden (auch ohne Anmeldung). Der Link ist lang und zufällig und wird nur der Person angezeigt. Risiko gering; Vorschlag: so lassen.
- 2 Nur eigene Daten: die Datenbank liest nur Zeilen der angemeldeten Person; der Server nimmt nur Fotos aus dem eigenen Ordner (Tests). Risiko gering.
- 3 Sprachnachrichten: in data.json steht nur, dass es eine Sprachnachricht war (Dauer), die Tondatei selbst ist nicht in der ZIP. Vorschlag: später eigene Sprachnachrichten mit in die ZIP nehmen. Risiko gering (rechtlich: vollständige Kopie).
- 4 Missbrauch (viele Anfragen): höchstens 1 pro Tag und Person, Dateien höchstens 50 MB. Risiko gering.
- 5 Die Serverfunktion lässt jede Herkunft zu (die App hat keine), braucht aber immer ein gültiges Login. Risiko gering.
- 10.12.2026: Build 11 war noch mit altem Code gebaut (Zeile fehlte). Fehler behoben: auf dem iPhone erschien auf Rechtliches/Tazkiya/Verifizierung die Meldung «Expo Head: Add the handoff origin …». Seitentitel jetzt nur noch im Web (src/components/WebHead.tsx). Jest 454/454.
- 10.12.2026: Build 12 auf dem Handy getestet: «Meine Daten herunterladen» (ZIP, Tagessperre) und Datenschutz-Seite ohne Meldung funktionieren.

## Daten herunterladen: Sprachnachrichten (10.12.2026)
- ZIP enthält neu den Ordner **voice/** mit den eigenen Sprachnachrichten (Name: Datum_Zeit in UTC + «an-Vorname», z. B. voice/2026-12-08_14-30-05_an-Amina.m4a). data.json zeigt bei jeder Sprachnachricht den Dateinamen statt des Speicherorts.
- Nur eigene: die Datenbank liefert nur Nachrichten, die man selbst geschickt hat; der Server nimmt nur Dateien im Ordner <match>/<eigene id>/ mit Ton-Endung (Tests).
- Grenze 40 MB Sprachnachrichten (ca. 80–100), die neuesten zuerst; Rest in data.json als «nicht enthalten», Hinweis in README («Schreib uns»).
- Migration 20261222100000_export_sprachnachrichten.sql (live), data-export v2. DB 164/164, Jest 457/457, Typprüfung ok. Arabische/türkische Vornamen im Dateinamen geprüft (UTF-8 in der ZIP).
- App-Text «… auch Sprachnachrichten» (7 Sprachen) und Datenschutz Abschnitt 7 ergänzt; App-Text erst mit dem nächsten Build sichtbar, der Server-Teil gilt sofort.
- Kein Live-Test möglich (auf dem Server gibt es gerade keine Sprachnachrichten); Test auf dem Handy mit Omar (Tagessperre freigegeben).

### Sicherheits-Check Sprachnachrichten im Export
- 1 Fremde Sprachnachrichten: doppelt ausgeschlossen (Datenbank: nur eigene; Server: nur eigener Ordner). Risiko gering.
- 2 Ältere Sprachnachrichten über 40 MB fehlen in der ZIP. Vorschlag: auf Anfrage von Hand senden (steht in README und Datenschutz). Risiko gering.
- 3 Der Vorname der anderen Person steht im Dateinamen (wie schon in data.json). Risiko gering.
- 10.12.2026: Chat: bei abgelehntem Mikrofon steht unter der Meldung der Knopf «Einstellungen öffnen» (springt in die iPhone-Einstellungen von shayra; nur in der App, nicht im Web). 7 Sprachen. Jest 457/457.
- 10.12.2026: Fehler gefunden: im iPhone-Build fehlte der Mikrofon-Text (expo-image-picker mit «microphonePermission: false» hat den Text von expo-audio überschrieben) → iPhone fragte nie, Sprachnachrichten gingen auf dem iPhone nicht. Zeile entfernt; geprüft mit «expo config --type introspect»: NSMicrophoneUsageDescription ist wieder drin. Neuer Build nötig.

## Schnelle Updates (11.12.2026)
- expo-updates eingebaut (Entscheid der Gründerin: wegen Build-Limit 15/Monat im Gratis-Angebot). app.json: updates.url (u.expo.dev/<projectId>), Prüfung beim Start, runtimeVersion «fingerprint» (ändert sich automatisch, wenn sich der native Teil ändert → ein Update landet nie auf einem unpassenden Build). eas.json: Kanal «production».
- Wirkt erst ab dem nächsten Build. Danach: Änderungen ohne Build mit `eas update --channel production --environment production`; App 2x schliessen und öffnen.
- Hinweis expo-doctor: react-native 0.88.1 statt 0.88.2 (schon vorher so; beim nächsten Build mitnehmen).

### Sicherheits-Check schnelle Updates
- 1 Wer das Expo-Konto übernimmt, könnte fremden Code auf alle Handys schicken. Vorschlag: Expo-Konto mit Zwei-Faktor-Anmeldung schützen; später Code-Signierung der Updates. Risiko mittel.
- 2 Updates gehen nur an Builds mit gleichem Fingerabdruck des nativen Teils. Risiko gering.

## Verwarnen (11.12.2026)
- Verwaltung (/admin): Knopf **«Verwarnen»** bei Meldungen (die Meldung gilt dann als geprüft) und bei «Konto suchen». Grund wählen (Unpassende Nachrichten / Fotos / Unhöflich / Geld oder Kontaktdaten / Sonstiges) + kurzer Satz (bei «Sonstiges» Pflicht, max. 300 Zeichen). Anzeige beim Konto: «Verwarnungen 2 (1 noch nicht gelesen)», Liste im aufgeklappten Profil, Eintrag im Protokoll.
- App: neue Seite **/warning** «Verwarnung von shayra.» (Grund in der eigenen Sprache, Satz der Verwaltung wie geschrieben, Datum, Hinweis «bei weiteren Verstössen kann dein Konto gesperrt werden», Link zu den Regeln). Erscheint beim Öffnen und beim Zurückkehren in die App, bis «Verstanden» getippt ist; mehrere nacheinander. Ohne Verbindung blockiert die App nicht (nächstes Mal wieder).
- Zählt NICHT für die Nummern-Sperre. Person erfährt nicht, wer gemeldet oder verwarnt hat. Erhaltene Verwarnungen sind im Daten-Export (warnings_received).
- Migration 20261223100000_verwarnen.sql (live). DB 165/165 (neu: Test 220), Jest 461/461, Typprüfung ok. Live geprüft im Browser mit Omar (Test-Verwarnung direkt in der Datenbank angelegt, bestätigt, danach wieder gelöscht). Bild: docs/design/vergleich/verwarnen.png. Verwaltung selbst nicht fotografierbar (Anmeldung).
- Für dich: App-Teil kommt mit dem nächsten Build/Update; Verwaltung braucht eine neue Veröffentlichung der Webseite.

### Sicherheits-Check Verwarnen
- 1 Nur Verwaltung mit zweitem Schritt kann verwarnen; App-Konten und Besucher nicht (Tests). Risiko gering.
- 2 Der Satz der Verwaltung wird nicht übersetzt; die Person sieht ihn so, wie er geschrieben wurde. Vorschlag: kurz und einfach schreiben (Deutsch oder Englisch); der Grund selbst ist in ihrer Sprache. Risiko gering.
- 3 Der Satz wird als reiner Text gezeigt (keine Links/Formatierung). Risiko gering.
- 4 Ohne Internet kann man die Seite einmal umgehen; beim nächsten Öffnen kommt sie wieder. Risiko gering.
- 11.12.2026: «Verwarnung senden» ging bei der Gründerin nicht (nichts kam beim Server an; vermutlich kein Grund gewählt → Knopf still gesperrt, oder Safari-Rückfrage). Umgebaut: Knopf immer antippbar und dunkel, fehlender Grund/Satz als rote Meldung, Rückfrage «Ja, verwarnen / Zurück» direkt in der Seite statt Browser-Fenster. Mit Testdaten im Browser geprüft. Bild: docs/design/vergleich/verwarnen-verwaltung.png.

## Wali-Modus (11.12.2026)
- **Nur für Frauen.** Profil → «Wali (Familie)» (Seite /guardians): Regeln, Liste «Deine Walis (x von 2)», Beziehung wählen (Vater / Bruder / Onkel / Sohn / anderer Verwandter) → **Einladungs-Link** (7 Tage gültig, nur einmal) → Teilen. Entfernen bzw. Link löschen jederzeit, wirkt sofort.
- **Wali** öffnet den Link (Web oder App, Seite /wali): meldet sich mit **eigener Nummer** an (SMS-Code, **kein Heiratsprofil** – Nummern mit Profil werden abgelehnt), sieht dann «Hana lädt dich als Wali ein (Vater)» und bestätigt. Danach: Liste ihrer Chats → **nur lesen**, **nur Nachrichten ab Beitritt**, ausgeblendete Inhalte bleiben ausgeblendet, Sprachnachrichten abspielbar. «Nicht mehr Wali sein» und Abmelden. Startseite hat unten den Link «Ich bin Wali».
- **Chat:** Wenn eine Frau einen aktiven Wali hat, steht unter dem Namen im Chat-Kopf **«Wali liest mit»** – bei ihr und beim Gegenüber.
- Wali sieht keine Fotos und kein Profil, nur Vorname/Alter/Ort des Gegenübers und die Nachrichten. Höchstens 2 Walis (app_config max_guardians), Link-Dauer guardian_invite_days = 7. Daten-Export enthält «guardians».
- Migrationen 20261224100000_wali.sql + 20261224110000_wali_info_nur_angemeldet.sql (live). DB 167/167 (neu: Test 230), Jest 469/469 (neu: __tests__/wali.test.ts), Typprüfung ok.
- Live im Browser geprüft: Hana lädt ein → Testnummer 79 000 00 04 wird Wali → Hana schreibt Omar → Wali sieht genau diese Nachricht (die ältere Sprachnachricht nicht). Testdaten danach gelöscht. Bilder: docs/design/vergleich/wali-frau.png, wali-ansicht.png.
- Entscheidungen (änderbar): Nachrichten erst ab Beitritt; höchstens 2 Walis.
- Wali schlägt Profile vor: auf Wunsch der Gründerin vorerst NICHT (11.12.2026), vielleicht später.

### Sicherheits-Check Wali
- 1 **Problem:** Die Link-Prüfung war zuerst ohne Anmeldung erlaubt. **Risiko:** Projektregel verletzt (Test 090 schlug an); Erraten unmöglich (43 Zeichen Zufall). **Gemacht:** Prüfung nur noch mit Anmeldung; der Wali meldet sich zuerst an, sieht dann, wer einlädt, und bestätigt.
- 2 **Problem:** Der Schlüssel steht im Link hinter «#». **Risiko:** gering – wird nicht an Server geschickt, nur gehasht gespeichert, einmal gültig, 7 Tage. Wer den Link weiterleitet, gibt ihn weiter. **Vorschlag:** Frau schickt ihn nur direkt an den Wali (steht im Text).
- 3 **Problem:** Wali-Konten ohne Profil werden nie automatisch gelöscht. **Risiko:** gering (nur Nummer gespeichert). **Vorschlag:** später: Wali-Konto ohne aktive Verbindung nach 12 Monaten löschen.
- 4 **Problem:** Ein Wali könnte sich später selbst ein Heiratsprofil anlegen und bliebe Wali. **Risiko:** gering bis mittel (sieht weiter die Chats der Frau). **Gemacht (OK 11.12.):** beim Anlegen eines Profils enden seine Wali-Verbindungen sofort (Migration 20261225100000, Test 230).
- 5 **Problem:** Das Gegenüber erfährt nicht, *wer* mitliest, nur *dass* ein Wali mitliest. **Risiko:** keins – so gewollt (Privatsphäre der Familie).

## Startseite, wenn schon angemeldet (11.12.2026)
- Problem: Angemeldet als Omar führte «Ich bin eine Frau» in Omars Konto. Jetzt: **«Weiter als Omar»** + **«Abmelden / anderes Konto»** statt Frau/Mann. Texte in 7 Sprachen. Kommt als schnelles Update (kein Build). Bild: docs/design/vergleich/startseite-angemeldet.png.
- DB 168/168, Jest 469/469, Typprüfung ok.

## Echte Anmelde-SMS (11.12.2026)
- Supabase Auth schickt keine SMS mehr selbst, sondern ruft die Serverfunktion **sms-hook** auf («Send SMS Hook», mit Unterschrift geprüft). Die Funktion fragt zuerst die Datenbank (sms_login_check), dann geht die SMS über **Vonage** (Absender «shayra»). Schlüssel: VONAGE_API_KEY/SECRET (schon da), SEND_SMS_HOOK_SECRET (neu, nur bei Supabase gespeichert, nie angezeigt).
- Regeln vor jeder SMS: nur Länder aus `sms_login_prefixes` (wie Tazkiya, **ohne +1 USA/Kanada** – dort geht der Absender «shayra» nicht, bräuchte eine Vonage-Nummer); dauerhaft gesperrte Nummern (2 Sperren) bekommen keine SMS; höchstens **5 SMS pro Nummer und Stunde**; Notbremse **300 SMS pro Tag** für alle (`sms_login_daily_cap`). Gespeichert wird nur ein Fingerabdruck der Nummer, 2 Tage. Misslungener Versand zählt nicht.
- SMS-Sprache nach Vorwahl: DE/AT/CH Deutsch, FR/BE Französisch, TR Türkisch, Golfstaaten/Ägypten/Maghreb Arabisch, PK Urdu, ID Indonesisch, sonst Englisch. Text: «shayra: Dein Code ist 123456. Gib ihn niemandem weiter.»
- Testnummern gehen weiter ohne SMS (geprüft). Neue App-Meldung «SMS in dieses Land sind noch nicht möglich» (kommt mit dem nächsten schnellen Update; bis dahin zeigt die App «Bitte prüfe deine Handynummer»).
- Migration 20261226100000_sms_anmeldung.sql (live), Test 240. DB 169/169, Jest 474/474 (neu: __tests__/sms-hook.test.ts), Typprüfung ok.

### Sicherheits-Check Echte Anmelde-SMS
- 1 **Problem:** SMS kosten Geld; Betrüger lösen massenhaft SMS in teure Länder aus («SMS-Pumping»). **Risiko:** hoch ohne Schutz. **Gemacht:** Länderliste, 5/Stunde je Nummer, 60 s Abstand (Supabase), Tagesgrenze 300 (höchstens ca. 35 Fr./Tag).
- 2 **Problem:** Jemand ruft die Funktion direkt auf und schickt SMS mit eigenem Text. **Risiko:** keins – ohne gültige Unterschrift von Supabase lehnt sie ab (getestet), der Text ist fest.
- 3 **Problem:** Der Code steht kurz in der Funktion. **Risiko:** gering – wird nicht gespeichert und nicht geloggt.
- 4 **Problem:** Erreicht jemand die Tagesgrenze absichtlich, können sich echte Leute an dem Tag nicht anmelden. **Risiko:** mittel (erst bei vielen Nutzerinnen). **Vorschlag:** später Captcha vor dem SMS-Versand und Grenze je nach Wachstum anpassen.
- 5 **Problem:** Indien (+91) verlangt für SMS eine Anmeldung des Absenders (DLT); USA/Kanada brauchen eine eigene Nummer. **Risiko:** SMS kommen dort evtl. nicht an. **Vorschlag:** vor einem Start in diesen Ländern bei Vonage einrichten.

## «Andere Nummer verwenden» (11.12.2026)
- Echte SMS mit der Nummer der Gründerin erfolgreich getestet (Webseite).
- Wer die Nummer bestätigt, aber noch kein Profil hat (z. B. Wali-Nummer, Abbruch bei Schritt 3), hing bei «Schritt 3 von 3» fest. Jetzt: Link **«Andere Nummer verwenden»** auf Schritt 3 (meldet ab → Handynummer) und **«Abmelden / anderes Konto»** auf der Startseite auch in diesem Fall. 7 Sprachen. Schnelles Update. Bild: docs/design/vergleich/andere-nummer.png.
- Jest 474/474, Typprüfung ok.

## Firmen-E-Mail (11.12.2026)
- Kontakt in Datenschutz, Impressum und Löschweg: **support@unickataesthetics.ch** (src/legal/company.ts). Firmenadresse Seestrasse 7, 6354 Vitznau (eingetragen 12.12.2026). Stand-Datum der Texte nicht geändert (nur Platzhalter gefüllt, keine neue Zustimmung nötig).

## Glaubensangaben widerrufen (11.12.2026)
- Profil → Rechtliches → «Glaubensangaben»: zeigt, was dazugehört (Fragebogen; bei Frauen Kopftuch/Niqab), ob die Zustimmung gilt (mit Datum), Knopf «Zustimmung widerrufen» mit Bestätigung, danach «Wieder zustimmen».
- Widerruf: Datum wird gespeichert (`consents.withdrawn_at`), Antworten im Fragebogen und Kopftuch-Angabe werden sofort gelöscht. Konto, Matches und Chats bleiben; ohne Antworten keine % Übereinstimmung.
- Ohne Zustimmung sperrt die Datenbank selbst neue Antworten und die Kopftuch-Angabe (Trigger, Fehler `faith_consent_missing`); der Fragebogen zeigt einen Hinweis mit Link, der Profil-Assistent blendet Kopftuch aus.
- Datenschutzerklärung angepasst (Widerruf heisst nicht mehr «Konto löschen»; klar gesagt: andere sehen nur das Ergebnis in %). Datenexport enthält das Widerrufsdatum. 7 Sprachen.
- Tests: DB 250_glauben_widerruf (170/170), Jest `faith-consent.test.ts` (478/478). Bild: docs/design/vergleich/glauben-widerruf.png

### Sicherheits-Check Glaubensangaben
| Problem | Risiko | Vorschlag |
|---|---|---|
| Alte App-Versionen (ohne Update) kennen die Sperre nicht | Gering: die Datenbank lehnt Speichern trotzdem ab, die App zeigt nur einen Fehler | OTA-Update verteilen, nichts weiter nötig |
| Widerruf löscht sofort, kein Rückgängig | Gering: Bestätigungsschritt davor; Antworten lassen sich neu ausfüllen | So lassen |
| Bereits berechnete % in offenen Listen/Chats | Gering: werden beim nächsten Laden ohne Antworten neu berechnet (keine %) | So lassen |
| Kopftuch-Angabe war von Männern als Filter nutzbar | Jetzt auf der Seite offen erklärt; nach Widerruf sofort weg | So lassen |


## Fragebogen: Häkchen selbst setzen (11.12.2026)
- Bei «Ich wünsche mir bei meiner Partnerin» (Männer) / «… bei meinem Partner» (Frauen) ist am Anfang nichts angekreuzt; «Weiter» erst ab einem Häkchen. Hinweis «Wähle alles, was für dich passt.» 7 Sprachen. Gespeicherte Antworten bleiben.
- Jest 479/479. Bild: docs/design/vergleich/fragebogen-haekchen.png
- Sicherheits-Check: nur Anzeige geändert, Datenbank-Regeln unverändert (mind. 1 Häkchen wird weiter auch vom Server geprüft) – nichts zu tun.

## Profil-Assistent: Anmeldung abbrechen (11.12.2026)
- Neue Anmeldung: Zurück-Pfeil auf allen Schritten (Schritt 1 → Rückfrage abbrechen), Link «Anmeldung abbrechen» auf allen 6 Schritten → Rückfrage → abmelden, zurück zur Startseite. Eingaben bleiben gespeichert; mit derselben Nummer geht es weiter. Beim Bearbeiten eines fertigen Profils führt der Pfeil wie bisher zum Profil. 7 Sprachen.
- Jest 483/483 (`setup-nav.test.ts`). Bild: docs/design/vergleich/anmeldung-abbrechen.png
- Test-Nummer 41790000003 hat jetzt ein angefangenes Frauen-Profil (vor dem Start mit den anderen Testdaten löschen).
- Sicherheits-Check: nur Abmelden, keine neuen Datenzugriffe – nichts zu tun.

## RevenueCat / Abos eingerichtet (12.12.2026)
- App Store Connect (UniCKat Aesthetics GmbH): Abo-Gruppe «shayra. Gold» (ID 22694361), alle auf Stufe 1, keine Testphase, Mehrplatzlizenzen aus, Kundenbindungs-Nachricht «Mit Gold näher an deinem Glück».
  - ch.unickat.shayra.gold.1m (CHF 19.90), .3m (CHF 44.90), .12m (CHF 119); andere Länder vorerst Apple-Umrechnung.
- RevenueCat: App «shayra. (App Store)» mit In-App-Kauf-Schlüssel; Produkte an «gold»; Offering «default» mit $rc_monthly / $rc_three_month / $rc_annual.
- Öffentlicher App-Schlüssel (appl_…) in src/lib/purchases.ts.
- Offen: Vertrag für bezahlte Apps (Geschäftliches) aktiv? · Screenshot der Gold-Seite je Abo für die Prüfung · Preise je Markt (SPEC) in App Store Connect setzen · Abos mit der nächsten App-Version zur Prüfung schicken.

## 4 Wünsche + schönere Schrift (12.12.2026)
- **Rechtliches auf der Startseite:** Datenschutz, Nutzungsbedingungen, Regeln, Impressum, Wali (nur Frauen), Glaubensangaben, Meine Daten und «Konto löschen» sind jetzt auf der Startseite. Auf «Mein Profil» bleibt nur eine Zeile «Rechtliches, Daten & Konto», die zur Startseite führt (Apple will, dass «Konto löschen» leicht zu finden ist).
- **Foto kleiner:** Auf Vorschau und Match-Profil nimmt das Foto ⅓ der Höhe ein (220–340 px, `compactPhotoHeight`). Entdecken bleibt mit großem Foto.
- **«shayra. Gold»** mit Punkt in allen 7 Sprachen.
- **Gold-Seite:** zeigt die 3 Abos (1/3/12 Monate) mit Richtpreisen pro Markt (`GUIDE_PRICES`), solange der Store noch nichts liefert. Knopf ist grau («Bald verfügbar»). Echte Preise kommen später aus dem App Store.
- **Arabisch/Urdu:** Noto Naskh Arabic (AR) und Noto Nastaliq Urdu (UR), mehr Zeilenabstand.
- **Nachbesserung:** In gemischten Zeilen (z. B. «Köln, ألمانيا», «Elif» im Knopf, «CHF 14.97») bekommen nur die arabischen Buchstaben die neue Schrift. Lateinische Buchstaben und Zahlen sehen in allen 7 Sprachen gleich aus (`splitScript`). Bild: etappe6-latein-gleich.png `AppText` ersetzt `Text`/`TextInput` in 43 Dateien; die Schrift wird nur bei arabischer Schrift geladen.
- Tests: 495/495 grün, tsc OK. Bilder: docs/design/vergleich/etappe6-*.png

**Sicherheitscheck**
- Problem: Richtpreise in der App können von den echten Store-Preisen abweichen. Risiko: Verwirrung. Vorschlag: Sobald Store-Pakete kommen, zeigt die App nur noch Store-Preise (ist so gebaut).
- Problem: Schrift-Pakete sind neu. Risiko: klein, offizielle Google Fonts von Expo. Vorschlag: keiner nötig.
- Keine DB-Änderung, keine neuen Schlüssel.

## Hilfen fürs Kennenlernen (12.12.2026)
- **Darin seid ihr euch einig:** Karte mit bis zu 3 Gemeinsamkeiten auf dem Match-Profil und im leeren Chat. Nur Angaben, die im Profil sowieso sichtbar sind (Heiratszeitpunkt, Sprachen, Wohnland, Nationalität, Umzug) und die «Gemeinsam»-Themen, die es schon gab. Keine einzelnen Glaubensantworten.
- **Gesprächsstarter:** Solange ich im Chat noch nichts geschrieben habe, zeigt die App 3 Fragen zum Antippen (passend zu den Gemeinsamkeiten zuerst). Antippen setzt «Salam Name! + Frage» ins Textfeld, man kann es noch ändern. Auf Arabisch mit er/sie-Form.
- **Fragen vor der Nikah:** 12 Themen (Glaube, Familie, Kinder, Wohnort, Geld und Mahr, Beruf, Haushalt, Streit, Gesundheit, Vergangenheit, Alltag, Hochzeit). Jede Person hakt selbst ab, beide sehen beide Häkchen und den Fortschritt. Leiste oben im Chat und Karte auf dem Match-Profil. Bei beendetem Gespräch nur lesen.
  - DB: Tabelle nikah_topics nur über get_nikah_topics / set_nikah_topic (nur die zwei im Match, nicht bei Blockierung, ändern nur bei aktivem Gespräch). Im Daten-Export enthalten.
- **Schalter:** app_config «features» {common_ground, starters, nikah_guide} – jede Hilfe ohne neue App-Version ausschaltbar.
- **Bewertungs-Bitte:** braucht ein neues Paket mit Handy-Code → kommt mit dem nächsten Build (Etappe 8).
- Tests: App 519/519, DB 171/171. Bilder: hilfen-frau.png, hilfen-mann-arabisch.png.
- Testdaten: Match Elif (09) ↔ Omar (12) angelegt (vor dem Start mit den Testdaten löschen).

**Sicherheitscheck**
| Problem | Risiko | Vorschlag |
| --- | --- | --- |
| Häkchen zeigen, worüber zwei Personen gesprochen haben | Gering: nur die zwei sehen es, kein Inhalt | So lassen |
| Wali sieht die Häkchen nicht | Keins (bewusst); Wali liest den Chat | Falls gewünscht später für Wali lesbar machen |
| Gemeinsamkeiten könnten Glaubensangaben verraten | Keins: nur schon sichtbare Profilangaben | So lassen |

## Etappe 8 – Store-Check (12.12.2026)
- Bericht: docs/store/store-check.md (Apple-Regeln Punkt für Punkt, App-Privacy-Liste, Review-Notiz-Entwurf).
- Sofort behoben (per Update): Anzeige «Supabase: Verbindung OK» nur noch in der Entwicklung; «Hilfe & Kontakt» (E-Mail) auf der Startseite.
- Offen: Demo-Konto Mann (+41 79 000 00 04), Testnummern verlängern, Moderation 24 h klären, App Privacy ausfüllen, EULA-Link, beim nächsten Build supportsTablet false + Berechtigungstexte in 7 Sprachen + Bewertungs-Bitte.
- Sicherheitscheck: keine neuen Daten, keine neuen Rechte. Kontakt-E-Mail ist öffentlich (freigegeben).
- Demo-Konto Mann für Apple: Karim, +41 79 000 00 04 (Code 123456), vollständig, 2 gezeichnete Fotos (freigegeben), 10 Antworten; Match mit Amina (…02) zum Testen von Chat und «Fragen vor der Nikah». Vor dem Start löschen (wie alle Testdaten).
- Store-Texte in 7 Sprachen: docs/store/store-texte.md (Name, Untertitel, Werbetext, Stichwörter, Kurzbeschreibung Google, Beschreibung mit Abo-Hinweis und Links zu AGB/Datenschutz; alle Längen geprüft).

## Google Play Console (12.12.2026)
- Entwicklerkonto als Organisation erstellt (Login: Firmen-Google-Konto, nicht privat), Entwicklername «UniCKat Aesthetics GmbH», Gebühr bezahlt. Ausweis-/D-U-N-S-Prüfung durch Google kann einige Tage dauern.
- Versehentlich gestartete Google-Workspace-Testversion gekündigt (keine Zahlungsmethode, keine DNS-Änderung).
- Prüfung pausiert: Handelsregisterauszug bestellt (wartet auf Post). Danach weiter mit: Identität, Händlerstatus (Händlerkonto, öffentlich nur Firmen-Kontakt), Website unickataesthetics.ch über Search Console (URL-Präfix; MX nie anfassen), Telefon.
- Offen Android: App in der Play Console anlegen, Firebase (Push), Gold-Abos bei Google + RevenueCat, erster Android-Test-Build, Datensicherheit-Formular.

## App-Store-Bilder (12.12.2026)
- Je 6 Bilder 1320×2868 in de/en/ar unter `docs/store/screenshots/` (Entwurf, wartet auf Freigabe).
- Demo-Konto Amina (…02): Löschung von Cigdem getestet, «Konto behalten» → aktiv. Match Amina–Karim neu angelegt (3b4d0e25-…), weil Löschen Matches entfernt. Vor der Apple-Prüfung Amina NICHT mehr löschen.
- Behoben: Zählzeile in Entdecken mit Einzahl («1 Mann aktiv · 1 passt zu deinem Filter») in 7 Sprachen, Arabisch/Urdu mit Geschlecht. Test __tests__/counts-line.test.ts. Per OTA-Update.
- Schalter (Switch) auf Arabisch: nur in der Web-Vorschau verschoben, auf dem iPhone richtig (geprüft von Cigdem). Später für Web beheben (niedrige Priorität).
- Store-Bilder neu mit KI-Fotos (von Cigdem erstellt, alle KI) bei Omar, Fatima, Yusuf, Elif, Amina, Karim (…04); Hinweis «Beispielprofile» auf jedem Bild. Überschriften von Cigdem freigegeben.
- Store-Bilder: Yusuf statt Omar (Wunsch Cigdem). Yusuf: Geburtsdatum 1996, Nationalität BA, Heirat in 6 Monaten (Testdaten). Neue Test-Matches Elif–Yusuf, Fatima–Yusuf.
- Yusufs Test-Antworten im Werte-Fragebogen an Elif angepasst → 94 % Übereinstimmung auf den Store-Bildern.
- Zusätzliches Store-Bild für Männer: Yusuf sieht Leyla (…02, KI-Foto, 27 J., Match f08b57ea-…, 85 %). Jetzt 7 Bilder pro Sprache.
- Später: Foto-Ausschnitt so wählen, dass Gesichter nie abgeschnitten werden (Leyla-Problem bei hohen Fotos).

## Nächster TestFlight-Build vorbereitet (12.12.2026)
- **Nur iPhone** (`supportsTablet: false`) – kein iPad-Bildschirmfoto für den Store nötig.
- **Erlaubnis-Fragen in 7 Sprachen** (Fotos, Mikrofon): `locales/*.json` + `CFBundleAllowMixedLocalizations`.
- **Bewertungs-Bitte** (`src/lib/review.ts`): nach einem neuen Match, wenn die Feier-Ansicht zu ist;
  höchstens alle 120 Tage und 3-mal pro Jahr. Schalter `review_prompt` in app_config. In TestFlight zeigt Apple sie nie.
- **Bildschirmfoto-Hinweis**: Macht jemand im Chat oder auf dem Match-Profil ein Bildschirmfoto,
  sehen beide eine Zeile im Chat («Du hast …» / «Elif hat …»). Tabelle `screenshot_events`, nur über
  `note_screenshot` / `get_screenshot_events` (nur die zwei im Match), höchstens 1 Eintrag pro Minute.
  Steht auch im Daten-Export. Schalter `screenshot_notice` (an).
- **Aufnahme-Sperre**: Schalter `block_capture` (aus). Achtung: Das iPhone sperrt Bildschirmfotos und
  Bildschirm-Aufnahmen nur **zusammen** – «nur Aufnahmen sperren» gibt es bei Apple nicht.
  **Entscheid (12.12.):** nur Hinweis, keine Sperre – damit man Belästigung im Chat als Beweis festhalten kann.
- **Gesichter nicht abschneiden**: Fotos werden wie bisher mittig zugeschnitten. Nur wenn dabei
  der Kopf (oder das Kinn) abgeschnitten würde, rückt das Bild gerade so weit wie nötig
  (`src/lib/focusCrop.ts`, `FocusImage`). Die Lage des Gesichts kommt von der Bildprüfung
  (Sightengine) und steht in `photos.face_top / face_bottom`; ältere Fotos werden von der
  stündlichen Nachprüfung einmal nachgetragen (`face_checked_at`). Ohne Angabe: mittig.
  Vergleich: `docs/design/vergleich/foto-ausschnitt.png`. Kommt per Update (kein Build nötig).
- Tests: jest 543/543, DB 174/174 (neu: 270_bildschirmfoto, 280_gesicht_position).
- **Wichtig:** app.json und neue Bausteine geändert → OTA-Updates erreichen den alten Build nicht mehr.
  Neuer Build nötig: `eas build -p ios --profile production`, dann `eas submit`.
- Sicherheits-Check: keine neuen Geheimnisse; neue Tabelle ohne direkten Zugriff, nur über geprüfte Funktionen.
  Grenze: Ein Foto mit einem zweiten Handy kann keine App verhindern.

## Absturz: Profil → «Nachricht schreiben» (13.12.2026)
- Weg: Chat → Kopfzeile (Profil) → «Nachricht schreiben» öffnete einen **zweiten** Chat derselben Person
  übereinander → zwei Sprachaufnahme-Bausteine gleichzeitig → Absturz auf dem iPhone (im Web kein Fehler).
- Behoben: Kommt man aus dem Chat (`from=chat`), führt der Knopf zurück in denselben Chat. Per Update (OTA).

## App Store Connect (13.12.2026)
- App-Datenschutz ausgefüllt und veröffentlicht (14 Datentypen, kein Tracking), Datenschutz-URL eingetragen.
- Datenschutzerklärung: Bildschirmfoto-Hinweis ergänzt, Entwurf-Hinweis entfernt (`LEGAL_FINAL = true`), Stand 13.12.2026. Nur Deutsch; andere Sprachen zeigen «Übersetzung folgt».
- Meldungen: **Cigdem prüft innert 24 h** über die Verwaltungs-Seite. Offen: Benachrichtigung bei neuer Meldung (gibt es noch nicht).
- Informationen zur App-Prüfung eingetragen und gesichert (Demo-Login Amina, Kontakt, englische Notiz). Noch nicht eingereicht: wartet auf Bankkonto und Screenshots.
- Store-Bilder hochgeladen (6,3″, 1206×2622): Deutsch = Mix ab Deutsch, Englisch = Mix ab Englisch, je 7 Bilder (de/en/ar gemischt). Arabisch vor dem Einreichen noch muttersprachlich prüfen.
- Offene Wartepunkte stehen in `docs/todo-wartend.md`.

## Absturz-Meldungen mit Sentry (13.12.2026)
- Sentry-Konto «UniCKat Aesthetics GmbH», Speicherort **EU (Frankfurt)**, Projekt «shayra» (React Native). Gratis-Plan.
- Eingebaut: `@sentry/react-native` (Expo-Plugin in app.json, metro.config.js, `src/lib/sentry.ts`, `Sentry.wrap` im Root-Layout, Bildschirm-Namen über Expo Router).
- Datenschutz: keine Personendaten (`sendDefaultPii: false`), **kein Session Replay** (Entscheid Cigdem), keine Bildschirmfotos, keine Konsolen-Texte, Adressen ohne Abfrage-Teil, Telefonnummern/E-Mails/Tokens im Text ersetzt. In Sentry zusätzlich: IP-Adressen nicht speichern, Daten-Scrubber an. Leistungsmessung 10 %.
- Test: Fehler aus der Web-Vorschau kam an (SHAYRA-1, Zahl im Text als «[nummer]» ersetzt → Filter wirkt), danach erledigt; Test-Seite wieder gelöscht.
- Geheimer Schlüssel `SENTRY_AUTH_TOKEN` (nur Upload-Rechte, «eas-build») direkt als Expo-Variable (production + preview, sensitive) gespeichert – nie im Chat oder Code. Damit lädt der Build die Code-Karten hoch (lesbare Fehlerzeilen).
- Datenschutzerklärung: Sentry bei den Dienstleistern ergänzt. App-Datenschutz in App Store Connect: Crash-Daten + Leistungsdaten (nicht verknüpft, kein Tracking) eingetragen und veröffentlicht (14.12.), jetzt 16 Datentypen.
- **Braucht neuen Build** (neuer nativer Baustein; per Update nicht möglich). Gratis-Builds für Dezember aufgebraucht → Build ab 01.01.2027. Bis dahin keine OTA-Updates aus diesem Stand.
- Später: Code-Karten auch bei OTA-Updates hochladen (`eas env:exec production 'npx @sentry/expo-upload-sourcemaps dist'` nach `eas update`).
- Webseite mit Sentry und neuer Datenschutzerklärung veröffentlicht (13.12., shasha.expo.app).
- Jest 550/550, tsc sauber.
- Sicherheits-Check:
  | Problem | Risiko | Vorschlag |
  | --- | --- | --- |
  | Fehlertexte könnten Personendaten enthalten | Gering: Filter ersetzt Nummern/E-Mails/Tokens, Sentry-Scrubber zusätzlich | So lassen; bei neuen Fehlermeldungen keine Namen in Texte schreiben |
  | DSN steht in der App | Keins: öffentlich gedacht; jemand könnte höchstens falsche Fehler schicken | Bei Missbrauch in Sentry Rate-Limit setzen |
  | Sentry-Anmeldung in der Arbeitsumgebung von Claude | Gering: nur in dieser Umgebung, nicht im Projekt | Nach der Einrichtung in Sentry unter Settings → Auth Tokens widerrufbar |

## Wohnort passend zum Land + Gold-Knopf auf Entdecken (13.12.2026)

**Was neu ist**
- Wohnort wird aus einer Städteliste gewählt, die zum Wohnland passt (Andorra + Zürich geht nicht mehr).
  Liste: GeoNames (CC BY 4.0, im Impressum genannt), nur Städte ab 15'000 Einwohnern, dazu Haupt- und
  Provinzstädte und je Land die 5 grössten Orte. Keine Dörfer, keine Stadtteile. 33'041 Städte (Schweiz: 80).
- Suche: nur im gewählten Land, nur am Wortanfang, ohne Akzente («zurich» findet «Zürich»), höchstens 20 Treffer.
- Wohnland ändern löscht den Wohnort, man muss neu wählen. Alte, frei getippte Orte: Hinweis «bitte neu wählen».
- Entdecken: unter «Gerade keine passenden Profile» steht statt «Filter» der Knopf «shayra. Gold».
  Wer Gold hat, sieht dort nichts.
- Nikah-Fragen unverändert (wie gewünscht).

**Server-Regel**: Wohnort muss in der Liste und im Wohnland liegen (Trigger `profiles_check_city`).
Seit 13.12.2026 eingeschaltet (Migration 20261231130000), nachdem das OTA-Update draussen war.


**Tests**: jest 555/555, Datenbank 176/176 (neu: 290_orte.sql), tsc sauber. Vergleichsbild: docs/vergleich-orte-gold.png.

**Sicherheits-Check**
| Problem | Risiko | Vorschlag / Stand |
|---|---|---|
| Ortsliste direkt lesbar? | niedrig | Tabelle für App gesperrt, nur Suche (Login nötig, max. 20 Treffer) – erledigt |
| Suche mit `%`/`_` missbrauchen | niedrig | Zeichen werden entschärft, 2–60 Zeichen – erledigt |
| Falscher Ort per direktem Aufruf | mittel | Server-Regel eingeschaltet – erledigt |
| Viele Suchanfragen | niedrig | kleine Abfrage pro Land, 250 ms Pause in der App; bei Bedarf Bremse im Server |

## Profil bearbeiten → danach zurück zum Profil (13.12.2026)
- Wer ein fertiges Profil bearbeitet und am Ende «Profil speichern» drückt, landet wieder auf «Mein Profil» (vorher: Entdecken).
- Neu Angemeldete: wie bisher Fragebogen bzw. Entdecken.
- Regel in `src/lib/setupNav.ts` (`setupDone`), Tests in `__tests__/setup-nav.test.ts`. jest 557/557, in der Vorschau geprüft.
- Sicherheit: nur Navigation, keine Daten- oder Rechte-Änderung.

## Zähler für neue Matches/Nachrichten grün (13.12.2026)
- Zahl am Tab «Matches» und Zahl neben jedem Gespräch: grün (#1E7F46, Kontrast zur weissen Zahl 5:1) statt rot.
- Rot bleibt für Interesse-Herz, Löschen, Aufnahme. Das rote Zeichen am App-Symbol auf dem Home-Bildschirm färbt iOS selbst (nicht änderbar).
- Bild: docs/vergleich-zaehler-gruen.png. jest 557/557, tsc sauber. Sicherheit: nur Farbe.

## Tipp-Anzeige im Chat (13.12.2026)
- Schreibt das Gegenüber, erscheint im Chat eine graue Blase mit drei animierten Punkten (dort, wo die nächste Nachricht kommt). Verschwindet nach ~4,5 s ohne Tippen, beim Senden oder wenn die Nachricht ankommt.
- Technik: Supabase Realtime Broadcast, privater Kanal `typing:<match-id>`, höchstens 1 Signal pro 2 s. Kein Text, nichts gespeichert.
- Vorlesefunktion (VoiceOver): «Elif schreibt …» in 7 Sprachen (Arabisch/Urdu nach Geschlecht). Bei «Bewegung reduzieren» stehen die Punkte still.
- Wali sieht die Anzeige nicht.
- Tests: jest 561/561 (`__tests__/typing.test.ts`), Datenbank 177/177 (`300_tippen.sql`), in der Vorschau mit zwei Fenstern (Elif tippt, Yusuf sieht Punkte). Bild: docs/vergleich-tippen.png.

**Sicherheits-Check**
| Problem | Risiko | Vorschlag / Stand |
|---|---|---|
| Fremde hören Tipp-Signale mit | mittel | Regel auf realtime.messages: nur die zwei im aktiven Match (gleiche Prüfung wie Nachrichten lesen) – erledigt, getestet |
| Gefälschte Signale im eigenen Chat | niedrig | App nimmt nur Signale mit der ID des Gegenübers an; mehr als «tippt ja/nein» geht nicht |
| Viele Signale (Kosten) | niedrig | höchstens 1 pro 2 s, nur bei offenem Chat |

## Gold: «Rückgängig» auf Entdecken (13.12.2026)
- Nach «Überspringen» erscheint ein Knopf «↶» (neben Überspringen) bzw. «Rückgängig» (wenn keine Karte mehr da ist).
- Mit Gold: holt den zuletzt übersprungenen Vorschlag von heute zurück (Karte erscheint wieder). Ohne Gold: öffnet die Gold-Seite.
- Server `undo_last_skip()`: nur Gold, nur heutige Vorschläge, nur der letzte Schritt, nur wenn er ein Überspringen war (Interesse wird nie zurückgenommen), nicht bei Blockierung/gesperrtem Konto.
- Übersprungene kommen ohnehin nach 30 Tagen von selbst wieder.
- Tests: jest 562/562, Datenbank 178/178 (`310_rueckgaengig.sql`), Vorschau gratis und Gold geprüft. Bild: docs/vergleich-rueckgaengig.png.
- Sicherheits-Check: nur eigene Überspringen-Einträge von heute, nur mit Gold (Server prüft), keine fremden Daten – nichts offen.

## Anrufe: Ton und Video (Zweig etappe-7/anrufe, 13.12.2026)
- Entscheidung Gründerin: Anrufe für alle mit Match; gratis 30 Min./Tag, Gold 60 Min./Tag (Ton + Video zusammen). Es gilt die kürzere Restzeit der beiden. Nichts wird aufgezeichnet.
- Anbieter: Stream (Video). Geheimer Schlüssel nur in Supabase-Secrets; die App bekommt vom Server nur einen kurz gültigen Schlüssel (2 Std.), und nur wer ein aktives Match hat.
- Server: Tabelle `calls`, `start_call` / `answer_call` / `end_call` / `get_call_minutes`, Schalter in `app_config` (calls_enabled, video_enabled, Minuten, max. 20 Anrufe/Std.). Edge Function `call-token` legt den Anruf bei Stream an: genau 2 Mitglieder, Höchstdauer, Video nur bei Videoanruf, keine Aufnahme/Transkription/Bildschirmteilen.
- App (nur iPhone, braucht neuen Build): Telefon- und Kamera-Knopf oben im Chat (nur bei aktivem Match), Anruf-Bildschirm (Annehmen/Ablehnen, Stumm, Kamera an/aus, Kamera wechseln, Auflegen), Restzeit als Uhr, Hinweis 2 Min. vor Ende, legt bei 0 von selbst auf. Klingeln kommt, solange die App offen ist (gesperrtes iPhone = späterer Schritt mit VoIP-Push).
- Profil: Schalter «Anrufe erlauben». 7 Sprachen. Web zeigt «nur in der iPhone-App».
- Tests: jest 577/577, Datenbank 180/180 (`320_anrufe.sql`), call-token 5/5, Live-Probe der Function (Anruf anlegen, fremder Anruf → 403). iOS- und Web-Export ok, Prebuild ok (Mikrofon/Kamera-Texte, Hintergrund-Audio).
- Offen: Stream-Dashboard Rechte einschränken; neuer iOS-Build; Datenschutzerklärung + App Privacy (Stream als Dienstleister); Anruf-Einträge im Chat; VoIP-Push.
- Korrektur (Test auf dem Handy): Videoanruf stürzte ab (Stream-Bild-Baustein ohne StreamVideo-Hülle) → behoben, dazu Schutz: ein Fehler im Anruf beendet nur den Anruf, nie die App. Neuer Knopf «Lautsprecher» (Sprachanruf startet am Ohr, Video mit Lautsprecher). Per Update (OTA) für Build 23.
- Entscheid Gründerin (ja): Blockieren, Gespräch beenden, Pause, Sperre oder Löschen beendet laufende/klingelnde Anrufe sofort (Server-Trigger, beide Apps legen live auf). Wali sieht Anrufe als Eintrag («Videoanruf · 12 Min.» / «nicht angenommen», wer angerufen hat) ab seinem Beitritt, nie Inhalt; im Chat erscheinen dieselben Einträge, solange ein Wali mitliest. Tests: jest 579/579, Datenbank 181/181 (`330_anrufe_ende_wali.sql`).

## Rote Zahl auf dem App-Symbol (13.12.2026)
- Gleiche Zahl wie im Tab «Matches» (ungelesene Nachrichten + neue Matches). Farbe Rot bestimmt Apple (nicht änderbar).
- Bei jeder Mitteilung schickt die Serverfunktion «push» die aktuelle Zahl mit (`push_badge`, nur Server-Schlüssel); in der App wird sie beim Lesen sofort angepasst, nach dem Abmelden 0.
- Tests: jest 581/581, Datenbank 182/182 (`340_app_symbol_zahl.sql`). Function push v27 live. App-Teil per OTA.

## Gold-Knopf auch bei Frauen + Datenschutzerklärung (13.12.2026)
- Entdecken: Gold-Knopf jetzt auch, wenn die Karten für heute durch sind (nicht nur bei leerer Liste) – für Frauen und Männer gleich. Regel der Gründerin: was beim Mann geändert wird, gilt auch bei der Frau.
- Datenschutzerklärung (de): Anrufe (Metadaten, nie Ton/Bild gespeichert), Stream als Dienstleister, Wali (liest Chats ab Beitritt inkl. Sprachnachrichten und Anruf-Einträge; Nummer des Wali) – der Wali fehlte bisher ganz.
- Daten-Export: neue Liste «calls» (mit wem, Art, Status, Dauer).
- App Privacy: keine Änderung nötig – Apple zählt Daten, die nur in Echtzeit übertragen und nicht gespeichert werden (Ton/Bild der Anrufe), nicht als «gesammelt». Sprachnachrichten (Audiodaten) sind schon angegeben.

## Anrufe auf zwei echten iPhones getestet (14.12.2026)
- Build 23 + OTA, 2. iPhone per TestFlight (Yusuf ↔ Leyla). Bestanden: Klingeln (App offen), Audio, Video, Lautsprecher an/aus, Ablehnen → «Anruf abgelehnt», nicht abnehmen → nach 35 s «Keine Antwort».
- Nicht auf dem Handy getestet, aber durch Datenbank-Tests abgedeckt: Blockieren/Gespräch beenden legt auf (`330_anrufe_ende_wali.sql`), Anruf-Einträge beim Wali.
- Hinweis Testnummern: pro Nummer nur 1 Code-Anforderung pro Minute (Supabase `sms_max_frequency` 60 s) → sonst «Zu viele Versuche».
- Externe TestFlight-Gruppe «Tester» zur Beta-Prüfung eingereicht (für öffentlichen Link).
- Offen: VoIP-Push (Klingeln bei geschlossener App), Stream auf Prod-Modus vor Start.

## Klingelton, Freiton, «Verbinde …» (14.12.2026)
- Angerufene: eigener Klingelton (sanfter Dreiklang, selbst erzeugt: `scripts/make-call-sounds.mjs`) in Schleife + Vibration alle 2 s; Lautlos-Schalter gilt (dann nur Vibration).
- Anrufer: leiser Freiton 425 Hz (1 s an / 4 s aus) über die Anruf-Tonleitung, bis die andere Seite verbunden ist.
- Die Ton-Player halten die Audio-Sitzung offen (keepAudioSessionActive) und werden erst nach Anrufende freigegeben, damit der laufende Anruf nie stumm wird.
- Text: Wer angenommen hat, sieht «Verbinde …» statt «Klingelt bei …» (7 Sprachen).
- Tests: jest 586/586, tsc ok, iOS-Export ok, Fingerprint unverändert c180… → per OTA.
- Auf zwei iPhones getestet (OTA): Klingelton, Vibration, Freiton, «Verbinde …» – alles ok.
- Sicherheits-Check: keine neuen Daten, keine Rechte, keine Netzwerkaufrufe; Töne lokal in der App.

## Klingeln bei geschlossener App (VoIP, Zweig etappe-7/anrufe, 14.12.2026) – braucht Build 24
- Entscheid Gründerin: Sperrbildschirm zeigt Vornamen + «shayra.»; shayra.-Anrufe NICHT in der iPhone-Anrufliste (callsHistory false).
- Technik (Stream, kein neuer Anbieter): `@stream-io/react-native-callingx` 0.13.0 (CallKit) + Plugin-Option `ringing: true` (Hintergrund-Modi voip/remote-notification, VoIP-Registrierung im AppDelegate). Einstieg `index.js` ruft `setupCallPush()` ausserhalb von React (App kann bei Anruf nur im Hintergrund starten).
- Firebase (von callingx nur für Android verlangt) wird per `react-native.config.js` NICHT eingebaut (Autolinking-Prüfung: keine Firebase-Pods).
- Push-Anbieter im Stream-Dashboard: Name `shayra-voip` (APNs-Schlüssel .p8 lädt die Gründerin selbst hoch).
- Annehmen auf der iPhone-Anzeige: Stream tritt bei; vorher meldet `onBeforeCallJoin` es unserer Datenbank (`answer_call`, genau einmal – `answerOnce`); scheitert das (z. B. keine Minuten), wird nicht beigetreten und der Anruf beendet. Danach öffnet sich unser Anruf-Bildschirm («attached»).
- Ablehnen auf der iPhone-Anzeige: Stream meldet `call.rejected` an den Anrufer → `call_declined` (neue Funktion, nur Anrufer, nur klingelnd) → «Anruf abgelehnt».
- Anrufer legt vor dem Verbinden auf / niemand nimmt ab: `reject('cancel'|'timeout')` bei Stream → iPhone-Anzeige der anderen Seite hört sofort auf.
- Ausfallsicherung: zeigt das iPhone nach 3 s keine Anrufanzeige (z. B. Push noch nicht eingerichtet), klingelt es wie bisher in der App.
- Abmelden: VoIP-Gerät wird bei Stream entfernt (`forgetCallDevice`).
- Datenschutzerklärung (de): Anruf-Mitteilung über Apple-Push mit Vorname + Art; nicht in der iPhone-Anrufliste.
- Tests: jest 595/595 (`callPush.test.ts`), Datenbank 183/183 (`350_anruf_abgelehnt.sql`), tsc ok, iOS- und Web-Export ok, Prebuild ok (UIBackgroundModes audio, voip, fetch, processing, remote-notification; aps-environment).
- Offen/bekannt: Wird ein klingelnder Anruf serverseitig beendet (Blockieren/Pause während es klingelt), läuft die iPhone-Anzeige bis zum Zeitlimit (35 s) weiter – Annehmen schlägt dann fehl. Später: Stream per Server informieren.
- 14.12.2026 Build 24 auf beiden iPhones. Erster Schlüssel war «Sandbox» → Apple lehnte ab (403 BadEnvironmentKeyInToken, sichtbar in Stream: Video → Logs → Push). Neuer APNs-Schlüssel «Sandbox & Production»/«Production», bei Stream ausgetauscht (Anbieter-Name gleich). Test A (App geschlossen, Audio) klingelt ✔. Hinweis für später: APNs-Schlüssel für Stream immer mit Production.
- Tests auf dem Handy (Build 24) alle bestanden: A App geschlossen ✔, B gesperrt + Video (annehmen, entsperren, Bild) ✔, C Ablehnen (gesperrt: Seitentaste 2×; entsperrt) → «Anruf abgelehnt» ✔, D Anrufer legt vorher auf → Klingeln stoppt sofort ✔, E App offen: nur iPhone-Klingelton (kein doppelter Ton), nach Annehmen unser Bildschirm ✔. Sprachanruf zeigt Anfangsbuchstaben (gewollt).

- Entscheid Gründerin (14.12.2026): Altersfreigabe im App Store **18+** (nicht 17+). In der App gilt 18+ schon (Registrierung prüft Geburtsdatum).

## Google Play Console eingerichtet (15.12.2026)
- Organisationskonto «UniCKat Aesthetics GmbH» (kein 12-Tester/14-Tage-Zwang).
- Website unickataesthetics.ch per HTML-Tag (WordPress → The SEO Framework → Webmaster-Meta) in der Search Console bestätigt und mit dem Play-Konto verknüpft. Bei neuer Website den Code wieder einbauen.
- Telefonnummer bestätigt. Entwicklerprofil: Symbol + Kopfzeilenbild (play-store/).
- App «shayra.» angelegt, Paketname ch.unickat.shayra, kostenlos, Play App-Signatur akzeptiert.
- Offen (mit der Android-Version): Paketname bei «Identitätsbestätigung für Android-Entwickler» registrieren (braucht Signatur-Fingerabdruck, Pflicht ab 2027), Store-Eintrag, Datenschutz-Formular, Altersfreigabe 18+, Android-Build (Anrufe, Push, Gold).

## Android-Vorbereitung, Schritt 1 (16.12.2026)
- Android-Prebuild und Android-Export laufen. Stream-Plugin baut den Firebase-Dienst selbst ein (über expo-notifications, ohne react-native-firebase).
- Anrufe: Android fragt vor dem Anruf/Annehmen nach Mikrofon (und Kamera bei Video). Abgelehnt → «Bitte erlaube …» (7 Sprachen), Anruf wird sauber beendet bzw. abgelehnt.
- Klingeln Android vorbereitet: Push-Anbieter «shayra-fcm» (muss im Stream-Dashboard angelegt werden), Kanal «Anrufe», Titel «Vorname · shayra.», Hörer statt Lautsprecher.
- Benachrichtigungen: Kanal wird vor der Erlaubnis-Frage angelegt (sonst keine Frage auf Android 13+), Kanalname übersetzt. Weisses Benachrichtigungs-Symbol (assets/notification-icon.png).
- Android-Zurück-Taste beendet einen Anruf nicht mehr aus Versehen.
- Text «Anrufe gibt es nur in der iPhone-App» → «… nur in der App».
- Achtung: app.json geändert → neuer iOS-Fingerabdruck. Updates (OTA) für Build 24 nur noch bis zu diesem Stand; der letzte iPhone-Build nimmt alles mit.
- Prüfungen: tsc sauber, jest 602/602, iOS- und Android-Export OK.
- Offen: Firebase-Projekt + google-services.json (Gründerin), FCM-Schlüssel bei Expo und Stream, RevenueCat Android, Tastatur im Chat auf echtem Gerät prüfen.

## Firebase für Android eingerichtet (16.12.2026)
- Firebase-Projekt «shayra» (shayra-a7c61, Spark-Tarif, ohne Google Analytics), Android-App ch.unickat.shayra.
- google-services.json liegt NICHT im Repo: Gründerin hat sie als ~/shayra-google-services.json; vor jedem Build in den Projektordner kopieren. app.config.js bricht einen Android-Build ohne die Datei ab; iOS-Fingerabdruck hängt nicht davon ab.
- FCM-V1-Dienstkonto-Schlüssel: bei Expo (Konto-Credentials, «Google Service Account Keys») und bei Stream (Push provider «shayra-fcm», Firebase) hinterlegt; Datei danach gelöscht.
- Offen: Schlüssel bei Expo der App zuordnen (Projekt-Credentials Android → FCM V1), sobald es den Android-Keystore gibt (erster Android-Build, `eas credentials -p android`).

## Erster Android-Build: Fehler behoben (16.12.2026)
- Gradle brach ab: Projektname «shayra.» darf nicht mit Punkt enden.
- app.config.js setzt den internen Android-Projektnamen (settings.gradle) auf «shayra». App-Name auf dem Handy bleibt «shayra.».
- iPhone-Fingerprint unverändert (666fbe9b…).
- Zweiter Fehler: callingx verlangt auf Android die Projekte react-native-firebase app/messaging. Diese sind jetzt nur für Android verlinkt (react-native.config.js, iOS weiter aus). Der Push-Dienst von RNFB wird per app.config.js aus dem Manifest entfernt; einziger FCM-Empfänger bleibt StreamVideoMessagingService. iPhone-Fingerprint unverändert.
- Dritter Fehler: Manifest-Konflikt default_notification_color (RNFB Weiss vs. unser Navy). tools:replace setzt unsere Farbe durch.
- ✅ Erster Android-Build erfolgreich (16.12.2026, Produktion, AAB). Keystore bei Expo (remote).
- Nächste Schritte: FCM-V1-Schlüssel der App zuweisen (eas credentials -p android), AAB in Play Console hochladen (interner Test), Paketname mit Signatur-Fingerabdruck registrieren.
- ✅ FCM-V1-Schlüssel (shayra-a7c61) der App ch.unickat.shayra bei Expo zugewiesen.
- ✅ Play Console: Interner Test, Release 6 (1.0.0) hochgeladen und veröffentlicht; Tester-Liste «shayra Tester» (1 Person) gespeichert.
- Offen: Test auf echtem Android-Handy (bestellt, kommt in wenigen Tagen): Anrufe, Klingeln, Benachrichtigungen, Tastatur im Chat, Bildschirmfoto-Sperre, RTL.
- Play Console «Anmeldedaten»: Demo-Konto Karim (+41 79 000 00 04). Google verlangt vollen Zugriff → Karim hat jetzt Test-Gold (subscriptions: store test, sandbox, bis 31.12.2027, Produkt review_demo_gold). Vor dem Start mit den Testdaten löschen.

## Play Console «App einrichten» fertig (16.12.2026)
- ✅ Datensicherheit: 17 Datentypen, nichts geteilt, Videos nur sitzungsspezifisch (in der Vorschau nicht sichtbar, Angabe aber gespeichert). Lösch-Link /legal/delete.
- ✅ Behörden-App: Nein. Finanzfunktionen: keine. Gesundheit: keine.
- ✅ Händlerstatus: Ja (UniCKat Aesthetics GmbH). Nutzungsbedingungen https://shasha.expo.app/legal/terms.
- ✅ Kategorie Dating; Kontakt-E-Mail info@unickataesthetics.ch (Apple/Rechtstexte nutzen support@ – Gründerin entscheidet); kein Telefon, keine Website; externes Marketing an.
- ✅ Store-Eintrag Deutsch: Name, Kurzbeschreibung, Beschreibung (Gold-Absatz mit «Google-Konto»), Symbol, Vorstellungsgrafik, 7 Screenshots aus play-store/screenshots-de. Screenshots als KI-erstellt gekennzeichnet.
- ✅ Store-Eintrag Englisch (en-US): Texte (Gold-Absatz «Google Account»), Screenshots aus play-store/screenshots-en.
- Alles in «Veröffentlichungen – Übersicht» gespeichert, NICHT zur Prüfung gesendet.
- ✅ Store-Eintrag Arabisch (ar): Texte, Screenshots play-store/screenshots-ar; Vorstellungsgrafik je Sprache (de/en/ar). Arabisch noch ohne Muttersprachler-Prüfung.
- Offen: weitere Sprachen im Store-Eintrag (FR/TR/UR/ID aus docs/store/store-texte.md), Gold-Kauf auf Android (Play-Abos, RevenueCat-Android-Schlüssel), Test auf echtem Android-Handy, dann erst zur Prüfung senden.

## Gold auf Android – Play Console (16.12.2026)
- Zahlungsprofil (Händlerkonto) UniCKat Aesthetics GmbH angelegt; Kategorie «Internet, Netzwerke und digitale Medien»; Abrechnungsname SHAYRA. Bankkonto trägt die Gründerin selbst ein.
- Kontogruppe (nur dieses Konto) und 15-%-Servicegebühr angemeldet.
- Abo «gold» (shayra. Gold), Vorteile: Mehr Vorschläge pro Tag · Sehen, wer dir Interesse zeigt · Erweiterte Filter · Ghost-Modus.
- Basis-Abos: monatlich (CHF 19.90), vierteljaehrlich (CHF 44.90), jaehrlich (CHF 119), automatische Verlängerung, alle Länder (Google-Umrechnung).
- **Entscheid Gründerin: keine Gratistage** – weder iPhone (App Store hat keine Testphase) noch Android. Ersetzt den Plan «7 Tage gratis» vom 8.12. Die App zeigt Gratistage nur, wenn der Store welche liefert → kein Code-Umbau nötig.
- Offen: Frage an Treuhand: MWST auf Verkäufe an Kunden in der Schweiz (Play zeigt für CH «Keine Mehrwertsteuer» = Google führt dort nichts ab; gleiche Frage bei Apple).

## Gold auf Android – RevenueCat (16.12.2026)
- Google Cloud: Dienstkonto `revenuecat@shayra-a7c61.iam.gserviceaccount.com` mit JSON-Schlüssel (nur bei RevenueCat hochgeladen, lokal gelöscht).
- Play Console: Dienstkonto eingeladen mit 3 Kontorechten (App-Infos ansehen, Finanzdaten ansehen, Bestellungen und Abos verwalten).
- RevenueCat: App «shayra. (Play Store)», Paket ch.unickat.shayra. Produkte gold:monatlich, gold:vierteljaehrlich (abwärtskompatibel), gold:jaehrlich → Berechtigung «gold» → Angebot «default» ($rc_monthly / $rc_three_month / $rc_annual).
- Öffentlicher Android-Schlüssel (goog_…) in src/lib/purchases.ts als Rückfall eingetragen (wie iOS) → per OTA-Update.
- ✅ 17.12.: RevenueCat «Valid credentials» (Google-Zugang bestätigt).
- ✅ 17.12.: Google-Echtzeit-Meldungen: Dienstkonto revenuecat bekam in Google Cloud die Rollen Pub/Sub-Administrator + Monitoring-Betrachter; RevenueCat hat das Thema «Play-Store-Notifications» angelegt; in der Play Console (Monetarisierung einrichten) Echtzeit-Benachrichtigungen an, Inhalt «Abos, ungültige Käufe und alle Einmalkaufprodukte», Testbenachrichtigung gesendet.
- Offen: Testkauf mit Lizenztester, sobald das Android-Handy da ist. «Could not check» bei den iPhone-Produkten in RevenueCat ansehen.
- ✅ 17.12. iPhone in RevenueCat: Apple-Servermitteilungen (Version 2, Produktion + Sandbox) auf RevenueCat-URL gesetzt (noch keine Meldung empfangen – kommt beim ersten Kauf). App Store Connect API-Teamschlüssel «RevenueCat» (App-Manager, Key ID 46HFPVVMRG) + Issuer ID + Vendor Number in RevenueCat; .p8 nur dort hochgeladen. Status der iPhone-Abos jetzt «Ready to Submit» statt «Could not check»; Play-Abos «Published».
- Vor dem Start: die 3 iPhone-Abos zusammen mit der nächsten App-Version bei Apple zur Prüfung einreichen («Ready to Submit»).

- **Entscheid Gründerin (17.12.2026): Store-Einträge nur in Deutsch, Englisch und Arabisch** (keine FR/TR/UR/ID-Einträge). Die App selbst bleibt in 7 Sprachen.

- 18.12.2026 Android-Handy: interner Test installiert (Lizenztester = Liste «shayra Tester»). Erstes Update kam auf Android nicht an: beim `eas update` am Mac fehlte google-services.json im Ordner → anderer Android-Fingerprint. **Vor jedem Update/Build: `cp ~/shayra-google-services.json google-services.json` im Projektordner.** Danach Update nur für Android neu veröffentlicht → Gold-Seite lädt die Play-Abos.
- Gefunden: Gold-Seite sagt auf Android «App Store» statt «Google Play» (wartet auf OK).

## 18.12.2026 – Gold-Abzeichen, Entdecken-Ansicht, Mahr-Schalter

- **Gold-Abzeichen** (GB1): Server gibt `is_gold` (nur bezahltes Gold, Gratis-Ghost zählt nicht) in Entdecken, Ausserhalb, «Wer hat Interesse», Matches mit. App: goldenes «★ Gold» auf dem Foto, goldener Stern in Matches-Liste und Chat-Kopf, eigene Vorschau. 7 Sprachen. Gesperrte Karten bleiben leer. Migration `20261231210000_gold_abzeichen.sql`, Test `360_gold_abzeichen.sql`; Test «geschützte Felder» erlaubt `is_gold` jetzt bewusst.
- **Entdecken**: Nach dem ersten «Überspringen»/«Interesse» nur noch das Profil (schmale Kopfzeile mit kleinem Logo, ohne Spruch/Filter/Umschalter). Zurück zur Übersicht: Logo, Tab «Entdecken» oder wenn alle Profile durch sind. «Überspringen» bleibt in einer Zeile.
- **Mahr-Schalter**: `private_details.mahr_share` (Standard aus; bisherige Angaben bleiben privat). Nur bei «Nach einem Match zeigen» sieht das Gegenüber im **aktiven** Match die Mahr (`get_match_mahr`), nicht bei wartend/beendet/blockiert, nie Fremde. Ausschalten wirkt sofort. Migration `20261231220000_mahr_freigabe.sql`, Test `370_mahr_freigabe.sql`. Hinweistext angepasst.
- **Datenschutzerklärung** (DE/EN): Gold-Abzeichen sichtbar; Mahr-Freigabe.
- Bekannt: DB-Test «Anrufe: Tageslimit» schlägt nur kurz nach Mitternacht (Zürich) fehl, weil der Test-Anruf 40 Min. zurückliegt und dann auf den Vortag fällt. Kein Fehler in der App.

### Sicherheits-Check
| Problem | Risiko | Vorschlag |
|---|---|---|
| Gold-Status ist für andere sichtbar | gering: verrät nur «zahlt gerade», nicht Laufzeit/Abo/Store | so lassen (von dir gewünscht), steht in der Datenschutzerklärung |
| Mahr könnte ohne Zustimmung sichtbar werden | hoch, wenn Standard «an» | Standard aus, nur die Frau selbst kann einschalten (RLS: nur eigene Zeile), Server prüft Match aktiv + nicht blockiert; getestet |
| Neue App-Version vor Server-Änderung | Mahr-Speichern würde scheitern | Server zuerst umstellen, dann Update |
| Datenexport enthält `mahr_share` noch nicht | gering (nur ein Schalter) | beim nächsten Export-Umbau ergänzen |
- ✅ 18.12.: Android-Test-Abo (Testkonto 03) ist um 23:18 UTC von selbst abgelaufen; Server hat Gold korrekt entfernt (`expired`, `is_gold=false`). Google-Meldungen (RTDN) über RevenueCat funktionieren damit auch beim Ablauf.
- 18.12.: Test-Match Jenna (03) ↔ Karim (04) auf dem Server angelegt (für Mahr-Test). **Vor dem Start mit den übrigen Testdaten löschen.**

## 19.12.2026 – Anrufanzeige Video/Audio, neue Builds nötig
- Ursache iPhone: Build 24 hat Runtime 79d87db; seit den Android-Änderungen (16.12.) hat iOS 666fbe9 → **OTAs erreichen Build 24 nicht mehr**. Gold-Abzeichen, Entdecken-Ansicht und Mahr-Schalter kommen aufs iPhone erst mit **Build 25**.
- Anrufanzeige: Server (`call-token`, Version 2, hochgeladen) schickt jetzt `video: true/false` beim Klingeln mit → iPhone zeigt «Video» statt immer «Audio» (wirkt schon mit Build 24).
- Android: Patch für `@stream-io/react-native-callingx` 0.13.0 (`patches/`, `postinstall: patch-package`): eingehender Anruf als Video markiert (`CallStyle.setIsVideo`) → «Eingehender Videoanruf». Braucht **Android Build 7**. Lokal nicht kompilierbar (kein Android-SDK) – wird beim EAS-Build geprüft.
- Prüfungen: tsc sauber, jest 602/602 (call-token-Test prüft `video`).
- **Gründerin, nächste Schritte:** iOS Build 25 bauen + TestFlight; Android Build 7 bauen + AAB in den internen Test laden. Danach testen: Mahr bei Karim (Match mit Jenna), Gold-Abzeichen, Entdecken, Video-Anruf-Anzeige auf beiden.
- ✅ 19.12.: iOS Build 25 in TestFlight (Mahr bei Karim sichtbar ✔). Android Build 7 (mit callingx-Patch, kompiliert bei EAS ✔) im internen Test «Für interne Tester verfügbar». Offen: Videoanruf-Anzeige auf beiden testen.
- 19.12.: Android gesperrt + «Vollbildbenachrichtigungen» an → Android öffnet die App, aber ohne Annehmen-Knopf (App verliess sich auf die Handy-Anzeige). Fix (OTA): Auf Android zeigt die App bei offenem/durch Anruf geöffnetem Bildschirm sofort unseren Anruf-Bildschirm (Annehmen/Ablehnen, ohne zweiten Klingelton); Annehmen/Ablehnen in der Benachrichtigung wird übernommen; Ablehnen beendet auch die Benachrichtigung. iPhone unverändert. Später: Play Console «Vollbild-Intent»-Erklärung bzw. in der App zur Einstellung führen.

### Sicherheits-Check 19.12.: App über dem Sperrbildschirm (Android)
| Problem | Risiko | Lösung |
|---|---|---|
| Stream-Baustein (`setupCallActivity`, Expo-Plugin mit `ringing: true`) erlaubt der App beim Start **dauerhaft**, über dem Sperrbildschirm zu erscheinen (`setShowWhenLocked`/`setTurnScreenOn`) und hebt das nie auf. | Hoch: Nach einem Anruf – oder wenn das Handy bei offener App gesperrt wird – ist shayra **ohne PIN** bedienbar (Chats, Profile, Fotos). Von der Gründerin bestätigt. | **Sofort (OTA, Build 7):** Nach einem eingehenden Anruf über die Handy-Anzeige schliesst sich die App (`BackHandler.exitApp`). **Richtig (Build 8):** eigener Android-Baustein `modules/call-lockscreen` (Kotlin): erlaubt nur, solange ein Anruf klingelt/läuft; danach wieder aus und – wenn gesperrt – App hinter den Sperrbildschirm. Bildschirm aus ohne Anruf → sofort wieder aus. Regeln in `src/components/calls/lockscreenGuard.native.ts`, Tests `__tests__/lockscreen-guard.test.ts` (7). |

- Reihenfolge wichtig: Der Baustein ändert den Android-Fingerprint (38b7265… → 5efdc35…). Deshalb zuerst das OTA **ohne** `modules/` veröffentlichen (erreicht Build 7), danach `modules/call-lockscreen` hinzufügen und Android Build 8 bauen. iOS-Fingerprint bleibt 91086b1… (Baustein nur Android).
- Prüfungen: tsc sauber, jest 611/611, Android-Export OK.
- ✅ 19.12.: Android Build 8 (mit `modules/call-lockscreen`) bei EAS fehlerfrei gebaut und in den internen Test geladen («hat geklappt»). Beide Tests von der Gründerin bestätigt: gesperrt anrufen → nach Auflegen PIN ✔; App offen sperren → PIN ✔. **Sicherheitslücke Sperrbildschirm erledigt.**
- 19.12.: Gold-Seite (Richtpreis-Hinweis und Abo-Verlängerung) und «Konto löschen» nennen auf Android «Google Play Store» statt «App Store»; Kündigungs-Hinweis für Android (Play Store → Zahlungen und Abos → Abos), 7 Sprachen. Per OTA (Fingerprints: iOS 91086b1 = Build 25, Android 5efdc35 = Build 8). tsc sauber, jest 612/612. Von der Gründerin auf Android bestätigt ✔.
- 19.12.: Daten-Export enthält jetzt auch den Mahr-Schalter (`private_details.mahr_shown_after_match`). Migration `20261231230000_export_mahr_freigabe.sql` auf dem Server eingespielt; Test in `370_mahr_freigabe.sql`. DB-Tests 185/185. Kein App-Update nötig.

## 19.12.2026 – Gold verschenken (Plan von der Gründerin freigegeben)
- **Ablauf:** Gold-Seite → «Gold verschenken» → 1 oder 3 Monate kaufen (Einmalkauf, kein Abo) → Code (ABCD-EFGH-JKMN) teilen. Einlösen: Gold-Seite → «Geschenk einlösen», App-Link `shayra://gift/redeem?code=…` oder Web-Link `https://shasha.expo.app/gift/redeem#CODE` (Webseite zeigt Code + Weg in die App). Geschenk-Gold wird hinten angehängt (nach laufendem Geschenk und laufendem Abo).
- **Server:** `20270101100000_gold_geschenk.sql`: `private.gold_gifts` (Code, Kauf-Nr. eindeutig, 12 Monate gültig), `private.gift_gold` (bis wann). Gold = Abo gilt ODER Geschenk läuft (`private.gold_now`, `refresh_gold`; apply/clear_subscription, stündliche Prüfung, get_plan mit Status «gift»). `record_gift_purchase` / `void_gift` nur Server, `get_my_gifts`, `redeem_gift` (10 Versuche/Stunde). Daten-Export ergänzt (`20270101100100`, ohne Codes). Beide Migrationen eingespielt; Kontrolle: Gold-Stand aller Profile unverändert.
- **revenuecat** (Version 20): liest gekaufte Geschenke aus `non_subscriptions` → Code (gleicher Kauf = gleicher Code); Rückerstattung (CANCELLATION) → offener Code ungültig; Geschenk-Produkt an «gold» gehängt gibt der Käuferin trotzdem kein Gold.
- **App:** `src/app/gift/index.tsx`, `src/app/gift/redeem.tsx`, `src/lib/gift.ts`, Karte auf der Gold-Seite, «Gold-Geschenk aktiv bis …», 7 Sprachen. Solange die Produkte im Store fehlen: Richtpreise, Knopf «Bald buchbar».
- **Rechtliches:** Nutzungsbedingungen (Gold-Geschenk) und Datenschutz (Gold-Geschenke) DE/EN.
- Tests: DB 187/187 (2 neue Gold-Geschenk-Tests), App 624/624 (gift, revenuecat). Fingerprints unverändert (iOS 91086b1 = Build 25, Android 5efdc35 = Build 8) → per OTA.
- ✅ 19.12.: Produkte angelegt: App Store Connect (2 × Verbrauchbar, DE/EN/AR, Prüfungs-Screenshot 1290×2796; **noch nicht eingereicht – mit der nächsten App-Version zusammen mit den Abos**), Play Console (2 Einmalprodukte, Kaufoption «standard», abwärtskompatibel, 18+), RevenueCat (4 Produkte importiert, nicht an «gold», Angebot «gift» mit gift_1m/gift_3m). Offen: Testkauf, Webseite neu veröffentlichen.
- (Plan war:) App Store Connect + Play Console je 2 Einmalkauf-Produkte `ch.unickat.shayra.gift.1m` (CHF 19.90) und `ch.unickat.shayra.gift.3m` (CHF 44.90) (Apple: «Verbrauchbar»); RevenueCat: Produkte importieren, **nicht** an «gold» hängen, neues Angebot «gift» mit beiden; Webseite neu veröffentlichen (für den Link).

### Sicherheits-Check Gold verschenken
| Problem | Risiko | Lösung |
|---|---|---|
| Codes erraten | Gold ohne Bezahlen | 12 Zeichen aus 32 (≈10¹⁸ Möglichkeiten), 10 Versuche pro Stunde. **Beim Test gefunden und behoben:** Falsche Codes wurden als Datenbankfehler gemeldet → Versuchszähler wurde mit zurückgesetzt (unbegrenzt raten). Jetzt: Antwort `{"error": …}` ohne Abbruch, Zähler bleibt. Test «11. Versuch gesperrt». |
| App erzeugt eigene Codes | Gold ohne Bezahlen | Codes nur über `record_gift_purchase` (nur Server), nur nach Abfrage bei RevenueCat (Meldung wird nicht geglaubt). |
| Testkäufe (TestFlight/Lizenztester) | Gratis-Gold für echte Konten | Testkauf-Codes nur für Testkonten einlösbar. |
| Rückerstattung nach dem Teilen | Gold ohne Bezahlen | Offener Code wird ungültig; schon eingelöst bleibt (Regel von Apple/Google). |
| Code im Link | Code in Server-Protokollen | Code steht nach «#» (wird nicht an Server geschickt); Webseite noindex. |
| Druck/Belästigung durch Geschenke an Matches | Passt nicht zu shayra. | Bewusst kein Verschenken im Chat. Käufer sieht nicht, wer eingelöst hat; Beschenkte sieht nicht, wer bezahlt hat. |
| Code im Daten-Export | Export-Datei könnte offene Codes verraten | Export enthält Geschenke ohne Codes. |
- 19.12.: Testkauf auf Android (Jenna, Lizenztester) ✔ → Code auf dem Server (play_store, Testkauf), Einlösen ✔. Danach verbessert (OTA veröffentlicht): eingefügte ganze Nachricht → nur der Code im Feld; Gold-Seite trennt «Gold verschenken» (Karte mit Knopf) und «Hast du selbst einen Geschenk-Code bekommen? → Geschenk einlösen»; keine Querverweise mehr auf den beiden Seiten. Vorgemerkt für den nächsten Build: Knopf «Code kopieren» (braucht expo-clipboard). ✅ Webseite neu veröffentlicht (19.12., shasha.expo.app, Link …/gift/redeem).
- Vor dem Start (nach Apple-Vertrag für bezahlte Apps / zweites Geschäftskonto): auf dem iPhone (TestFlight, Sandbox-Konto) Gold-Abo **und** Gold-Geschenk testweise kaufen; bis dahin zeigt das iPhone bei beiden «Bald buchbar» (gewollt).

## 19.12.2026 – Freunde einladen (Plan von der Gründerin freigegeben)
- Jede Person hat einen eigenen Code (XXXX-XXXX) unter Profil → «Freunde einladen», mit Teilen-Knopf und Link …/invite#CODE (Webseite zeigt Code + Schritte, noindex).
- Belohnt wird nur, wer einlädt: 7 Tage Gold (hinten angehängt), sobald die neue Person ein fertiges Profil und ein freigegebenes Foto hat. Höchstens 5 in 12 Monaten (danach «capped», ohne Belohnung). Die eingeladene Person bekommt nichts (Apple-Regel 3.2.2).
- Code-Eingabe nur in den ersten 7 Tagen nach Anmeldung, nur einmal, nur neue Handynummern (Fingerabdruck jeder Nummer bleibt gespeichert, auch nach Löschen). Selbst/gegenseitig einladen geht nicht.
- Hinweis-Fenster «Gefällt dir shayra.?»: frühestens 7 Tage nach Anmeldung, an mind. 3 Tagen aktiv, ohne Gold/Abo, noch nie erfolgreich eingeladen; höchstens 2-mal (zweites Mal ≥14 Tage später); nach «Freunde einladen» nie wieder. Keine Push.
- Schalter ohne neue App-Version: app_config invite_enabled / invite_reward_days / invite_max_per_year.
- Stündlich (referral-tick): offene Einladungen nachprüfen, nach 60 Tagen verfallen, Aktivtage älter als 60 Tage löschen.
- Datenexport ergänzt (Code, Anzahl, eingeladen worden, Aktivtage, Hinweis). AGB + Datenschutz DE/EN ergänzt. 7 Sprachen.
- Tests: DB 190/190, Jest 635/635, tsc sauber. Fingerprints unverändert (iOS 91086b…, Android 5efdc3…) → nur OTA + Webseite.

### Sicherheits-Check Freunde einladen
| Problem | Risiko | Lösung |
|---|---|---|
| Codes erraten | Fremde Codes durchprobieren | 10 Versuche/Stunde; Fehler kommen als Antwort zurück, damit der Zähler nicht zurückgedreht wird (getestet) |
| Scheinkonten für Gratis-Gold | Missbrauch | Nur neue, bestätigte Handynummern; Belohnung erst nach fertigem Profil + von uns freigegebenem Foto; max. 5/Jahr; AGB: Missbrauch → Verlust/Sperre |
| Konto löschen und neu anmelden | Gleiche Nummer zählt doppelt | Nicht umkehrbarer Fingerabdruck der Nummer bleibt (Datenschutz erklärt das) |
| Wer hat mich eingeladen / wen habe ich eingeladen | Privatsphäre | App zeigt nur Anzahl, keine Namen; Tabellen nur für den Server (getestet) |
| Belohnung von der App ausgelöst | Gold ohne Bedingung | Prüfung nur im Server (check_referral nicht aufrufbar, getestet) |
| Aktivtage | Datensammlung | Nur Datum, nach 60 Tagen gelöscht, nur für den Hinweis |
- Nachtrag (korrigiert): Nicht die Knöpfe auf der Einladen-Seite (zurückgestellt auf Gelb), sondern die Kachel «Freunde einladen» im Profil ist ausgefüllt: dunkles Pink (Frauen) bzw. dunkles Blau (Männer), weisse Schrift, Symbol und Pfeil.

## 19.12.2026 – Tägliche Erinnerung (Plan von der Gründerin freigegeben)
- Benachrichtigung «Deine Vorschläge für heute sind da 🌙» (7 Sprachen, ohne Namen/Fotos), Tippen öffnet Entdecken. Auf gesperrtem Handy verlangt das Handy zuerst Face ID/Code.
- Um 19 Uhr Ortszeit (profiles.timezone), höchstens 1 pro Tag. Nur wenn: Benachrichtigungen + Schalter «Tägliche Erinnerung» an, Gerät angemeldet, Konto aktiv, Profil fertig, nicht pausiert/gelöscht, heute noch nicht in der App, in den letzten 14 Tagen in der App, und offene (nicht gesperrte) Vorschläge da sind.
- Server: private.app_last_open (letzter Zeitpunkt, von note_app_open), private.daily_reminder_for / daily_reminder_tick (pg_cron «daily-reminder», Minute 3). push_outbox: match_id darf bei «daily» leer sein. Serverfunktion push Version 28.
- Schalter ohne neue App-Version: daily_reminder_enabled / daily_reminder_hour / daily_reminder_quiet_days.
- Profil → Schalter «Tägliche Erinnerung» (Standard an). Datenexport: last_app_open. Datenschutz DE/EN.
- Tests: DB 191/191, Jest 639/639, tsc sauber, Fingerprints unverändert → nur OTA.
- Vorgemerkt für den nächsten Build (Freigabe der Gründerin): App-Sperre nur nach ≥24 Std. ohne App-Nutzung (Face ID/Fingerabdruck/Handy-Code, gilt auch beim Öffnen über Benachrichtigungen; ohne Handy-Sperre öffnet die App normal; kein Schalter) + Knopf «Code kopieren».

### Sicherheits-Check Tägliche Erinnerung
| Problem | Risiko | Lösung |
|---|---|---|
| Inhalt auf dem Sperrbildschirm | Andere sehen Namen/Fotos | Nur fester Text, nie Name/Text (Serverfunktion verwirft beides, getestet) |
| Tippen öffnet die App | Fremde gelangen in die App | Gesperrtes Handy verlangt zuerst Entsperren; App-Sperre nach 24 Std. folgt mit nächstem Build |
| Gefälschte Aufträge an die Serverfunktion | Spam an Mitglieder | Nur mit geheimem Passwort aus dem Vault; App kann nichts auslösen (getestet) |
| Ziel-Link manipuliert | App öffnet fremde Seite | App erlaubt nur /discover, /chat/ID, /match/ID (getestet) |
| Zu viele Nachrichten | Nervt, Abmeldungen | Max. 1 pro Tag, nur ohne heutigen Besuch, Stopp nach 14 Tagen, eigener Schalter, Notschalter |
| Neue Daten | Datensammlung | Nur letzter Öffnungs-Zeitpunkt; im Export und Datenschutz erklärt |
- Live-Test 19.12.: Test-Erinnerung an Karim (iPhone) angekommen, ohne Namen/Foto; Tippen öffnet «Entdecken». Schalter im Profil sichtbar. ✔
- Live-Test 19.12.: auch Jenna (Android) ✔. Gesperrtes Xiaomi zeigt nur «shayra. • Jetzt» (Android blendet Inhalte auf dem Sperrbildschirm aus); nach Entsperren steht der Text, Tippen öffnet «Entdecken».

## 19.12.2026 – Interesse mit Nachricht (Plan von der Gründerin freigegeben)
- In «Entdecken» neuer runder Knopf ✉️ (gold) neben «Interesse zeigen»: kurzer Satz (2–150 Zeichen) + Interesse. Nur an Personen ohne Match; schon Interesse von der anderen Seite → «nicht nötig» (einfach Interesse zeigen). Höchstens 1 Nachricht pro Person.
- Ohne Gold: Guthaben als Einmalkauf – ch.unickat.shayra.note.1 (CHF 1.90) / ch.unickat.shayra.note.3 (CHF 4.90), RevenueCat-Angebot «note» (Pakete note_1, note_3, OHNE Berechtigung «gold»). Gold: 1 pro 7 Tage inklusive (note_gold_per_week), danach Guthaben.
- Empfängerin sieht «Wer hat Interesse gezeigt» → Nachrichten zuerst, mit Satz, auch ohne Gold, und kann antworten (Interesse/Überspringen). Ganze Liste bleibt Gold.
- Server: private.note_credits / note_purchases / interest_notes; express_interest_with_note (Fehler als Antwort, Guthaben nur bei Erfolg abgezogen, 20 Versuche/Std.), get_note_status, get_interest_notes, record_note_purchase / void_note_purchase (nur Server), admin_hide_interest_note. gold_admirer erlaubt Antworten auch bei Nachricht. Testkäufe zählen nur für Testkonten. Notschalter note_enabled.
- Serverfunktion revenuecat Version 21: Nachrichten-Pakete gutschreiben, Rückerstattung abziehen; Pakete an «gold» geben kein Gold.
- Verwaltung: bei Meldungen wird die Nachricht der gemeldeten Person angezeigt, Knopf «Nachricht ausblenden».
- Datenexport, AGB + Datenschutz DE/EN, 7 Sprachen. Tests: DB 193/193, Jest 649/649, tsc sauber, Fingerprints unverändert → nur OTA.
- Offen: Produkte in App Store Connect / Play Console / RevenueCat anlegen (Gründerin); iPhone-Kauf erst mit Apple-Vertrag.

### Sicherheits-Check Interesse mit Nachricht
| Problem | Risiko | Lösung |
|---|---|---|
| Guthaben selbst gutschreiben | Gratis-Nachrichten | Nur der Server nach Abfrage bei RevenueCat; gleicher Kauf zählt einmal; Testkäufe nur Testkonten (getestet) |
| Kontaktdaten / Geld / Beleidigung im Satz | Belästigung, Betrug | Server-Prüfung wie Profiltexte (contact_kind, text_flag); App warnt schon beim Tippen (getestet) |
| Spam an viele Personen | Belästigung | Kostet Guthaben, 1 pro Person, 20 Versuche/Std., nur an sichtbare Vorschläge (gleiche Regeln wie Interesse) |
| Satz für Fremde sichtbar | Privatsphäre | Nur die Empfängerin sieht ihn (getestet); Verwaltung erst nach Meldung |
| Missbräuchliche Nachricht | Schaden | Melden wie bisher; Verwaltung sieht Satz und kann ihn ausblenden → Empfängerin sieht ihn nicht mehr |
| Rückerstattung nach Senden | Gratis-Nutzung | Guthaben wird abgezogen (nicht unter 0) |

## 19.12.2026 – Hinweis bei Nachricht mit Interesse + Chat-Schrift Android (von der Gründerin freigegeben)
- Wunsch nach dem Test: bei einer neuen Nachricht mit Interesse fehlten grüne Zahl, rote Zahl am App-Symbol und Mitteilung.
- Neu: Mitteilung «Jemand hat dir eine Nachricht mit Interesse geschickt ✉️» (Art note, ohne Name/Text, öffnet /admirers, höchstens 1 pro 10 Min., nur wenn Mitteilungen an, nicht bei Blockierung). Push-Funktion Version 29.
- Ungelesene Nachrichten zählen in inbox_count_for → grüne Zahl «Matches» + rote Zahl am App-Symbol. Matches-Karte zeigt «✉️ 1 neue Nachricht für dich», Knopf «Nachricht ansehen». Gelesen beim Öffnen von «Wer hat Interesse gezeigt» (mark_notes_seen).
- App lädt die Zahl neu, wenn eine Mitteilung bei offener App ankommt.
- Interesse ohne Nachricht: weiterhin keine Zahl/Mitteilung (bewusst).
- Fehler behoben: leerer Chat auf Android zeigte die Karten spiegelverkehrt (Android dreht umgekehrte Listen in beide Richtungen).
- Tests: DB 194/194, Jest 651/651, tsc sauber, Fingerprints unverändert → nur OTA.

### Sicherheits-Check Hinweis bei Nachricht
| Problem | Risiko | Lösung |
|---|---|---|
| Name/Satz auf dem Sperrbildschirm | Privatsphäre | Mitteilung immer ohne Name und Text (Server und Push-Funktion erzwingen das, getestet) |
| Viele Mitteilungen | Belästigung | Höchstens 1 pro 10 Minuten; blockierte Personen und ausgeschaltete Mitteilungen → keine (getestet) |
| Fremde markieren als gelesen | Manipulation | mark_notes_seen wirkt nur auf eigene Nachrichten; Tabelle für die App gesperrt (getestet) |
| Fremdes Ziel beim Tippen | Phishing über Link | App öffnet nur bekannte Ziele (/admirers neu erlaubt, sonst nichts) |

## 19.12.2026 – Fokus-Hinweis vor dem Interesse (von der Gründerin freigegeben, ohne Boost)
- Gründerin fragte nach Boost (mehr Gespräche gegen Geld, max. 5). Nach Beratung entschieden: kein Boost (Seriosität), nur Hinweis.
- Server: express_interest und express_interest_with_note → «focus_full», wenn man schon max_active_conversations (3) aktive Gespräche hat (Guthaben wird nicht abgezogen). Überspringen geht weiter. get_focus_status für die App.
- App: Hinweis-Fenster «Schon 3 Gespräche … beende zuerst eines freundlich» mit «Meine Gespräche» / «Abbrechen» in Entdecken, beim ✉️-Knopf (vorher geprüft) und in «Wer hat Interesse gezeigt». 7 Sprachen.
- Fehler behoben: wartende Gespräche zählten als «neu» in grüner/roter Zahl, konnten aber nicht geöffnet werden → Zahl blieb stehen. Jetzt zählen sie erst, wenn sie offen sind.
- «Wartend» gibt es weiterhin, wenn die ANDERE Person inzwischen 3 Gespräche hat (z. B. Demo-Profil Yusuf mit Elif, Fatima, Leyla).
- Tests: DB 195/195, Jest 654/654, tsc sauber, Fingerprints unverändert → nur OTA. SPEC.md Fokus-Regel ergänzt.

### Sicherheits-Check Fokus-Hinweis
| Problem | Risiko | Lösung |
|---|---|---|
| App umgehen (Server direkt aufrufen) | Mehr als 3 Gespräche | Regel im Server (express_interest, express_interest_with_note), getestet |
| Guthaben weg bei Ablehnung | Kunde verliert Geld | Prüfung vor dem Abziehen; Test «Guthaben unverändert» |
| Alte App-Version kennt «focus_full» nicht | Nur allgemeine Fehlermeldung | Kein Schaden; OTA bringt das Fenster |

## 19.12.2026 – Gespräch wieder aufnehmen (von der Gründerin freigegeben)
- Regeln: nur nach freundlichem Beenden, nur wer beendet hat fragt, 3 Tage (resume_days), einmal pro Gespräch, andere Person stimmt zu, beide brauchen freien Platz. Stille-Ende (14 Tage) bleibt und ist nicht wieder aufnehmbar. Beendete Gespräche weiterhin 7 Tage sichtbar.
- Server: private.match_resumes; get_resume_status, request_resume, answer_resume (Fehler als Antwort: resume_expired, resume_used, focus_full, other_full, not_available). Ja → Gespräch wieder aktiv, alte Nachrichten bleiben, Fragende bekommt «Gespräch offen». Offene Anfrage zählt in grüner/roter Zahl. Datenexport ergänzt.
- Push-Funktion Version 30: Art «resume» (Name nur mit Vorschau), öffnet den Chat.
- App: im beendeten Chat Knopf «Gespräch wieder aufnehmen» bzw. «Ja, gerne / Nein, danke»; Matches-Liste zeigt «Möchte das Gespräch wieder aufnehmen». 7 Sprachen (Arabisch mit er/sie).
- Tests: DB 196/196, Jest 657/657, tsc sauber, Fingerprints unverändert → nur OTA.

### Sicherheits-Check Gespräch wieder aufnehmen
| Problem | Risiko | Lösung |
|---|---|---|
| Wer verlassen wurde, drängt | Belästigung | Nur wer beendet hat, darf fragen; nur einmal; nur 3 Tage (getestet) |
| Gespräch ohne Zustimmung wieder offen | Belästigung | Nur die andere Person kann zustimmen (getestet) |
| Fokus-Regel umgehen | mehr als 3 Gespräche | Beim Fragen und beim Ja wird bei beiden geprüft (getestet) |
| Blockiert/gesperrt | Kontakt trotz Blockierung | Blockierung oder gesperrtes Konto → nicht möglich |
| Fremde sehen Anfragen | Privatsphäre | Nur die beiden Personen; Tabelle für die App gesperrt (getestet) |

## 19.12.2026 – Ramadan und Eid (Plan von der Gründerin freigegeben)
- Zeiträume in app_config «festive_periods» (2027: Ramadan 8.2.–9.3., Eid al-Fitr 10.–12.3., Eid al-Adha 16.–18.5.) → bei anderer Mondsichtung nur auf dem Server ändern.
- App: Karte in «Entdecken» (Ramadan Mubarak / Eid Mubarak / Eid al-Adha Mubarak); Gold-Seite: «🎁 Gold zu Eid verschenken» während Ramadan und Eid. 7 Sprachen.
- Eid-Mitteilung am ersten Eid-Tag um 9 Uhr Ortszeit (eid_greeting_hour), einmal pro Fest, ohne Name; Schalter Profil → «Eid-Grüsse» (profiles.eid_greeting); Notschalter eid_greeting_enabled. Cron 'eid-greeting' '7 * * * *'. Push-Funktion Version 31.
- Testkonten: private.festive_overrides (Art, erster Tag, bis) zum Vorspielen.
- Datenschutz DE/EN ergänzt. Rabatt auf Gold: später.
- Tests: DB 197/197, Jest 660/660, tsc sauber, Fingerprints unverändert → nur OTA.

### Sicherheits-Check Ramadan und Eid
| Problem | Risiko | Lösung |
|---|---|---|
| Viele Mitteilungen | Störung | Höchstens 1 pro Fest, nur 1. Tag 9 Uhr, abschaltbar, Notschalter (getestet) |
| Name auf Sperrbildschirm | Privatsphäre | Mitteilung ohne Name/Text (Server + Push-Funktion erzwingen, getestet) |
| Vorspielen durch normale Nutzer | Falsche Anzeige | Nur Testkonten (is_tester), Tabelle für die App gesperrt (getestet) |
| Falsches Datum (Mondsichtung) | Gruss am falschen Tag | Datum in app_config, ohne App-Update änderbar |

## 19.12.2026 – Erfolgsgeschichten, zuerst nur Text (von der Gründerin freigegeben)
- Einstieg: Chat → ⋯ → «Wir haben uns über shayra. gefunden 💍» (/story/[matchId]); zusätzlich Link im Pause-Fenster und auf «Konto löschen» (/story = Person wählen).
- Eine Person schreibt (20–600 Zeichen, freiwillig Stadt + Nikah), wählt Initiale/Vorname und Webseite ja/nein. Die andere bekommt eine Mitteilung (Art 'story', öffnet /story/…) und wählt «Ja, teilen» / «Nein, danke» mit eigener Namens- und Webseite-Wahl.
- Danach Prüfung in der Verwaltung (neuer Reiter «Erfolgsgeschichten»): freigeben (Text kürzbar), ablehnen, später entfernen; im Protokoll.
- Sichtbar in «Entdecken» ganz unten (max. 3, leer = unsichtbar). Jede Person kann jederzeit zurückziehen → sofort weg.
- Tabelle private.success_stories (für die App gesperrt), Funktionen start/answer/withdraw_success_story, get_story_for_match, get_success_stories, admin_success_stories, admin_review_story. Export enthält die eigenen Geschichten. Push-Funktion Version 32.
- Abweichung vom Plan: Willkommensseite/Webseite noch nicht – Besucher ohne Konto dürfen keine Server-Funktionen mit erweiterten Rechten aufrufen (Sicherheitsregel). Die Erlaubnis «Webseite» wird schon gespeichert; für die Webseite später eine eigene, geprüfte Lösung.
- Datenschutz DE/EN ergänzt (Anwalt: Geschichte bleibt nach Kontolöschung mit Initiale/Vorname, bis jemand widerruft). Foto: später.
- Tests: DB 198/198, Jest 665/665, tsc sauber, Fingerprints unverändert → nur OTA. Webseite (Verwaltung) neu veröffentlicht.
- Auf dem iPhone getestet (19.12.): Karim schreibt → Elif (Demo, per SQL) stimmt zu → Gründerin gibt in der Verwaltung frei → erscheint in Entdecken. Zurückziehen getestet (Entdecken lädt beim Öffnen neu). Anzeige als Karussell (bis 10, seitlich wischen, keine Anzahl sichtbar).
- Vor Start löschen: Geschichte Karim↔Elif + 3 Beispiel-Geschichten ohne Match (match_id null, S./Yusuf, Amina/O., M./R.).

### Sicherheits-Check Erfolgsgeschichten
| Problem | Risiko | Lösung |
|---|---|---|
| Veröffentlichung ohne Zustimmung | Privatsphäre | Nur mit Zustimmung beider + Prüfung durch Verwaltung (getestet) |
| Kontaktdaten/unerlaubte Inhalte im Text | Missbrauch | Server prüft Text, Stadt, Nikah (contact_kind/text_flag), Länge, unsichtbare Zeichen (getestet) |
| Fremde lesen/ändern Geschichten | Datenleck | Nur die zwei aus dem Match; Tabelle für App gesperrt; Besucher ohne Konto kein Zugriff (getestet) |
| Nur Admin darf freigeben | Missbrauch | require_admin mit 2FA + Protokoll (getestet) |
| Widerruf | DSG/DSGVO | Jede Person jederzeit, sofort unsichtbar überall (getestet) |
| Spam | Belästigung | Max. 10 Versuche pro Tag, eine aktive Geschichte pro Match, Mitteilung ohne Text |
| Mitteilung zeigt Name | Privatsphäre | Name nur mit eingeschalteter Vorschau (wie alle Mitteilungen) |

## 19.12.2026 – Entscheid: keine App-Sperre
- Die Gründerin hat entschieden: keine App-Sperre (Face ID / Code nach 24h). «Code kopieren» (braucht expo-clipboard → neuer Build) ggf. später mit einem ohnehin nötigen Build.

## 19.12.2026 – Profil-Stärke (von der Gründerin freigegeben)
- Bisherige Anzeige «Profil vollständig» (8 gleiche Schritte, 1 Tipp) ersetzt durch «Profil-Stärke»: Pflichtangaben 40 %, alle Werte-Fragen 15 %, 2. Foto 10 %, ideale/r Partner/in 10 %, Verifizierung 10 %, 3. Foto 5 %, «Über mich» ab 150 Zeichen 5 %, Tazkiya 5 %. Gewicht, Einkommen, Kopftuch zählen bewusst nicht.
- Unter der Profil-Karte höchstens 3 Tipps mit dem meisten Gewinn («+10 %»), tippen führt direkt hin (Fotos/Texte: Profil-Assistent direkt im richtigen Schritt). Bei 100 %: «Dein Profil ist vollständig ✨».
- Nur für die Person selbst sichtbar, kein Einfluss auf die Vorschläge, keine Mitteilungen. Nur App (src/lib/completion.ts), kein Server.
- Tests: Jest 669/669, tsc sauber, Fingerprints unverändert → nur OTA. Auf dem iPhone getestet (Karim 65 % → 2. Foto über den Tipp → 75 %). Karims 2. Foto ist KI-generiert.

### Sicherheits-Check Profil-Stärke
| Problem | Risiko | Lösung |
|---|---|---|
| Druck, sensible Angaben zu machen | Privatsphäre | Gewicht, Einkommen, Kopftuch zählen nicht |
| Andere sehen die Zahl | Bewertung von Menschen | Nur auf der eigenen Profilseite, kein Server-Feld |
| Einfluss auf Vorschläge | Unfaire Reihenfolge | Rein in der App berechnet, keine Änderung an der Reihenfolge |

## 19.12.2026 – Vertrauens-Bonus bei den Vorschlägen (von der Gründerin freigegeben)
- Verifizierte Profile (Ausweis + Selfie) bekommen in der Vorschlags-Reihenfolge +10 Punkte (Werte-Match 0–100 bleibt das Wichtigste, Zufall 0–20, neu +10). Kein Bonus für Gold, Fotos oder Profil-Stärke.
- app_config «verified_bonus» (10; 0 = aus). Migration 20270101190000_vertrauens_bonus.sql (live), Test 470. Nur Server, kein App-Update.
- Test 460 blendet vorhandene Geschichten nur im Test aus (Tests laufen auf der echten Datenbank mit Rollback).
- Tests: DB 199/199.

### Sicherheits-Check Vertrauens-Bonus
| Problem | Risiko | Lösung |
|---|---|---|
| Bezahlter Vorteil | Unseriös | Bonus nur für Verifizierung, nie für Gold (getestet) |
| Bonus zu stark | Schlechte Vorschläge | Klein (+10), Werte-Match zählt mehr; ohne Update änderbar/abschaltbar |

## 19.12.2026 – Zurückholen (von der Gründerin freigegeben)
- Wer 14 Tage oder länger nicht in der App war, bekommt um 19 Uhr Ortszeit «Schön, dass es dich gibt 🌙 Es warten neue Vorschläge auf dich» (öffnet Entdecken). Höchstens 1 pro 30 Tage, nach 90 Tagen ohne Besuch nie mehr (max. 3), nur mit offenen Vorschlägen, nicht bei Pause/Sperre/Löschung. Ohne Namen/Fotos.
- Schalter Profil → «Erinnerung nach längerer Pause» (profiles.comeback_reminder), Notschalter comeback_enabled, Tage in app_config (comeback_after_days/every_days/stop_days). Cron 'comeback' '11 * * * *'. Push-Funktion Version 33.
- Datenschutz DE/EN ergänzt. Entscheid: Rechtstexte gehen erst kurz vor der Veröffentlichung gesammelt an den Anwalt.
- Tests: DB 200/200, Jest 670/670, tsc sauber, Fingerprints unverändert → nur OTA. Auf dem iPhone getestet (Karim, 15 Tage per SQL vorgespielt): Mitteilung kam an, öffnet Entdecken.

### Sicherheits-Check Zurückholen
| Problem | Risiko | Lösung |
|---|---|---|
| Zu viele Mitteilungen | Belästigung, Abmeldung | Max. 1 pro 30 Tage, max. 3 insgesamt, abschaltbar, Notschalter (getestet) |
| Leeres Versprechen | Vertrauen | Nur wenn es wirklich offene Vorschläge gibt (getestet) |
| Name auf Sperrbildschirm | Privatsphäre | Ohne Name/Gespräch (Server + Push-Funktion, getestet) |
| Pausierte/gesperrte Konten | Ungewollter Kontakt | Ausgeschlossen (getestet) |

## 20.12.2026 – Play: Erklärung Full-Screen Intent
- Hauptfunktion «Sonstiger» (ehrlich: Partnersuche, Anrufe nur Zusatz), Vorab-Gewährung nein → auf neueren Android-Handys erscheint ein Anruf bei gesperrtem Bildschirm als Mitteilung mit Klingeln statt Vollbild. Gespeichert.
- «App zur Überprüfung senden» ist noch grau: erst die Schritte für die erste Veröffentlichung im Play-Dashboard erledigen («Release erstellen und veröffentlichen»). → Vor dem Start, zusammen mit allen Angaben (Store-Einträge DE/EN/AR, Einstufung, Zielgruppe 18+, Datenschutz, Werbung, Datensicherheit, Händlerstatus, Kategorie Dating).
- Dashboard (20.12.): kein Pflicht-Test mit 12 Testern nötig. Offen nur: Länder/Regionen auswählen, Produktions-Release erstellen → Vorschau → zur Überprüfung senden → veröffentlichen.

## 20.12.2026 – Begleitung im Chat (von der Gründerin freigegeben)
- Höchstens eine kleine ruhige Karte im Chat, passend zum Alter des Matches; jeder Schritt hat ein Zeitfenster (nicht nachgeholt):
  Tag 3 Gesprächsfrage (mind. 3 Nachrichten, «Frage nehmen» setzt sie ins Textfeld) · Tag 7 Wali einladen (nur Frau, ohne aktiven Wali) · Tag 10 Anrufen (beide erlauben Anrufe, noch kein Gespräch) · Tag 14 Fragen vor der Nikah · Tag 21 Treffen mit Familie an öffentlichem Ort + Sicherheitstipp (nur «Verstanden») · Tag 30 Erfolgsgeschichte (nur ohne bestehende).
- Ab Tag 7 nur, wenn beide in den letzten 7 Tagen geschrieben haben. «Ansehen»/«Später» blendet die Karte für immer aus (pro Person). Nie gleichzeitig mit den Sicherheits-Tipps. Keine Handy-Mitteilungen.
- Server: get_companion_step / dismiss_companion_step, private.companion_seen (nur Schritt + Zeit), Schalter Profil → «Hinweise im Chat» (profiles.companion_hints), Notschalter companion_enabled. Datenauskunft enthält «companion_hints_seen». Texte 7 Sprachen, Datenschutz DE/EN.
- Tests: DB 201/201, Jest 675/675, tsc sauber, Fingerprints unverändert → nur OTA. Testdaten: Match Karim↔Elif auf 14 Tage zurückgesetzt + 1 Demo-Nachricht von Elif (wird mit den Testdaten gelöscht).
- Auf dem iPhone getestet (Karim↔Elif, per SQL auf 14 bzw. 21 Tage gestellt): Nikah-Karte erscheint, «Fragen ansehen» öffnet die Nikah-Seite, danach weg; Familien-Karte mit «Verstanden» erscheint und verschwindet danach.

### Sicherheits-Check Begleitung
| Problem | Risiko | Lösung |
|---|---|---|
| Server liest Chats | Privatsphäre | Nur Anzahl/Zeitpunkt der Nachrichten, nie Inhalte; gespeichert nur gesehene Schritte |
| Fremde fragen Hinweise ab | Rückschlüsse auf Matches | Nur Beteiligte, nur angemeldet, Tabelle privat (getestet) |
| Zu aufdringlich | Nutzer genervt | Max. 1 Karte, jede nur einmal, abschaltbar, Notschalter (getestet) |
| Treffen-Tipp falsch verstanden | Sicherheit | Öffentlicher Ort, Familie/Wali, Adresse nicht zu früh teilen |

## 20.12.2026 – Android-Abschlusstests (alle bestanden)
- Leerer Chat auf Android richtig herum (nicht gespiegelt) ✔ (Test-Match Jenna↔Yusuf dafür auf «active» gesetzt – mit den Testdaten löschen).
- Videoanruf iPhone (Karim) → Android (Jenna) entsperrt ✔, Android gesperrt («Eingehender Videoanruf», danach wieder PIN) ✔, Android → iPhone gesperrt (CallKit) ✔. Bild und Ton beidseitig.
- Testkauf Nachrichten-Paket auf Android war schon am 19.12. erfolgreich (2 Käufe play_store, gutgeschrieben). Gold-Abo (18.12.) und Gold-Geschenk (19.12.) ebenfalls schon getestet.
- → Android ist fertig getestet. Offen nur noch iPhone-Testkäufe (nach Apple-Vertrag).

## 20.12.2026 – Grosser Sicherheits-Check vor dem Start (nur Bericht, nichts geändert)
- Bericht: `docs/sicherheits-check-start.md`. Datenbank, Speicher, Server-Funktionen, Bezahlen, Verifizierung, SMS, Schlüssel, Git-Verlauf, Sentry, Verwaltung geprüft: in Ordnung.
- Gefunden (warten auf OK): 1 Test-Nummern mit festem Code (54, bis 31.01.2027) vor dem Start auf 1 Prüfkonto reduzieren · 2 E-Mail-Anmeldung nur für Admin · 3 Website-Adresse localhost → shasha.expo.app · 4 Vorname nach Verifizierung (Entscheid) · 5 npm audit: nicht ausnutzbar, beim nächsten Build aktualisieren · 6 net-Rechte optional · 7 bekannt: iPhone-Klingeln 35 s.

- 20.12. umgesetzt (OK Gründerin): Punkt 3 behoben (Website-Adresse https://shasha.expo.app, Weiterleitung nur /admin). Punkt 2 war ein Irrtum – Regel guard_email_signup besteht schon, jetzt mit Test 500. Punkt 6 nicht möglich (Rechte gehören Supabase, ignoriert), von aussen nicht erreichbar → bleibt.

## 20.12.2026 – Google Play: Länder gewählt
- «Verwaltete Veröffentlichung» lässt sich vor der ersten Veröffentlichung nicht einschalten → Android erst zur Prüfung senden, wenn alles fertig ist (zusammen mit Apple; Prüfung neuer Apps einige Tage bis ca. 1 Woche einplanen).
- 32 Länder ausgewählt und gespeichert (= SMS-Länder ohne Indien): CH, DE, AT, FR, IT, NL, BE, GB, SE, DK, NO, ES, TR, XK, BA, MK, AL, AE, SA, QA, KW, BH, OM, EG, MA, DZ, TN, PK, BD, ID, MY, SG.
- Offen USA/Kanada: Absendername in +1 verboten. Idee: Anmelde-Codes für +1 über Vonage Verify v2 mit eigenem Code (nur Preismodell «Conversion»; Vonage nutzt eigene zugelassene Kurznummern). Nächste Schritte: Preismodell im Vonage-Dashboard prüfen (Gründerin), Test mit echter US/CA-Nummer, dann sms-hook für +1 umstellen und Länder ergänzen. Indien: Absender-Anmeldung (DLT) nötig.
- 20.12.: Vonage-KI: «Conversion» ist das Standard-Preismodell (eigener Code möglich); ob Verify +1 ohne eigene 10DLC/Toll-free-Anmeldung zustellt, unklar → Anfrage an menschlichen Vonage-Support abgeschickt (Konto 97dceaa0). Warten auf Antwort, bis dahin nichts bauen. Vonage-Guthaben nur 8.84 € → vor dem Start aufladen + Auto-Aufladung.
- 20.12.: Prüf-Dateien in docs/pruefung: religiöse Texte (Imam), arabische Texte (an Prüfer geschickt), Rechtstexte DE mit 7 Fragen (geht Montag an den Anwalt der Gründerin; Entscheid geändert: früher schicken, da kaum noch Änderungen).
- ✅ 20.12.: Religiöse Texte vom Imam geprüft: alles richtig, keine Änderungen.

## Starttag-Checkliste (20.12.)
- `docs/starttag-checkliste.md`: Reihenfolge vor Einreichung, Aufräumen, Einreichen, Starttag.
- `scripts/launch-cleanup.mjs`: Probelauf zählt nur. `run` nur nach OK der Gründerin (nicht ausgeführt).
- Probelauf: 2 Testkonten, 7 angefangene Anmeldungen, 3 Beispiel-Geschichten, 2 Festtags-Tests; Prüfkonto Karim bleibt (versteckt), 50 Demo-Profile bleiben, Testnummern 54 → 1.
- Entschieden: eigenes Konto «Cigdem» wird beim Aufräumen mitgelöscht (nur Konten vor 21.12.). Demo-Profile bleiben für App-Prüfungen (entschieden 20.12.); Kontrolle am Starttag mit echtem Konto.
- Sicherheits-Punkt 4 (Vorname nach Verifizierung änderbar): so lassen (Entscheid 20.12.).
- Partner rund um die Nikah (Hochzeitsplaner, Caterer, Brautgeschäfte): verworfen (Entscheid 20.12.).

## Stand 21.12.
- Apple: Bankkonto eingetragen (Cigdem). Nächster Schritt: Vertrag «Bezahlte Apps» aktiv → Sandbox-Kauftest iPhone.
- Rechtstexte an Anwältin geschickt. Arabisch: Rückmeldung offen.
- Vonage-Antwort USA/Kanada: ohne eigenen Absender nur geteilte Kurznummer (unzuverlässig, Kanada gar nicht empfohlen).
  Empfehlung Vonage: US-Toll-free-Nummer registrieren (deckt USA + Kanada), als «from» im SMS-Schritt von Verify v2.
  10DLC nur USA (nach Kanada max. 500/Tag). Konto 97dceaa0 hat Verify-Conversion-Preismodell → eigener «code» möglich,
  danach immer Check-Endpunkt mit PIN aufrufen. Noch nichts gebaut; USA/Kanada nach dem Start.
- iPhone-Kauftest: noch «Bald buchbar». ASC-Abos vollständig, RevenueCat-Angebot default korrekt (Apple+Google je Paket). Vermutlich Apple-Verzögerung nach Bankkonto (bis 24 h). Neuer Test am 22.12. mit Amina.
- Entscheid 21.12.: Prüfkonto Karim verliert Test-Gold beim Aufräumen (Prüfer sollen Abo-Kauf sehen). Sandbox-Kauf schaltet Gold frei, weil Karim is_tester ist.
- 22.12.: Anwältin-Prüfung (3500 CHF) abgelehnt, Start vorerst ohne Rechtsprüfung und ohne arabische Korrektur (Entscheid Gründerin).
  Interne Notiz «[ZU PRÜFEN: Art. 406a OR]» aus Nutzungsbedingungen DE/EN gelöscht (war für Nutzer sichtbar). Jest 675/675, tsc ok. OTA nötig.
  Später günstig: nur Art. 406a OR + Einwilligung Religionsdaten prüfen lassen.
- 22.12.: Profil → «Rechtliches, Daten & Konto» öffnet jetzt eigene Seite /legal-account (vorher Startseite, wirkte wie abgemeldet). Hinweistext in 7 Sprachen. Jest 676/676, tsc ok. OTA.
- 22.12.: AGB 2. «Wer mitmachen darf»: «ernsthaft eine Ehe suchen» → «eine ernsthafte Verbindung suchen» (DE/EN), damit es nicht nach Ehevermittlung aussieht.
- 22.12.: iPhone-Kauftest erfolgreich: Amina kauft gold.1m (App Store, Sandbox), Server: subscriptions active, is_gold true. Preise in USD wegen Sandbox-Konto-Land.
- 22.12.: iPhone Einmalkäufe ok: gift.1m (Code erstellt), note.1 (Guthaben gutgeschrieben). Alle Käufe auf iPhone und Android getestet.
- 22.12.: Entdecken: nach Interesse (auch mit Nachricht) bleibt das Profil stehen («Interesse gesendet ✓» + «Nächster Vorschlag»), für alle. Gold: Zurück-Knopf zeigt auch das letzte Profil nach Interesse nochmals (nur ansehen, Interesse bleibt; nur Client, keine Server-Änderung nötig). 7 Sprachen. Jest 676/676, tsc ok. OTA.
- 22.12.: «Heute sorgfältig für dich ausgewählt» in Entdecken entfernt (7 Sprachen), damit es nicht nach Vermittlung (Art. 406a OR) klingt. «Heute ausserhalb deines Filters» bleibt. OTA.
- 22.12.: Getestet auf iPhone: Interesse → Profil bleibt, Nächster Vorschlag, Gold-Zurück, Text «ausgewählt» weg.
- 22.12.: «Abmelden» auf Seite Rechtliches, Daten & Konto ergänzt (fehlte seit eigener Seite). OTA.
- 22.12.: Bei sofortigem Match zeigt Entdecken «Match ✓» statt «Interesse gesendet ✓» (7 Sprachen). OTA.
- 22.12.: Stream auf Production umgestellt (gleiche App/Keys, zurück jederzeit möglich), Testanruf ok. Tarif Video Build gratis + 100 $/Monat Gratisverbrauch.
- 22.12.: ASC Einmalkäufe (note.1, note.3, gift.1m, gift.3m) vollständig: Verfügbarkeit alle Länder ergänzt, Lokalisierung DE/EN/AR. Status wie Gold-Abos «In Vorbereitung zur Übermittlung». note.3 bleibt (3er-Paket).
- 27.12.: Testdaten aufgeräumt (launch-cleanup run): Jenna/Cigdem/Amina gelöscht, 7 offene Anmeldungen + 1 alte Testnummer ohne Profil, 3 Geschichten, 2 Festtags-Tests. Karim versteckt, ohne Gold. Nur Karims Testnummer (bis 31.01.2027). Skript-Fix: PATCH braucht auch sms_test_otp_valid_until. Admin-Login (E-Mail) unangetastet.
- 27.12.: Store-Texte DE/EN/AR neutral (keine Vermittlung, «Ziel Ehe» bleibt); Store-Bilder 1/3/7 angepasst; Prüferhinweise neu (Karim statt Amina).
- 27.12.: Apple-Einreichung: iOS 1.0 (Build 25) + Abo-Gruppe shayra. Gold + 3 Abos + 4 Einmalkäufe = 9 Elemente zur Prüfung übermittelt (21:59). Preis gratis, 31 Länder, nur iPhone (kein Mac/Vision Pro), manuell veröffentlichen. Datenschutz-URL für Arabisch ergänzt. Altersfreigabe 18+.
- 27.12.: Google Play Store-Eintrag DE/EN/AR neutral (Texte, Vorstellungsgrafik «Ernsthaft & halal kennenlernen», Bilder 1/3/7 neu; play-store/). Werbe-ID: Nein. Neue Seite /legal/child-safety (Kinderschutz DE+EN) online, Play-Erklärung Kinderschutz.
- 27.12.: Android Build 9 vorbereitet: Patches entfernen READ_MEDIA_IMAGES (expo-screen-capture; wurde nie angefragt, Android 13 erkannte Screenshots ohnehin nicht) und den MediaProjection-Dienst (Bildschirmübertragung, nicht genutzt) aus den Android-Manifesten. fingerprint.config.js ignoriert genau diese 2 Patch-Dateien → Fingerprints unverändert (iOS 91086b1 = Build 25 bei Apple in Prüfung, Android 5efdc35). Offen: Play-Erklärung «Dienste im Vordergrund» (phoneCall/microphone/camera/mediaPlayback) mit Video eines Anrufs.

### 28.12. – Android Build 10 vorbereitet (Fotos-Berechtigung wirklich entfernt)
- Ursache: expo-screen-capture wird bei Android als fertiges Paket (local-maven-repo AAR) eingebunden; der Patch am Quell-Manifest in Build 9 griff deshalb nicht → Build 9 enthielt weiter READ_MEDIA_IMAGES.
- Lösung: Patch entfernt zusätzlich «publication» aus expo-module.config.json → Modul wird aus dem gepatchten Quellcode gebaut.
- Geprüft mit echtem Gradle-Manifest-Merge (Release): mit Patch kein READ_MEDIA_IMAGES/READ_MEDIA_VIDEO; Gegenprobe ohne Patch zeigt READ_MEDIA_IMAGES. Dienste im Vordergrund unverändert (phoneCall/microphone/camera/mediaPlayback).
- Fingerprints: iOS 91086b1 unverändert (Apple-Build 25), Android neu 0902916 → Build 10 nötig.
- Regel ab jetzt: vor jedem Android-Build fertiges Manifest prüfen, nicht nur Quellcode.

### 28.12. – Google Play: Build 10 intern + Produktion eingereicht
- Build 10 (Datei selbst geprüft mit bundletool: kein READ_MEDIA_*) im internen Test veröffentlicht.
- App-Inhalte: «Alles erledigt», 14 Erklärungen (Dienste im Vordergrund mit Drive-Video, Kinderschutz, Werbe-ID …). Fotos/Videos-Erklärung entfällt.
- Anmeldedaten: Prüfkonto +41790000004 (Code = Apple-Passwortfeld), Anleitung ergänzt.
- Produktions-Release 10 (1.0.0) mit «Verwaltete Veröffentlichung» (geht erst nach Klick live). Länder: 31 (+ Bangladesch, falls in der Liste gefunden).
- Offen: Google-Prüfung (1–7 Tage), Apple-Prüfung; danach gemeinsam veröffentlichen.

### 28.12. – SMS: keine Codes mehr an Festnetz-/Fantasienummern (live)
- Vonage: Auto-Reload abgelehnt (neues Konto), Tages-Grenze 10 € → Ticket mit Vorlagen, Firma, UID vorbereitet (sie sendet es). Low-balance-Warnung bei 20 € eingeschaltet.
- SMS-Logs geprüft: 21 SMS seit 8.12., kein Betrug (eigene Tests, Prüfer, 2 Festnetz-Versuche von Google-Robotern).
- sms-hook: libphonenumber-js 1.13.19 (max); keine SMS an FIXED_LINE/Sondernummern/ungültige Nummern → «invalid phone» → App «Nummer ungültig». Handy-Nummern unverändert. Kein App-Update nötig.
- Deploy Version 5 (Projekt ftqwvcghdjifdwbmqxvb), Test: Festnetz CH und Fantasienummer → 400 «invalid phone», keine SMS. Tests 6/6.

## 28.12.2026 – Store-Video (YouTube / Play / App Store) freigegeben
- `docs/store/video/shayra-store-video-{de,en,ar}.mp4`: 1920×1080, 30 fps, 44 s, mit Musik (instrumental, Oud/Darbuka, KI-generiert).
- Ablauf: Logo-Animation → Yusuf schreibt → Leyla antwortet → Gemeinsamkeiten → Vater liest als Wali mit → Fotos erst bei gegenseitigem Interesse → 12 Fragen vor der Nikah → Hochzeit Leyla & Yusuf (Ring) → Logo + Stores.
- Alle Personen KI-generiert (Everygen, Kling 3.0 Turbo / Nano Banana 3), keine echten Menschen. Kein Vermittlungs-Wording.
- Zusammenbau: `scripts/store-video-render.py` (braucht die Film-Clips im Arbeitsordner, nicht im Repo).
- Offen: Cigdem lädt bei YouTube hoch und trägt den Link in Google Play ein. Apple nimmt nur App-Vorschau-Videos im Hochformat (eigenes Format, später).

## 28.12.2026 – Werbevideo (kurz) freigegeben
- `docs/store/video/shayra-werbevideo-{de,en,ar}-{quer,hoch}.mp4`: 27 s. Quer 1920×1080 (YouTube, Google Play), hoch 1080×1920 (Instagram, TikTok, Shorts).
- Ablauf: Yusuf schreibt («Er sucht etwas Ernsthaftes.») → Leyla («Sie auch.») → Match-Animation wie in der App («Gegenseitiges Interesse!», Werte-Match 94 %) → animierter Chat → Vater liest als Wali mit → Foto wird scharf → Hochzeit Leyla & Yusuf → Logo + Stores.
- Moderne Musik mit leichtem arabischem Klang (KI, instrumental). Alle Personen KI-generiert.
- Wackeln beim Einblenden behoben (Szenen starteten nach der Überblendung neu). Die lange Version (`shayra-store-video-*.mp4`, 44 s) ist ebenfalls neu gerendert.
- Skripte: `scripts/werbevideo-render.py`, `scripts/store-video-render.py` (brauchen die Film-Clips im Arbeitsordner, nicht im Repo).
- Everygen-Credits: 58 von 200 übrig.

## 29.12.2026 – Werbevideo «Bald»-Versionen
- `docs/store/video/shayra-werbevideo-{de,en,ar}-{quer,hoch}-bald.mp4`: Schlusstext «Bald im App Store und bei Google Play», für Veröffentlichung vor dem Start. Am Starttag die Versionen ohne «-bald» veröffentlichen.
- Render: `BALD=1 python3 scripts/werbevideo-render.py <sprache> h|v`.

## 29.12.2026 – Apple: Freigabe erhalten 🎉
- App Store Review abgeschlossen (eingereicht 27.12.2026, 9 Elemente: Build 25 + Abos/Käufe). Status: bereit zur Veröffentlichung (manuell).
- App-Store-Link: https://apps.apple.com/app/shayra/id6845102005
- Noch nicht veröffentlicht. Wartet auf Google-Freigabe, dann gemeinsamer Starttag.

## 29.12.2026 – Werbevideo «Jetzt»: offizielle Store-Abzeichen
- Schlussbild der 6 «Jetzt»-Versionen (DE/EN/AR, quer/hoch) zeigt die offiziellen Abzeichen (Apple «Download on the App Store» schwarz, Google «Get it on Google Play»), App Store zuerst, gleiche Höhe, plus Markenhinweis.
- Abzeichen in docs/store/badges/. Bald-Versionen unverändert.

## 29.12.2026 – Social-Videos Paket 1 (ohne KI-Credits)
- 5 Kurzvideos × DE/EN/AR, 1080×1920: «3 Dinge», «Wali-Modus» (App-Texte), Umfrage Glaube/Charakter, Green Flags, «12 Fragen vor der Nikah – Frage 1» (App-Text). Ende jeweils «Bald im App Store und bei Google Play».
- docs/store/social/videos/, Skript scripts/social-video-render.py (nutzt werbevideo-render.py).

## 29.12.2026 – Social-Videos: Nikah-Folgen 2–5 mit KI-Alltagsszenen
- 4 Szenen (Kling 3.0 Turbo, 1080p, Startbilder Nano Banana 3 mit Leyla/Yusuf/Vater als Referenz), jeweils Familie dabei. 56 Credits.
- 12 Videos (DE/EN/AR) in docs/store/social/videos/shayra-social-nikah{2..5}-*.mp4; Rohclips in docs/store/social/clips/; Skript scripts/social-nikah-scene-render.py.

## 29.12.2026 – Social-Videos: Nikah-Folgen 6–12 (ohne Credits)
- 21 Videos (DE/EN/AR), Texte aus der App (nikah.topics). docs/store/social/videos/shayra-social-nikah{6..12}-*.mp4.

## 30.12.2026 – Social-Videos «Jetzt»-Fassung
- Alle 48 Social-Videos neu mit offiziellen Store-Badges (App Store + Google Play) und Markenhinweis: docs/store/social/videos-jetzt/. «Bald»-Fassungen bleiben in docs/store/social/videos/.
- Skripte: JETZT=1 python3 scripts/social-video-render.py … bzw. social-nikah-scene-render.py.

## 30.12.2026 – Lange YouTube-Videos (Querformat)
- 3 Videos × DE/EN/AR: «12 Fragen vor der Nikah» (2:47, mit 4 KI-Szenen), «So funktioniert shayra.» (1:14, echte Store-Bilder, Beispielprofile), «Was ist der Wali-Modus?» (0:56, Texte aus wali.*). Mit Jetzt-Schluss + Badges.
- Titelbilder 1280×720, Titel/Beschreibungen/Kapitel in docs/store/youtube-videos.md. Dateien docs/store/social/youtube/, Skript scripts/youtube-long-render.py.

## 30.12.2026 – Eigene Musik je Video
- Musik und Stimme (Stand 30.12.2026): Die 12 Nikah-Folgen (DE/EN/AR, Jetzt-Version in docs/store/social/videos-jetzt) haben eine Sprecherstimme von ElevenLabs (DE Mone/Jakob, EN Alexis/Alexander, AR Kuwther Salman/Riyadh; ungerade Folgen Frau, gerade Mann; Texte in docs/store/social/voiceover-texte.json) und leise heitere Gitarren-/Klaviermusik (Lyria). Wenn die Stimme länger ist, bleibt das Fragebild länger stehen (scripts/social-voiceover-mix.py). Auch die Shorts «3 Dinge», «Wali», «Umfrage», «Flaggen» (Wali/Flaggen Männerstimme, sonst Frau; Hauptteil wird langsamer, wenn die Stimme länger ist: scripts/social-voiceover-mix-shorts.py) und die 9 langen YouTube-Videos (Nikah abwechselnd Frau/Mann, «So funktioniert shayra» Mann, Wali Frau; jeder Abschnitt so lang wie seine Stimme: VO=1 scripts/youtube-long-render.py, dann scripts/youtube-voiceover-mix.py) haben Stimme und dieselbe leise Musik. Texte: docs/store/social/voiceover-texte-weitere.json. Werbevideos behalten ihre Musik. YouTube-Titelbilder unverändert. Startbild: Die ersten 0,5 s aller 57 Videos zeigen sofort die Fragekarte bzw. den Titel statt Schwarz, damit TikTok/Instagram ohne eigenes Titelbild eine gute Vorschau zeigen (scripts/video-startbild.py).

## 31.12.2026 – Ehe-Ratgeber-Videos mit KI-Personen (DE/EN/AR)
- 10 Themen × DE/EN/AR = 30 Hochformat-Videos (31–43 s): KI-Frau mit Kopftuch (5 Themen: welchen Mann nicht heiraten, Mann glücklich machen, Kindererziehung, Kind und Karriere, Familie des Mannes) und KI-Mann (5 Themen: welche Frau heiraten, Frau unterstützen wenn emotional, Haushalt, Familie mit Liebe führen, Rechte der Frau auch gegenüber seiner Familie).
- Aufbau: sprechender KI-Clip (ElevenLabs, heygen-avatar6-turbo) mit Titel, dann 4 Tipp-Karten + Zitat (Koran/Hadith) bei weiterlaufender Stimme, Schluss-Clip «Was denkst du? Schreib es in die Kommentare.» und Store-Schlussbild. Hinweis «KI-generiert» in jedem Video, Untertitel, leise Musik.
- Stimmen wie bisher (DE Mone/Jakob, EN Alexis/Alexander, AR Kuwther Salman/Riyadh); im Arabischen Frau mit weiblicher, Mann mit männlicher Anrede.
- Dateien: docs/store/social/ehe/shayra-ehe-{frau1..5,mann1..5}-{de,en,ar}.mp4. Texte und Einstellungen: scripts/ehe/ (texts_*.json, cfg_*.json, ehe.py; mkcfg.py baut die Einstellungen aus den Wortzeiten). Die KI-Clips selbst liegen nicht im Repo.
- Titelbilder 1080×1920 (Person, Frage, Untertitel, «shayra.», KI-Hinweis): docs/store/social/ehe/titelbilder/, Skript scripts/ehe/cover.py. Für TikTok/Instagram als Titelbild hochladen; YouTube Shorts: Bild im Video wählen.
- Post-Texte für Buffer (YouTube-Titel, Text mit Hashtags, YouTube-Tags, erster Kommentar): docs/store/social/ehe/texte/texte-{de,en,ar}.md, Skript scripts/ehe/posts.py (baut auch die 3 Ordner mit Videos und Titelbildern).
- Offen: Arabische Texte und religiöse Zitate von einer kundigen Person gegenlesen lassen.

## 31.12.2026 – Hauptzweig aktualisiert
- main auf den Stand von etappe-7/anrufe gebracht (Fast-Forward, keine Konflikte). Vorher geprüft: Typprüfung ok, App-Tests 678/678, Suche nach Schlüsseln und privaten Daten in Dateien und Verlauf ohne Fund. DB-Tests nicht neu gelaufen (keine Datenbank-Änderung seit 19.12., letzter Lauf 185/185).

## 01.01.2027 – Letzter Server-Check vor dem Start
- `npm run db:test` auf dem echten Server: **202 bestanden, 0 fehlgeschlagen**. Keine Testdaten übrig (Probelauf launch-cleanup: 0 Testkonten, 0 Geschichten, Karim versteckt, 50 Demo-Profile versteckt).
- Token: neuer Supabase-Token «shayra Tests» (nur Database, nur Projekt shasha, 30 Tage) als Netzwerk-Schlüssel der Umgebung. Node braucht `NODE_USE_ENV_PROXY=1 SUPABASE_ACCESS_TOKEN=proxy-injected`.
- Google Play: Einreichung 1 genehmigt, «Bereit zur Veröffentlichung» (verwaltete Veröffentlichung). Apple freigegeben. Start durch Gründerin.
