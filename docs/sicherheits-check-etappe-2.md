# Sicherheits-Check Etappe 2

Datum: 6. Dezember 2026 · Geprüft mit dem Sicherheits-Prompt aus SPEC.md. Ich habe die App so angeschaut, als wollte ich sie angreifen.
**Status:** Bericht. Noch nichts behoben: Das passiert erst nach deinem OK.

## Was ich geprüft habe

1. **Datenbank:** Alle Tabellen, Zugriffsregeln (RLS), Rechte und Funktionen, direkt aus der laufenden Datenbank in Frankfurt ausgelesen.
2. **Supabase-Sicherheitsberater:** die automatische Prüfung von Supabase.
3. **Git-Verlauf:** alle 11 Commits, auf Schlüssel, Passwörter, `service_role` und Tokens durchsucht.
4. **Fertiges App-Paket:** das, was auf die Handys kommt, auf Schlüssel durchsucht.
5. **Angriffe von aussen** auf die echte App, mit zwei Testkonten (Opfer A, Angreifer X):
   - Daten von anderen lesen und ändern,
   - sich selbst Gold geben oder sich jünger machen,
   - Fotos von anderen holen, hochladen oder löschen,
   - gefälschte Anmeldung,
   - kaputte Bilder hochladen.
6. **Neue automatische Tests** (`supabase/tests/090_sicherheit.sql`). Sie prüfen die ganze Datenbank, nicht nur einzelne Tabellen. Eine neue, ungeschützte Tabelle in einer späteren Etappe fällt dadurch sofort auf.

## Wer darf was (in einfachen Worten)

| Daten | Die Person selbst | Andere Angemeldete | Besucher ohne Login | Server |
| --- | --- | --- | --- | --- |
| Profil | lesen; nur erlaubte Felder ändern | nichts (ab Etappe 3: ausgewählte Felder über eine Serverfunktion) | nichts | lesen |
| Telefon, Mahr (private Angaben) | lesen; nur die Mahr ändern | nichts | nichts | nichts |
| Zustimmungen | lesen | nichts | nichts | nichts |
| Foto-Liste | lesen | nichts | nichts | lesen, anlegen, löschen, Reihenfolge |
| Fotodateien (scharf/unscharf) | lesen | nichts (ab Etappe 3: unscharf für Vorschläge, scharf nach Match) | nichts | schreiben, löschen |
| Werte-Antworten | lesen, anlegen, ändern, löschen | nichts | nichts | nichts |
| Werte-Fragen, Einstellungen | lesen | lesen | nur Einstellungen lesen | – |

Niemand kann über die App Folgendes ändern: Gold, Verifizierung, Ghost, Markt, Geschlecht, Geburtsdatum, Telefon oder Foto-Freigabe. Das ist in der Datenbank getestet und von aussen nachgewiesen.

## Gefundene Punkte

