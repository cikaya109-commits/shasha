# shayra. – Funktionsbeschreibung und Bauplan

> Name geändert am 6.12.2026: aus «shayra» wird «shayra.» (klein geschrieben, mit Punkt als Schriftzug; im Fliesstext «shayra»). Stil, Farben und Schriften bleiben; ein neues Logo folgt.

Dec 6, 2026 · @Jenna

## Überblick

shayra ist eine Heirats-App für Musliminnen und Muslime weltweit: wenige, sorgfältig ausgewählte Vorschläge statt endlosem Swipen, geschützte Fotos und die Familie auf Wunsch dabei. Diese Beschreibung ist der Bauplan für die erste echte Version im App Store und bei Google Play.

| Punkt | Festlegung |
| --- | --- |
| Zielgruppe | Musliminnen und Muslime ab 18 Jahren mit ernsthafter Heiratsabsicht |
| Erste Märkte | Schweiz, dann EU, GCC-Raum und weltweit |
| Sprachen | Deutsch, Englisch, Französisch, Türkisch, Arabisch, Urdu, Indonesisch (Arabisch und Urdu von rechts nach links) |
| Plattformen | iPhone und Android aus einem gemeinsamen Code |
| Anbieterin | UniCKat Aesthetics GmbH oder eine eigene Gesellschaft für shayra (offene Frage) |
| Design | Stitch-Prototyp: Navy #1B2A41 und Weiss für Männer, Hellrosa #F2B8C6 und Weiss für Frauen mit Altrosa #B5657E als Akzent (Logo-Feld, Chips, Auswahl; für Text auf Weiss das dunklere #9A4F67), Gelb #F6C445 für Hauptbuttons, Gold #C9A24A für das Abo, Rot #E5484D für das Interesse-Herz; Ghost-Button: weisser Geist mit blauen Augen auf Navy (Männer) bzw. mit rosa Augen auf Rosa #E596AE (Frauen); Schriften Afacad Flux und Instrument Sans |
| Vorlagen | [Stitch-Prototyp](https://claude.ai/artifact/Nf4rvt57KnwfY5mfJeEZbA) (Design und Demo: Startseite «Demo – hier starten» mit Wahl Frau/Mann und Rundgang durch alle Funktionen) und [erster Prototyp](https://claude.ai/artifact/6FCND6rRSnzPbJ9dkP6V4w) (alle Funktionen) [Demo direkt im Prototyp-Modus starten](https://claude.ai/artifact/Nf4rvt57KnwfY5mfJeEZbA#play-Demo) |

**Grundprinzipien**

- Sicherheit ist immer kostenlos: Chat nach dem Match, Anrufe, Wali-Modus, Fotoschutz, Verifizierung, Melden und Blockieren.
- Fotos sind geschützt, bis beide Interesse gezeigt haben.
- Die Familie schlägt vor, die Person entscheidet.
- Daten zum Glauben sind besonders schützenswert: Antworten privat, nur das Ergebnis wird gezeigt.
- Ehrlichkeit auf den ersten Blick: Zivilstand, Kinder, Heiratszeitpunkt und Umzug stehen sofort im Profil.

## Ohne Entwickler bauen: so gehst du vor

Claude Code schreibt den Code, startet ihn und behebt Fehler. Du entscheidest, testest auf deinem Handy und gibst frei. Du musst nicht programmieren können, aber du brauchst etwa 5–10 Stunden pro Woche, Geduld beim Testen und die Bereitschaft, Fehlermeldungen einfach an Claude zurückzugeben.

### Einmalige Einrichtung (ca. 1 Tag)

1. **Claude Code** öffnen: im Browser unter claude.ai/code oder in der Claude-Desktop-App. Ein Pro- oder Max-Abo ist nötig; für ein Projekt dieser Grösse ist Max angenehmer.
2. **GitHub-Konto** erstellen (gratis) und ein privates Repository «shasha-app» (Repository-Name bleibt) anlegen. Dort liegt der Code mit allen Versionen, nichts geht verloren.
3. **Expo-Konto** erstellen (gratis). Expo baut die App in der Cloud, du brauchst keinen Mac.
4. **Expo Go** auf dein iPhone und ein Android-Handy laden. Damit siehst du jede Änderung sofort live.
5. **Supabase-Konto** erstellen, Projekt in der Region **Frankfurt (eu-central-1)** anlegen.
6. **Apple Developer** (99 USD/Jahr) und **Google Play Console** (25 USD einmalig) als Firma registrieren. Apple braucht dafür eine D-U-N-S-Nummer der Firma; das dauert 1–2 Wochen, also früh beginnen.
7. Diese Funktionsbeschreibung als Datei **SPEC.md** ins Repository legen (Export als Markdown). Claude Code liest sie bei jeder Etappe.

### So arbeitest du jeden Tag

1. Eine Etappe aus dem Fahrplan wählen und den Prompt dazu in Claude Code einfügen.
2. Claude erst einen Plan machen lassen («Zeig mir zuerst deinen Plan, noch nicht bauen»), lesen, dann freigeben.
3. Auf dem Handy in Expo Go testen. Was nicht stimmt, in eigenen Worten beschreiben oder einen Screenshot einfügen.
4. Fehlermeldungen unverändert kopieren und einfügen.
5. Wenn es läuft: «Bitte committen und pushen». So hast du immer einen Stand, zu dem du zurück kannst.
6. Nach jeder Etappe den Sicherheits-Prompt aus dem Abschnitt Sicherheit laufen lassen.

### Startprompt (einmal am Anfang)

```
Du bist mein technischer Mitgründer. Ich bin keine Entwicklerin.
Wir bauen die App «shayra» nach SPEC.md im Repository.

Technik (nicht abweichen ohne mich zu fragen):
- React Native mit Expo (TypeScript, Expo Router), Builds über EAS
- Supabase (Region Frankfurt): Auth, Postgres, Storage, Edge Functions, Realtime
- Row Level Security auf JEDER Tabelle, nie den service_role-Schlüssel in der App
- Sprachen über i18n-Dateien (de, en, fr, tr, ar, ur, id), Arabisch/Urdu rechts nach links
- Design-Tokens aus SPEC.md (Farben je Geschlecht, Schriften)

Arbeitsweise:
- Erkläre in einfachen Worten, was du tust, ohne Fachjargon.
- Mach vor jeder Etappe einen kurzen Plan und warte auf mein OK.
- Kleine Schritte, nach jedem Schritt sagst du mir, was ich auf dem Handy testen soll.
- Schreibe Tests für Regeln (Match, Fotoschutz, Preise, Altersgrenze).
- Lege Geheimnisse nur in .env bzw. Supabase-Secrets ab, nie im Code.
- Führe eine Datei PROGRESS.md mit erledigten und offenen Punkten.

Erste Aufgabe: Projekt aufsetzen, Expo-App mit Willkommens-Screen und Logo,
Verbindung zu Supabase testen, auf GitHub pushen. Zeig mir zuerst den Plan.
```

### Ehrlich: was ohne Entwickler schwierig ist

- **Sicherheit:** Eine Heirats-App speichert Fotos, Glaubensangaben und Ausweisdaten. Ein Fehler in den Zugriffsregeln kann alle Profile offenlegen. Gegenmittel: RLS-Regeln mit Tests, Sicherheits-Prompt nach jeder Etappe und vor dem Start ein **einmaliger Sicherheits-Check durch eine Fachperson** (Budget ca. CHF 2’000–5’000).
- **App-Review:** Apple lehnt Dating-Apps oft beim ersten Mal ab. Das ist normal; die Begründung an Claude geben und nachbessern.
- **Betrieb:** Nach dem Start braucht es jemanden für Meldungen, Verifizierungen und Support. Das ist kein Code-Thema, aber planbar (z. B. Teilzeit-Moderatorin).
- **Zeit:** Realistisch 4–6 Monate bis zur ersten Version im Store, wenn du regelmässig dranbleibst.

## Technischer Aufbau

Alles läuft über fertige Dienste, damit Claude Code möglichst wenig selbst bauen muss. Kein eigener Server.

| Baustein | Dienst | Wofür | Kosten am Anfang |
| --- | --- | --- | --- |
| App | React Native mit Expo, TypeScript | Ein Code für iPhone und Android | gratis |
| Builds und Updates | Expo EAS | App in der Cloud bauen, an Stores senden, kleine Updates ohne Review | gratis bis ca. 30 Builds/Monat |
| Konten, Daten, Fotos | Supabase (Frankfurt) | Login, Datenbank, Foto-Speicher, Echtzeit-Chat, Serverfunktionen | gratis, ab Start ca. 25 USD/Monat |
| SMS-Code | Twilio Verify (über Supabase Auth) | Telefonnummer bestätigen | ca. 0.05–0.10 USD pro SMS |
| Ausweis und Selfie | Veriff, Sumsub oder Persona | Echtheit prüfen, Lebendigkeitstest | ca. 1–2 USD pro Prüfung |
| Audio- und Videoanruf | Stream, Agora oder Daily | Anrufe im Chat, ohne Nummern zu tauschen | Gratis-Kontingent, danach nach Minuten |
| Abo und Zahlungen | RevenueCat + Apple/Google In-App-Kauf | Gold-Abo, Preise je Land, Testphase | gratis bis 2’500 USD Umsatz/Monat |
| Push-Nachrichten | Expo Notifications | Neue Matches und Nachrichten | gratis |
| Bildprüfung | Moderations-API (z. B. AWS Rekognition oder Sightengine) | Nacktheit und Fremdinhalte in Fotos erkennen | wenige Rappen pro Bild |
| Fehler-Meldungen | Sentry | Abstürze sehen, bevor Nutzerinnen sich beschweren | gratis |
| Webseite und Rechtliches | einfache Seite (z. B. Framer) | Datenschutz, AGB, Support-Kontakt, Konto-Löschung | ca. 10–20 CHF/Monat |

Die Preise sind Richtwerte; vor der Wahl auf der Seite des Anbieters prüfen.

**Wie die Teile zusammenspielen**

- Die App spricht nur mit Supabase. Supabase prüft bei jeder Anfrage mit Row Level Security, ob die Person diese Daten sehen darf.
- Alles mit Geheimschlüsseln (Ausweisprüfung, Anruf-Token, Bildprüfung, Abo-Webhooks) läuft in Supabase **Edge Functions**, nie in der App.
- Fotos liegen in einem privaten Speicher. Die App bekommt nur kurz gültige Links, und erst nach gegenseitigem Interesse die unscharfen Versionen ersetzt durch scharfe.
- RevenueCat meldet Käufe per Webhook an Supabase; dort wird `is_gold` gesetzt. Die App vertraut nie einem lokalen «ich habe bezahlt».
- Der Chat nutzt Supabase Realtime; Sprachnachrichten werden als Audiodatei im privaten Speicher abgelegt.

## Bildschirme und Funktionen

Die Bildschirme folgen dem Stitch-Prototyp. «MVP» heißt: gehört in die erste Store-Version.

**Frauen- und Männer-Version**

Die Demo zeigt jeden Bildschirm in zwei Versionen (Männer: Navy, Frauen: Altrosa). In der echten App ist das **ein** Bildschirm mit einem Farbschema je Geschlecht, nicht zwei getrennte Bildschirme. Unterschiede im Inhalt:

| Bereich | Männer | Frauen |
| --- | --- | --- |
| Farben | Navy #1B2A41, Weiss | Altrosa #B5657E / #8E4A61, Hellrosa, Weiss |
| Entdecken und Match | sieht Frauen-Profile | sieht Männer-Profile |
| Profil | «Meine ideale Partnerin», Einkommen optional | «Mein idealer Partner», Bedeckung und Mahr optional |
| Verifizierung | Selfie-Check | Selfie-Check oder Video-Termin mit einer Mitarbeiterin bei Niqab |
| Gold-Filter | u. a. Bedeckung | u. a. Grösse |
| Ghost-Modus | Gold | in der Schweiz und im GCC-Raum gratis |
| Familie | schlägt Frauen vor | schlägt Männer vor |
| Texte | Melden, Anruf usw. mit «sie/ihr» | mit «er/ihn» |

| Bildschirm | Was er kann | MVP |
| --- | --- | --- |
| Willkommen | Animiertes Logo (zwei Herzen unter dem Schirm finden sich), Slogan in Gelb, Sprache wählen, «Ich bin eine Frau / ein Mann» | ja |
| Registrierung | Telefonnummer mit Ländervorwahl, SMS-Code, Geburtsdatum (ab 18), Zustimmung zu AGB, Datenschutz und Verarbeitung der Glaubensangaben | ja |
| Profil anlegen | Fotos (bis 6), Vorname, Alter, Wohnort, Nationalität mit Flagge, Beruf, Ausbildung, Grösse, Gewicht (optional), Zivilstand (ledig, geschieden, verwitwet), Kinder, Heiratszeitpunkt, Umzugsbereitschaft, Sprachen, Über mich, Mein idealer Partner | ja |
| Profil – nur Frauen | Kopftuch/Niqab (eigene Angabe), Mahr-Vorstellung optional und privat | ja |
| Profil – nur Männer | Einkommensspanne optional | ja |
| Werte-Fragebogen | 10 Fragen in 6 Kategorien (Glaube, Familie, Rollen, Zukunft, Lebensstil, Kommunikation): eigene Antwort, akzeptierte Antworten, Wichtigkeit | ja |
| Entdecken | Tägliche Vorschläge als Karten mit Zähler (z. B. «1 von 6»), Fotos unscharf, Werte-Übereinstimmung in %, Verifiziert- und Tazkiya-Abzeichen, Über mich, idealer Partner bzw. ideale Partnerin, Eckdaten. Interesse über ein rotes, leise pochendes Herz an der Fotokante (scrollt mit), unten nur dezent «Überspringen» mit X | ja |
| Profil ansehen | Alle Angaben, gemeinsame Werte, Melden und Blockieren | ja |
| Suche und Filter | Alter, Region, Nationalität, Zivilstand, Kinder, Heiratszeitpunkt, Umzug; für Männer zusätzlich Kopftuch/Niqab, Grösse | ja (Grundfilter), Rest Gold |
| Matches | Liste gegenseitiger Interessen, neue oben | ja |
| Chat | Text, Sprachnachrichten, Wali sieht mit (wenn aktiv), Audio-/Videoanruf, Melden | ja |
| Anruf | Timer, Stumm, Kamera an/aus, Auflegen, keine Nummern sichtbar | ja |
| Melden | Gründe wählen, Freitext, Blockieren-Schalter, Bestätigung | ja |
| Verifizierung | Telefon, Selfie mit Lebendigkeitstest, Ausweis; Niqab-Option mit Termin bei einer Mitarbeiterin | Telefon + Selfie ja, Ausweis Phase 2 |
| Familienkonto (Wali) | Einladen per Link, Rechte wählen (Chats mitlesen, Profile vorschlagen), entfernen | Phase 2 |
| Ghost-Modus | Unsichtbar für alle, ausser für Personen, denen man Interesse zeigt | ja |
| Gold | Vergleich Gratis/Gold, 3 Laufzeiten, Preise je Markt, Testphase, Käufe wiederherstellen | ja |
| Einstellungen | Sprache, Benachrichtigungen, Fotos unscharf, Pause, Ghost, Wali, Datenschutz, Daten herunterladen, Konto löschen, Abmelden | ja |
| Hilfe | FAQ, Kontakt, Sicherheits-Tipps fürs erste Treffen | ja |
| Tazkiya – Empfehlungen | Bis zu 3 Bürgende per Link einladen, Status (wartet/bestätigt), erinnern, Empfehlung im Profil zeigen oder ausblenden; im fremden Profil Abzeichen «X Empfehlungen», Name und Beziehung sichtbar, Text erst nach Match | ja |
| Fokus-Regel | Karte «Fokus-Regel · X von 3» in Matches; im Chat ⋯ → «Gespräch freundlich beenden» mit respektvoller Standardnachricht | ja |
| Nachrichten-Hinweise | Rote Zahl am Tab «Matches» mit Anzahl ungelesener Nachrichten; Einblendung oben «Neue Nachricht von …» mit Vorschau, Tipp öffnet den Chat, X schliesst; ausserhalb der App Push-Nachricht | ja |
| Eigenes Profil (Frauen und Männer) | Eigene Version je Geschlecht und Farbe; Karte «Über mich» und «Mein idealer Partner» bzw. «Meine ideale Partnerin» direkt bearbeitbar (max. 500 Zeichen), Tazkiya-Zeile, Einstellungen | ja |
| Gegenseitiges Interesse (Match) | Animation: Schirm aus dem Logo schwebt ein, blaues Herz von links und rosa Herz von rechts treffen sich darunter und pochen; danach kurzer Konfettiregen (ca. 3–4 s). Werte-Match, «Fotos sichtbar», «Nachricht schreiben», «Später» | ja |

**Gratis und Gold**

| Funktion | Gratis | Gold |
| --- | --- | --- |
| Tägliche Vorschläge | 5 | 25 |
| Chat, Anrufe, Sprachnachrichten nach Match | ja | ja |
| Wali, Fotoschutz, Verifizierung, Melden | ja | ja |
| Sehen, wer Interesse gezeigt hat | nein | ja |
| Erweiterte Filter | nein | ja |
| Ghost-Modus | Frauen in Schweiz und GCC gratis | ja |
| Profil hervorheben (1× pro Woche) | nein | ja |
| Lesebestätigung | nein | ja |

Die Zahlen der Vorschläge sind Startwerte und lassen sich in der Datenbank ändern, ohne neue App-Version.

## Regeln und Logik

Diese Regeln muss Claude Code genau so umsetzen und mit Tests absichern.

### Wer wen sieht

- Frauen sehen nur Männer, Männer nur Frauen.
- Nur Personen ab 18, mit bestätigter Telefonnummer und vollständigem Profil (mindestens 1 Foto, Pflichtfelder).
- Nicht angezeigt werden: Blockierte (in beide Richtungen), pausierte Konten, Personen im Ghost-Modus, bereits bewertete Profile der letzten 30 Tage, gesperrte Konten.
- Ein Dealbreaker aus dem Werte-Fragebogen schliesst ein Profil ganz aus, in beide Richtungen.

### Werte-Übereinstimmung

Für jede Frage gibt eine Person an: ihre eigene Antwort, welche Antworten sie beim Gegenüber akzeptiert, und wie wichtig ihr das ist.

| Wichtigkeit | Gewicht |
| --- | --- |
| Wenig | 1 |
| Wichtig | 10 |
| Sehr wichtig | 50 |
| Dealbreaker | 50 und Ausschluss bei Nicht-Treffer |

1. Aus Sicht von A: Summe der Gewichte der Fragen, bei denen Bs Antwort in As akzeptierten Antworten liegt, geteilt durch die Summe aller Gewichte von A.
2. Dasselbe aus Sicht von B.
3. Übereinstimmung = Wurzel aus (A-Wert × B-Wert), gerundet in Prozent.
4. Nur Fragen zählen, die beide beantwortet haben; unter 5 gemeinsamen Fragen wird kein Prozentwert gezeigt.
5. Die einzelnen Antworten bleiben privat. Gezeigt werden nur der Prozentwert und die Themen mit Übereinstimmung (z. B. «Kinderwunsch, Wohnort»).

### Fotos

- Standard: Fotos für Nicht-Matches unscharf, auf dem Server erzeugt (nicht nur in der App verschwommen).
- Scharf erst nach gegenseitigem Interesse. Die Person kann die Unschärfe auch ganz abschalten.
- Screenshots im Chat und auf Profilen werden wo möglich blockiert (Android) bzw. erkannt und gemeldet (iPhone).

### Wali-Modus

- Wenn aktiv, sieht die eingeladene Person alle Chats der Nutzerin mit; das Gegenüber sieht das Hinweis-Abzeichen «Wali liest mit».
- Der Wali kann Profile vorschlagen, aber nie im Namen der Person schreiben oder Interesse zeigen.
- Die Nutzerin kann den Wali jederzeit entfernen.

### Ghost-Modus und Gold je Markt

- Ghost: unsichtbar in Entdecken und Suche; sichtbar nur für Personen, denen man selbst Interesse zeigt.
- Frauen in der Schweiz und im GCC-Raum erhalten Ghost gratis. In EU und UK verlangen Gleichstellungsregeln gleiche Preise für Frauen und Männer: dort ist Ghost für alle Teil von Gold.
- Markt = Land der App-Store-Konto-Region (nicht frei wählbar), damit niemand Preise umgeht.

| Markt | 1 Monat | 3 Monate | 12 Monate |
| --- | --- | --- | --- |
| Schweiz | CHF 19.90 | CHF 44.90 | CHF 119 |
| EU | € 19.99 | € 44.99 | € 119.99 |
| UK | £ 16.99 | £ 37.99 | £ 99.99 |
| Nordamerika | $ 19.99 | $ 44.99 | $ 119.99 |
| GCC | AED 79 | AED 179 | AED 449 |
| Türkei | ₺ 299 | ₺ 699 | ₺ 1’799 |
| Südostasien | RM 39.90 | RM 89.90 | RM 239.90 |
| Andere | $ 14.99 | $ 34.99 | $ 89.99 |

Preise werden in App Store Connect und Google Play pro Land hinterlegt; RevenueCat zeigt automatisch den passenden. Apple und Google behalten 15 % (Small Business Program bis 1 Mio. USD Umsatz) bzw. 15–30 %.

### Weitere Regeln

- Chat erst nach gegenseitigem Interesse. Erste Nachricht: max. 500 Zeichen, keine Links und keine Telefonnummern in den ersten 3 Nachrichten (automatisch ausgeblendet mit Hinweis).
- Sprachnachricht max. 60 Sekunden.
- Anruf nur nach Match und nur, wenn beide Anrufe erlauben.
- Nach 3 Meldungen von verschiedenen Personen: Konto automatisch pausiert bis zur Prüfung.
- Pause: Profil unsichtbar, bestehende Chats bleiben.
- Konto löschen: sofort unsichtbar, alle Daten nach 30 Tagen endgültig gelöscht (ausser was gesetzlich aufbewahrt werden muss, z. B. Rechnungsdaten).

### Tazkiya (Empfehlungen)

- Jede Person kann bis zu 3 Bürgende einladen. Die Einladung ist ein persönlicher Link, 14 Tage gültig.
- Bürgende bestätigen ihre Telefonnummer, die Beziehung (Imam/Lehrerin, Arbeitgeber, Freund der Familie, Studium, Nachbarschaft), seit wie vielen Jahren sie die Person kennen, und schreiben 1–3 Sätze (max. 400 Zeichen).
- Nicht erlaubt: Eltern, Geschwister, Ehepartner, und die eigene Telefonnummer. Eine Telefonnummer kann höchstens für 5 Personen bürgen (gegen Gefälligkeits-Netzwerke).
- Die Person kann eine Empfehlung ausblenden, aber nie den Text ändern.
- Andere sehen das Abzeichen «X Empfehlungen», Vorname mit Initiale, Beziehung und Jahre. Den Text sehen sie erst nach gegenseitigem Interesse.
- Wird ein Konto wegen Betrug gesperrt, werden die von ihm abgegebenen Empfehlungen zur Prüfung markiert.

### Fokus-Regel

- Höchstens 3 aktive Gespräche gleichzeitig, für Frauen und Männer gleich, auch mit Gold.
- Wer schon 3 aktive Gespräche hat, kann kein neues Interesse zeigen (auch nicht mit Nachricht): Die App zeigt vorher den Hinweis «Beende zuerst ein Gespräch freundlich». Kein Kauf von mehr Plätzen (Entscheid der Gründerin 19.12.2026: seriös bleiben).
- Ein Match zählt als aktives Gespräch, sobald er entsteht. Hat die andere Person beim Match schon 3 aktive Gespräche, bleibt er «wartend», bis ein Platz frei wird; beide sehen das. Wartende Gespräche zählen nicht in der Zahl am Tab.
- Ein Platz wird frei, wenn ein Gespräch freundlich beendet wird (Standardnachricht: «Danke für das Gespräch. Ich wünsche dir von Herzen alles Gute bei deiner Suche.») oder wenn 14 Tage niemand geschrieben hat (vorher Erinnerung).
- Gespräch wieder aufnehmen: nur nach «freundlich beenden», nur die Person, die beendet hat, darf fragen; innerhalb von 3 Tagen; nur einmal pro Gespräch; die andere Person muss zustimmen («Ja, gerne» / «Nein, danke»); beide brauchen einen freien Platz. Nach 14 Tagen Stille beendete Gespräche kann man nicht wieder aufnehmen (Entscheid der Gründerin 19.12.2026).
- Die Zahl 3 steht in app\_config und lässt sich ohne neue App-Version ändern.

### Benachrichtigungen

- Die Zahl am Tab «Matches» zeigt ungelesene Nachrichten plus neue Matches; sie verschwindet, sobald das Gespräch geöffnet wurde.
- In der App: Einblendung oben, höchstens eine gleichzeitig, verschwindet nach 6 Sekunden von selbst. Nicht während eines Anrufs.
- Ausserhalb der App: Push-Nachricht. Standard ohne Nachrichtentext («Neue Nachricht auf shayra»), damit niemand am Sperrbildschirm mitliest; Vorschau kann man in den Einstellungen einschalten.
- Ruhezeiten einstellbar (z. B. nachts und zu Gebetszeiten).

## Datenmodell

Die wichtigsten Tabellen in Supabase. Claude Code legt sie als Migrationen an; jede Tabelle bekommt Row Level Security.

| Tabelle | Inhalt | Wer darf lesen |
| --- | --- | --- |
| profiles | id, gender, birthdate, first\_name, city, country, nationality, job, education, height\_cm, weight\_kg, marital\_status, children, marriage\_timing, relocate, languages, about, ideal\_partner, cover (nur Frauen), income\_range (nur Männer), verified\_level, is\_paused, is\_ghost, is\_gold, market, lang, created\_at | Eigene Zeile voll; andere nur freigegebene Felder über eine Ansicht (View), nie Geburtsdatum, Telefon, Mahr |
| private\_details | user\_id, mahr\_note, phone | nur die Person selbst |
| photos | id, user\_id, path\_full, path\_blur, position, moderation\_status | Unscharfe Version: alle passenden Profile; scharfe: nur Matches und die Person selbst |
| value\_answers | user\_id, question\_id, own\_answer, accepted\[\], importance | nur die Person selbst (Prozentwert rechnet eine Serverfunktion) |
| likes | from\_id, to\_id, action (interest/pass), created\_at | nur from\_id |
| matches | id, user\_a, user\_b, created\_at, unmatched\_at | beide Beteiligten |
| messages | id, match\_id, sender\_id, type (text/voice), body, audio\_path, created\_at, read\_at | beide Beteiligten und aktive Walis |
| guardians | id, user\_id, guardian\_user\_id, can\_read\_chats, can\_suggest, status | Nutzerin und Wali |
| suggestions | guardian\_id, user\_id, suggested\_profile\_id | Nutzerin und Wali |
| blocks | blocker\_id, blocked\_id | nur blocker\_id |
| reports | id, reporter\_id, reported\_id, reason, note, match\_id, status | nur Moderation (Admin) |
| verifications | user\_id, type (phone/selfie/id/niqab), provider\_ref, status, checked\_at | Person selbst (nur Status), Admin |
| subscriptions | user\_id, product, store, expires\_at, status | Person selbst; geschrieben nur vom RevenueCat-Webhook |
| app\_config | key, value (z. B. daily\_free=5, daily\_gold=25) | alle lesend, nur Admin schreibend |

**Grundsätze**

- Glaubensangaben (value\_answers, cover) sind besonders schützenswerte Daten: separat speichern, nie an Analyse-Dienste senden.
- Profile anderer werden nur über eine Serverfunktion `get_daily_suggestions()` geholt, die alle Regeln aus dem Abschnitt Regeln anwendet. Die App fragt nie direkt «alle Profile» ab.
- Ausweisbilder speichert der Verifizierungsanbieter, nicht shayra. Bei shayra liegt nur das Ergebnis (bestanden/nicht bestanden).

**Zusätzliche Tabellen für Tazkiya und Fokus**

| Tabelle | Inhalt | Wer darf lesen |
| --- | --- | --- |
| endorsement\_invites | id, user\_id, token, name, relation, expires\_at, status (sent/used/expired) | nur user\_id; Einlösen über Serverfunktion mit Token |
| endorsements | id, user\_id, endorser\_phone\_hash, endorser\_name, relation, years\_known, text, is\_visible, created\_at | Person selbst voll; andere: Name, Beziehung, Jahre über View; text nur bei Match |
| matches (ergänzt) | status: active / waiting / ended, ended\_by, ended\_at | beide Beteiligten |

Die Telefonnummer der Bürgenden wird nur als Hash gespeichert, damit die Regel «höchstens 5 Empfehlungen pro Nummer» prüfbar ist, ohne die Nummer offenzulegen.

## Sicherheit, Datenschutz und Moderation

### Sicherheits-Prompt nach jeder Etappe

Diesen Prompt in Claude Code einfügen, bevor du eine Etappe als fertig betrachtest. Er ersetzt nicht die Fachperson vor dem Start, fängt aber die häufigsten Fehler ab.

```
Mach jetzt einen Sicherheits-Check der letzten Änderungen, als wärst du ein
externer Prüfer, der die App angreifen will:
1. Hat jede Tabelle RLS aktiv? Liste alle Policies und sag in einfachen Worten,
   wer was lesen/schreiben darf. Schreibe Tests, die beweisen, dass Nutzer A
   die Fotos, Nachrichten und privaten Daten von Nutzer B NICHT sieht.
2. Liegen irgendwo Schlüssel, Passwörter oder service_role im App-Code oder
   im Git-Verlauf?
3. Kann jemand über die App Felder ändern, die er nicht darf
   (is_gold, verified_level, gender, birthdate)?
4. Werden Fotos nur über kurz gültige Links ausgeliefert?
5. Gibt es Eingaben ohne Prüfung (Länge, Typ, Links)?
Zeig mir eine Liste: Problem, Risiko (hoch/mittel/tief), Vorschlag.
Behebe nichts, bevor ich OK sage.
```

### Datenschutz (Schweiz, EU, UK)

- **Rechtsgrundlagen:** Schweizer Datenschutzgesetz (DSG), für Nutzende in der EU die DSGVO, in UK die UK-GDPR. Angaben zum Glauben sind besonders schützenswerte Daten (DSG) bzw. besondere Kategorien (Art. 9 DSGVO): ausdrückliche Einwilligung bei der Registrierung, separat anklickbar.
- **Speicherort:** Supabase Frankfurt. Alle Dienste mit Datenverarbeitungsvertrag (DPA) abschliessen und im Verzeichnis der Bearbeitungstätigkeiten festhalten.
- **Rechte der Nutzenden:** Daten herunterladen und Konto löschen direkt in der App.
- **Datenschutzerklärung und AGB** in allen App-Sprachen; Vorlage von einer Fachperson prüfen lassen.
- **Ehe- und Partnerschaftsvermittlung:** In der Schweiz regeln Art. 406a ff. OR die entgeltliche Partnerschaftsvermittlung (u. a. Schriftform und Widerrufsrecht). Ob ein Abo-Modell wie Gold darunter fällt, rechtlich klären lassen.
- **Gleichbehandlung:** In EU und UK keine unterschiedlichen Preise oder Leistungen nach Geschlecht (siehe Ghost-Regel).
- Ich bin keine Juristin: Diese Punkte zeigen, was zu klären ist, und ersetzen keine Rechtsberatung.

### Moderation

- **Fotos:** Jedes neue Foto läuft durch die Bildprüfung. Nacktheit oder kein Gesicht im ersten Foto → automatisch abgelehnt mit Hinweis; Grenzfälle in die Warteschlange.
- **Texte:** Beleidigungen, Telefonnummern, Links und Geldforderungen werden erkannt und ausgeblendet oder zur Prüfung markiert.
- **Meldungen:** Ziel: Bearbeitung innerhalb von 24 Stunden. Einfache Admin-Seite (Claude Code baut sie in Etappe 7) mit Liste, Profilansicht, Aktionen: verwarnen, pausieren, sperren.
- **Betrugsschutz:** Neue Konten dürfen in den ersten 24 Stunden max. 20 Mal Interesse zeigen; gleiche Geräte-ID bei gesperrten Konten wird erkannt.
- **Sicherheits-Tipps** vor dem ersten Treffen: öffentlicher Ort, Familie informieren, nie Geld schicken.

## App Store und Google Play

### Was Apple bei einer Dating-App prüft

| Regel | Was shayra dafür hat |
| --- | --- |
| 1.2 Inhalte von Nutzenden: Filter, Melden mit rascher Reaktion, Blockieren, veröffentlichte Kontaktangaben | Bild- und Textprüfung, Melden-Screen, Blockieren, Support-Adresse in App und auf der Webseite |
| 4.3 Spam: Dating ist eine übersättigte Kategorie, nötig ist ein eigenständiges Angebot | In der Review-Notiz erklären: Heirat statt Dating, Wali-Modus, Fotoschutz, Werte-Übereinstimmung, Niqab-Verifizierung |
| 5.1.1(v) Konto in der App löschen | Einstellungen → Konto löschen |
| 3.1.1 Digitale Abos nur über In-App-Kauf | Gold über RevenueCat/Apple, Link zu AGB und Datenschutz auf dem Abo-Screen, Käufe wiederherstellen |
| 2.1 Vollständig und testbar | Demo-Konten (eine Frau, ein Mann) mit festem SMS-Code für das Review-Team |
| 5.1.1 Datenschutz | Datenschutz-Link, Privacy-Angaben («Nutrition Label») in App Store Connect korrekt ausgefüllt |
| Altersfreigabe | 18+ bzw. höchste Altersstufe, Altersabfrage bei Registrierung |

Quelle: [App Store Review Guidelines](https://developer.apple.com/app-store/review/guidelines/). Vor der Einreichung die aktuelle Fassung lesen lassen: «Lies die aktuellen Apple-Richtlinien und prüfe shayra Punkt für Punkt.»

### Google Play

- **Datensicherheit-Formular** ausfüllen (welche Daten, wofür, verschlüsselt, löschbar).
- **Konto-Löschung** zusätzlich über einen Web-Link anbieten (Seite auf der shayra-Webseite).
- Als **Organisation** registrieren: Neue private Entwicklerkonten müssen vor dem Start zuerst einen geschlossenen Test mit mehreren Testpersonen über zwei Wochen machen.
- Inhaltsbewertung-Fragebogen: Dating, Kontakt mit Fremden, In-App-Käufe.
- Quelle: [Google Play Developer Policy Center](https://play.google.com/about/developer-content-policy/).

### Einreichen Schritt für Schritt

1. Store-Texte in allen Sprachen (Claude schreibt sie), Screenshots aus der echten App (6.7″ iPhone und Android), App-Icon 1024 px.
2. `eas build --platform all` und `eas submit` (Claude Code führt das aus).
3. TestFlight (iPhone) und interner Test (Android) mit 10–20 Personen aus deinem Umfeld, mindestens 2 Wochen.
4. Review-Notiz an Apple: Zweck, Demo-Konten, wie Moderation funktioniert, wer Meldungen bearbeitet.
5. Bei Ablehnung: Text an Claude geben, nachbessern, neu einreichen. Antwort von Apple kommt meist innert 1–2 Tagen.

## Fahrplan mit Prompts pro Etappe

Jede Etappe endet mit: auf dem Handy getestet, Sicherheits-Prompt gelaufen, gepusht. Wochenangaben bei ca. 5–10 Stunden pro Woche.

| Etappe | Ergebnis | Wochen |
| --- | --- | --- |
| 1 Grundgerüst und Design | App startet, Logo-Animation, Farben je Geschlecht, Sprachen | 1–2 |
| 2 Registrierung und Profil | SMS-Login, Profil mit Fotos, Fragebogen | 3–4 |
| 3 Entdecken und Match | Tägliche Vorschläge, Fotoschutz, Werte-%, Matches | 3 |
| 4 Chat und Anrufe | Echtzeit-Chat, Sprachnachrichten, Anrufe, Push | 3 |
| 5 Sicherheit und Verifizierung | Melden, Blockieren, Selfie-Prüfung, Bildprüfung | 2 |
| 6 Gold und Ghost | Abo mit Preisen je Markt, Ghost-Regeln | 2 |
| 7 Admin und Rechtliches | Moderations-Seite, Konto löschen, Daten-Export, Webseite | 2 |
| 8 Test und Store | TestFlight, Fachperson-Check, Einreichung | 3–4 |
| Phase 2 (nach Start) | Familienkonto, Ausweis- und Niqab-Verifizierung, weitere Märkte | laufend |

### Etappe 1

```
Etappe 1 aus SPEC.md: Grundgerüst und Design.
- Design-Tokens als EIN Theme mit zwei Varianten (Männer Navy, Frauen Altrosa),
  gewählt nach Geschlecht im Profil; keine doppelten Bildschirme. Gelb für Hauptbuttons,
  Rot für das Interesse-Herz, Schriften Afacad Flux und Instrument Sans
- Texte mit Pronomen (er/sie) über i18n-Platzhalter
- Willkommens-Screen mit animiertem Logo (zwei Herzen unter dem Schirm
  bewegen sich aufeinander zu), Slogan, Sprachwahl, Frau/Mann-Auswahl
- i18n für alle 7 Sprachen, Arabisch/Urdu rechts nach links
- Navigation mit Tabs: Entdecken, Matches, Profil (noch Platzhalter)
Orientiere dich am Stitch-Prototyp (Screenshots füge ich ein).
```

### Etappe 2

```
Etappe 2: Registrierung und Profil.
- Supabase Auth mit Telefon und SMS (Twilio), Altersgrenze 18 serverseitig
- Tabellen profiles, private_details, photos, value_answers mit RLS und Tests
- Profil-Assistent in Schritten mit allen Feldern aus SPEC.md, je nach Geschlecht
- Foto-Upload (bis 6), Server erzeugt unscharfe Version
- Werte-Fragebogen mit eigener Antwort, akzeptierten Antworten, Wichtigkeit
- Einwilligung für Glaubensangaben separat
```

### Etappe 3

```
Etappe 3: Entdecken und Match.
- Serverfunktion get_daily_suggestions() mit allen Regeln aus «Wer wen sieht»
- Werte-Übereinstimmung genau nach Formel in SPEC.md, mit Tests
- Karten mit unscharfen Fotos, Zähler, rotes Herz an der Fotokante (Interesse),
  «Überspringen» unten, Match-Animation (Schirm schwebt ein, blaues und rosa Herz
  treffen sich darunter, pochen, dann ca. 3–4 s Konfettiregen mit Sternen)
- Matches-Liste; scharfe Fotos erst nach Match
- Grundfilter (Alter, Region, Zivilstand)
```

### Etappe 4

```
Etappe 4: Chat und Anrufe.
- messages-Tabelle mit RLS, Supabase Realtime
- Sprachnachrichten bis 60 s, im privaten Speicher
- Telefonnummern und Links in den ersten 3 Nachrichten ausblenden
- Audio-/Videoanruf mit [gewählter Anbieter], Token aus Edge Function
- Push-Nachrichten für Match und Nachricht (Standard ohne Textvorschau)
- Rote Zahl am Tab «Matches» und Einblendung «Neue Nachricht von …» in der App
```

### Etappe 5

```
Etappe 5: Sicherheit und Verifizierung.
- Melden-Screen und Blockieren wie im Prototyp, reports/blocks-Tabellen
- Auto-Pause nach 3 Meldungen
- Selfie-Verifizierung mit [Veriff/Sumsub/Persona] über Edge Function und Webhook
- Bildprüfung für jedes neue Foto, Textfilter
```

### Etappe 5b: Tazkiya und Fokus-Regel

```
Etappe 5b aus SPEC.md: Tazkiya und Fokus-Regel.
- Tabellen endorsement_invites, endorsements und matches.status mit RLS und Tests
- Einladungslink (14 Tage), Web-Seite für Bürgende ohne App: Telefon per SMS bestätigen,
  Beziehung, Jahre, Text; Regeln (keine engste Familie, max. 5 pro Nummer) serverseitig
- Tazkiya-Bildschirm wie im Stitch-Prototyp: Status, Erinnern, Ein-/Ausblenden
- Abzeichen und Abschnitt im fremden Profil; Text nur bei Match
- Fokus-Regel: max. aktive Gespräche aus app_config, Match-Status waiting/active/ended,
  «Gespräch freundlich beenden» im Chat-Menü, Auto-Ende nach 14 Tagen Stille mit Erinnerung
- Tests: A sieht Tazkiya-Texte von B erst nach Match; 4. Gespräch bleibt wartend
```

### Etappe 6

```
Etappe 6: Gold und Ghost.
- RevenueCat einbinden, Produkte 1/3/12 Monate
- Webhook setzt subscriptions und is_gold serverseitig
- Gold-Screen mit Preisen je Markt, Testphase, Käufe wiederherstellen
- Ghost-Modus mit Marktregel (Frauen Schweiz/GCC gratis, EU/UK für alle Gold)
- Limits aus app_config (5 gratis, 25 Gold)
```

### Etappe 7

```
Etappe 7: Admin und Rechtliches.
- Einfache Admin-Webseite (nur für meine Admin-Rolle): Meldungen, Profile,
  Fotos in Warteschlange, verwarnen/pausieren/sperren
- Konto löschen (sofort unsichtbar, nach 30 Tagen endgültig) und Daten-Export
- Seiten Datenschutz, AGB, Support, Konto-Löschung im Web
```

### Etappe 8

```
Etappe 8: Store-Vorbereitung.
- Alles aus dem Abschnitt App Store in SPEC.md Punkt für Punkt prüfen
- Demo-Konten mit festem Code, Store-Texte in allen Sprachen
- EAS Build und Submit für TestFlight und internen Google-Test
- Liste aller offenen Risiken für die externe Sicherheitsprüfung
```

## Checkliste und Kosten

### Vor dem Start

- [ ] Firma für shayra festgelegt, D-U-N-S-Nummer beantragt
- [ ] Apple Developer und Google Play Console als Organisation registriert
- [ ] Marke «shayra.» beim IGE (Schweiz) geprüft und angemeldet; Domain gesichert
- [ ] Datenschutzerklärung und AGB von einer Fachperson geprüft (inkl. Frage OR 406a ff.)
- [ ] Datenverarbeitungsverträge mit allen Diensten abgeschlossen
- [ ] Alle Tabellen mit RLS und Tests, Sicherheits-Prompt ohne offene «hoch»-Punkte
- [ ] Externe Sicherheitsprüfung gemacht und Befunde behoben
- [ ] Moderation geregelt: wer bearbeitet Meldungen innert 24 Stunden, auch am Wochenende
- [ ] Demo-Konten, Review-Notiz, Store-Texte und Screenshots bereit
- [ ] 2 Wochen Test mit 10–20 Personen, auch auf Arabisch und Türkisch
- [ ] Startplan für genug Frauen und Männer zum Start (z. B. Moscheen, Vereine, Instagram in der Schweiz)

### Kosten im ersten Jahr (Richtwerte)

| Posten | Einmalig | Pro Monat |
| --- | --- | --- |
| Claude Max (Bauphase, ca. 6 Monate) | – | ca. 100–200 USD |
| Apple Developer | – | 99 USD/Jahr |
| Google Play Console | 25 USD | – |
| Supabase Pro | – | 25 USD |
| Expo EAS (wenn Gratis-Kontingent nicht reicht) | – | 0–19 USD |
| SMS (bei 1’000 neuen Konten/Monat) | – | ca. 50–100 USD |
| Selfie-Verifizierung (1’000/Monat) | – | ca. 1’000–2’000 USD |
| Anrufe, Bildprüfung, Sentry | – | 0–100 USD am Anfang |
| Webseite und Domain | – | ca. 20 CHF |
| Rechtsberatung Datenschutz/AGB | ca. CHF 2’000–4’000 | – |
| Marke anmelden (IGE) | ab ca. CHF 550 | – |
| Externe Sicherheitsprüfung | ca. CHF 2’000–5’000 | – |
| Moderation (Teilzeit, ab Start) | – | je nach Pensum |

Ohne Moderation und Werbung rechnest du mit etwa **CHF 5’000–10’000 einmalig** und **CHF 200–400 pro Monat**, solange die App gebaut wird und nur wenige Konten hat. Bei 1’000 neuen Konten pro Monat steigen die laufenden Kosten auf etwa **CHF 1’300–2’500 pro Monat**, vor allem wegen der Verifizierung. Weniger kostet es, wenn die Selfie-Prüfung freiwillig ist, ein Abzeichen gibt und erst für den Chat Pflicht wird.

Alle Preise sind Schätzungen Stand Dezember 2026 und vor der Wahl beim Anbieter zu prüfen.

### Nächster Schritt

Etappe 0 erledigen (Konten, D-U-N-S, diese Datei als SPEC.md ins Repository), dann den Startprompt in Claude Code einfügen.
