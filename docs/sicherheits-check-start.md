# Grosser Sicherheits-Check vor dem Start (20.12.2026)

Nur geprüft, **nichts geändert**. Behoben wird erst nach OK der Gründerin.

## Was geprüft wurde – und in Ordnung ist ✅

| Bereich | Ergebnis |
|---|---|
| Datenbank-Tabellen | Alle öffentlichen Tabellen haben Zugriffsregeln (RLS). Jede Person liest nur ihre eigenen Daten; Nachrichten nur im eigenen Match (bzw. als Wali). Private Tabellen sind von aussen nicht erreichbar (Schnittstelle zeigt nur «public»). |
| Ändern von Daten | Im Profil dürfen nur harmlose Felder selbst geändert werden. Nicht änderbar: Geschlecht, Geburtsdatum, Gold, Sperre, Verifizierung, Testkonto, Markt. |
| Server-Funktionen | Alle 21 Funktionen mit erweiterten Rechten haben einen festen Suchpfad. Für Besucher ohne Konto sind nur 6 harmlose Prüf-Funktionen offen (Test 090). Alle Verwaltungs-Funktionen verlangen Admin + 2. Faktor. |
| Bezahlen | RevenueCat-Webhook mit geheimem Passwort (zeitkonstanter Vergleich); Gold wird immer bei RevenueCat nachgefragt, nie aus der Nachricht übernommen. Gutschriften nur durch den Server. |
| Verifizierung | Veriff-Meldungen nur mit gültiger Signatur (HMAC). |
| Anmelde-SMS | Signatur geprüft, nur erlaubte Länder, Limits pro Stunde/Tag. |
| Fotos, Sprachnachrichten, Daten-Export | Speicher privat, kein direkter Zugriff; Links nur 5 Minuten (Export 1 Stunde) und nur für Berechtigte. |
| Schlüssel | Kein geheimer Schlüssel im App-Code, im Git-Verlauf (245 Commits) oder auf GitHub. `.env`, google-services.json, .p8 nie hochgeladen. Alte Supabase-Schlüssel sind abgeschaltet (Check Etappe 2). |
| Fehlerberichte (Sentry) | Ohne persönliche Daten, ohne Bildschirmfotos; Inhalte werden vor dem Senden entfernt. |
| Verwaltung | 1 Admin-Konto, mit 2. Faktor eingerichtet. |
| Android-Sperrbildschirm | Lücke vom 19.12. behoben und getestet. |

## Gefundene Punkte

| Nr. | Problem | Risiko | Lösung (Vorschlag) |
|---|---|---|---|
| 1 | **54 Test-Telefonnummern mit festem SMS-Code** sind aktiv (gültig bis 31.01.2027). Wer eine dieser Nummern und den Code kennt oder errät, kommt ohne SMS in das Testkonto – z. B. Karim (Test-Gold, Chats). | **mittel–hoch** ab dem Start (echte Nutzerinnen sehen Testkonten nicht, aber ein Testkonto könnte echte Personen sehen und anschreiben) | Vor dem Start alle Test-Nummern entfernen bis auf **ein** Prüfkonto für Apple/Google. Dieses bekommt einen neuen, langen Code. Nach der Freigabe durch Apple und Google auch dieses entfernen. |
| 2 | ~~**Anmeldung per E-Mail ist offen.**~~ **Irrtum im Bericht:** Eine Datenbank-Regel (guard_email_signup, seit der Verwaltung) lehnt E-Mail-Konten für fremde Adressen schon ab – jetzt mit Test 500 bestätigt. Jeder kann mit dem öffentlichen App-Schlüssel ein E-Mail-Konto anlegen. Ein Profil, Vorschläge oder Chats gibt es damit nicht (Telefon ist Pflicht – geprüft), aber es entstehen leere Konten und Bestätigungs-E-Mails. | niedrig–mittel | Server-Regel «vor dem Anlegen eines Kontos»: E-Mail-Konten nur für die Admin-Adresse erlauben. Anmeldung per Telefon bleibt unverändert. |
| 3 | ✅ **Behoben 20.12.:** Website-Adresse jetzt https://shasha.expo.app, nur noch https://shasha.expo.app/admin als Weiterleitung. Vorher: Einstellung «Website-Adresse» der Anmeldung zeigt noch auf `localhost:3000`, und `localhost:4173/admin` ist als erlaubte Weiterleitung eingetragen (vom Entwickeln). | niedrig | Auf `https://shasha.expo.app` stellen, localhost-Eintrag entfernen. |
| 4 | Der **Vorname kann nach der Verifizierung geändert werden**. Das Abzeichen prüft Alter, Geschlecht und Echtheit, aber nicht den Namen. | niedrig | Entweder so lassen (nur Vorname, kein Nachname) oder: bei Namenswechsel nach der Verifizierung prüft die Verwaltung den neuen Namen. → **Entschieden 20.12.: so lassen.** |
| 5 | `npm audit`: 19 Meldungen (8 «hoch»). Sie betreffen Firebase-/gRPC-**Server**-Teile, die das Anruf-Paket von Stream mitbringt, sowie Werkzeuge zum Bauen. In der App nicht ausnutzbar. Die vorgeschlagenen «Lösungen» wären Rückschritte auf uralte Versionen. | niedrig | Nichts erzwingen (kein `npm audit fix --force`). Beim nächsten ohnehin nötigen Build Stream und Sentry auf neue Versionen heben. |
| 6 | **Nicht änderbar:** Die Rechte gehören Supabase (Entziehen wird ignoriert); von aussen nicht erreichbar, bleibt so. Vorher: Funktionen für Internet-Anfragen der Datenbank (`net`) dürften technisch auch von Besuchern aufgerufen werden – sind aber von aussen **nicht erreichbar** (nicht in der Schnittstelle). Supabase-Standard. | sehr niedrig | Optional: Besuchern und Nutzern das Recht entziehen (Push und Zeitpläne laufen mit anderer Rolle weiter). |
| 7 | Bekannt: Wird ein klingelnder Anruf vom Server beendet (Blockieren/Pause), zeigt das iPhone bis zu 35 Sekunden weiter «Anruf». | sehr niedrig (Annehmen schlägt fehl, keine Verbindung) | Später: Stream vom Server informieren. |

## Vor dem Start ohnehin geplant
- Testdaten löschen (Matches, Notizen, Test-Gold, Demo-Profile, Geschichten, Festtags-Einstellungen), `npm run testphones -- off`, `npm run demo:remove`.
- Stream auf Produktion, Guthaben Vonage/Sightengine.