| # | Problem | Risiko | Vorschlag |
| --- | --- | --- | --- |
| 1 | Beim Auslesen der Einstellungen hat Supabase den alten geheimen Signatur-Schlüssel des Projekts («JWT-Secret») mitgeschickt. Er steht jetzt im Gesprächsverlauf mit Claude. Er steht nicht im Code, nicht auf GitHub und nirgends sonst. Wer ihn hätte, könnte sich gültige Anmeldungen fälschen, bis hin zur Server-Rolle. | **hoch** (Schaden sehr gross, Wahrscheinlichkeit klein) | Auf die neuen Signatur-Schlüssel von Supabase umstellen und den alten Schlüssel widerrufen. Vorher die Serverfunktion auf die neuen Schlüssel umstellen. Dann auch die alten «legacy»-Schlüssel (anon/service_role) abschalten. Die App selbst nutzt schon den neuen Schlüssel. |
| 2 | Die Test-Telefonnummern +41 79 000 00 01 bis 04 mit festem Code 123456 sind im echten Projekt aktiv, gültig bis 30.06.2027. Wer die Nummern kennt, kommt in diese Testkonten. | heute **tief**, beim Start **hoch** | Vor dem Start entfernen. Für die Prüfung durch Apple nur ein Demo-Konto behalten. Steht schon auf der Start-Checkliste in PROGRESS.md. |
| 3 | «Kurz gültige Links»: Die App fordert 10-Minuten-Links an. Die Dauer bestimmt aber die App selbst. Nachgewiesen: Man kann sich einen Link machen, der 1 Jahr gilt. Heute nur für eigene Fotos. Ab Etappe 3 könnte jemand nach einem Match einen 1-Jahres-Link zum scharfen Foto erzeugen und weitergeben, auch nach Blockieren. | **mittel** (ab Etappe 3) | In Etappe 3 gibt nur eine Serverfunktion die Links aus, mit fester Dauer von 5–10 Minuten. Direkt auf die Ablagen darf dann nur noch der Server zugreifen. |
| 4 | Konto löschen: Die Einträge in der Datenbank verschwinden, die Fotodateien in den Ablagen bleiben aber liegen. | **mittel** (Datenschutz DSG/DSGVO) | Die Konto-Löschung (Etappe 7) läuft über eine Serverfunktion, die zuerst die Dateien löscht. Dazu eine regelmässige Suche nach verwaisten Dateien. |
| 5 | Die Zustimmung für Glaubensangaben ist «jederzeit widerrufbar», dafür gibt es aber noch keinen Weg. Beim Widerruf müssten Werte-Antworten und Kopftuch/Niqab gelöscht werden. | **mittel** (Datenschutz) | Bei den Einstellungen «Zustimmung widerrufen» einbauen. Das löscht diese Angaben und blendet das Profil aus, bis wieder zugestimmt wird. |
| 6 | SMS-Missbrauch: Sobald echte SMS verschickt werden (Twilio), können Betrüger massenhaft teure SMS auslösen («SMS-Pumping»). Heute: 5 Sekunden Mindestabstand pro Nummer, kein Roboter-Schutz. | heute **tief**, mit Twilio **mittel** | Mindestabstand auf 60 Sekunden setzen. Twilio Verify mit Betrugsschutz und Länder-Beschränkung nutzen, eventuell einen Roboter-Schutz (Captcha). |
| 7 | Freitexte («Über mich», idealer Partner, Beruf, Wohnort, Vorname, Mahr) prüft die App nur auf die Länge, nicht auf den Inhalt. Telefonnummern, Links oder Beleidigungen sind möglich. Damit liesse sich die Regel «Kontakt erst nach Match» umgehen. | **mittel** | Laut SPEC kommt der Textfilter in Etappe 5. Vorschlag: einen einfachen Filter für Telefonnummern, E-Mails und Links schon in Etappe 3, auf dem Server. |
| 8 | Bild-Bombe: Die Serverfunktion entpackt jedes Bild ganz. Eine kleine Datei mit riesiger Pixelzahl kann den Speicher der Funktion sprengen. Dann bricht nur diese eine Anfrage ab. Es gibt kein Datenleck, es kostet aber Rechenzeit. | **tief** | Bildgrösse vorher aus dem Dateikopf lesen und über 40 Megapixel ablehnen. |
| 9 | Kein Limit, wie oft man Fotos hochladen kann. Hochladen und Löschen in einer Schleife verursacht Kosten. | **tief** | Höchstens z. B. 30 Uploads pro Tag und Person. |
| 10 | Die Serverfunktion schickt bei einem Datenbankfehler die technische Fehlermeldung mit zurück. | **tief** | Nur den Fehlercode zurückgeben, Details nur ins Server-Protokoll. |
| 11 | Der Supabase-Berater warnt: 3 Funktionen mit erweiterten Rechten (Registrierung, Foto-Reihenfolge, Foto-Prüfung) können Angemeldete aufrufen. Das ist gewollt, und alle 3 prüfen selbst, wer fragt. Getestet. | **tief** | Die Foto-Prüfung in einen nicht öffentlichen Bereich der Datenbank verschieben, dann verschwindet eine Warnung. Die anderen zwei bleiben bewusst so. |
| 12 | Abhängigkeiten: 3 «mittlere» Meldungen, alle in Expo-Bauwerkzeugen (minimatch). Sie landen nicht in der App. | **tief** | Mit dem nächsten Expo-Update erledigen. |
| 13 | Die Web-Vorschau speichert die Anmeldung im Browser-Speicher. Die Handy-App nutzt den verschlüsselten Schlüsselbund. | **tief** | Kein Handlungsbedarf, solange es keine öffentliche Web-Version gibt. |

## Bestätigt in Ordnung

- RLS ist auf allen 7 Tabellen aktiv. Ein Test prüft das künftig automatisch für jede neue Tabelle.
- Besucher ohne Login können nur die Einstellungen lesen (z. B. «5 Vorschläge pro Tag»).
- Person A sieht von Person B weder Profil, Telefon, Zustimmungen, Fotos, Dateien noch Werte-Antworten. A kann bei B nichts ändern oder löschen. Das ist in der Datenbank getestet und von aussen nachgewiesen.
- Die Übereinstimmung (Werte-%) kann die App nicht selbst abfragen, sonst liessen sich Antworten erraten.
- Fotos liegen in privaten Ablagen. Es gibt keine öffentlichen Links. Direktes Hochladen oder Löschen ist für die App gesperrt.
- Die Serverfunktion lehnt gefälschte Anmeldungen, Personen ohne Registrierung und kaputte Bilder ab.
- Kein `service_role`-Schlüssel, kein geheimer Schlüssel und kein Token im App-Code, im App-Paket oder im Git-Verlauf. `.env` war nie auf GitHub.
- Alle Funktionen mit erweiterten Rechten haben einen festen Suchpfad und sind für Besucher gesperrt.
- Die Server-Rolle hat nur die nötigen Rechte, zum Beispiel keinen Zugriff auf private Angaben.
- Anonyme Anmeldung und E-Mail-Anmeldung sind ausgeschaltet. Anmeldungen werden regelmässig erneuert (Rotation an).

## Noch nicht prüfbar

- **Nachrichten** gibt es erst ab Etappe 4. Die allgemeinen Tests in `090_sicherheit.sql` fangen eine ungeschützte Nachrichten-Tabelle automatisch ab. Für Nachrichten kommen dann eigene «A liest nicht bei B»-Tests dazu.
- Dieser Check ersetzt nicht die **externe Fachperson** vor dem Start (SPEC: ca. CHF 2'000–5'000).
