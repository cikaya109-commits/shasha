# Store-Check shayra. (12.12.2026)

Geprüft gegen SPEC.md «App Store und Google Play» und die bekannten Apple-Regeln für Dating-Apps.
Vor dem Einreichen die aktuelle Fassung der App Store Review Guidelines noch einmal lesen.

## Ergebnis

| Regel | Stand | Was noch fehlt |
| --- | --- | --- |
| 1.2 Inhalte von Nutzenden: Filter, Melden, Blockieren, Kontakt | ✅ Bild- und Textprüfung, Melden, Blockieren, Verwaltung mit Protokoll. **Neu:** «Hilfe & Kontakt» auf der Startseite (E-Mail) | Entscheid 13.12.: Cigdem prüft Meldungen innert 24 h (Verwaltungs-Seite) |
| 1.2 Moderation | ✅ Auto-Pause nach 3 Meldungen, Verwarnen/Sperren | – |
| 2.1 Vollständig und testbar | ✅ Testanzeige ausgeblendet; Demo-Konten Amina (Frau, …02) und Karim (Mann, …04), miteinander gematcht | Testnummern-Codes laufen am 31.01.2027 ab → vor dem Einreichen verlängern |
| 2.3 Richtige Angaben | ⚠️ `supportsTablet: true` → Apple verlangt dann iPad-Screenshots und prüft auf dem iPad | Beim nächsten Build auf `false` stellen (App läuft auf dem iPad trotzdem, im iPhone-Format) |
| 3.1.1 / 3.1.2 Abos | ✅ Nur über Apple, Preis + Laufzeit + automatische Verlängerung, Links zu AGB und Datenschutz, «Käufe wiederherstellen», Abo verwalten | Bankkonto bei Apple; in App Store Connect den Link zu den Nutzungsbedingungen (EULA) in der App-Beschreibung oder im EULA-Feld |
| 4.3 Spam (Dating-Kategorie) | ✅ Eigenständig: Heirat, Wali-Modus, Fotoschutz, Werte-%, Tazkiya, Fokus-Regel, Fragen vor der Nikah | In der Review-Notiz erklären (Entwurf unten) |
| 4.8 Anmeldung mit Apple | ✅ Nicht nötig: Anmeldung nur per Telefonnummer, kein Google/Facebook-Login | – |
| 5.1.1 Datenschutz | ✅ Datenschutzerklärung in der App und im Web, Einwilligung Glaubensangaben separat, Daten herunterladen | Datenschutz-Angaben («App Privacy») in App Store Connect ausfüllen (Liste unten) |
| 5.1.1(v) Konto löschen | ✅ In der App (Startseite + Profil-Link), Hinweis, dass ein Abo separat gekündigt werden muss | – |
| 5.1.1 Berechtigungen | ✅ Fotos und Mikrofon mit Begründung, keine Kamera, kein Standort | Begründungstexte sind nur Englisch → beim nächsten Build in allen 7 Sprachen |
| Altersfreigabe | ✅ Geburtsdatum, unter 18 abgelehnt | In App Store Connect: 18+ (Dating) |
| Datenschutz-Manifest (Apple) | ✅ Die verwendeten Bausteine bringen ihre Angaben mit | – |
| Verschlüsselung | ✅ `usesNonExemptEncryption: false` | – |

## Beim nächsten Build ändern (nicht per Update möglich)
- `ios.supportsTablet` → `false`
- Berechtigungstexte (Fotos, Mikrofon) in 7 Sprachen
- Bewertungs-Bitte (expo-store-review) einbauen
- Bildschirmschutz (Screenshots) laut Start-Liste

## Google Play
- Datensicherheit-Formular (gleiche Liste wie unten)
- Konto-Löschung per Web-Link: https://shasha.expo.app → Konto löschen (später eigene Domain)
- Entwicklerkonto als Organisation; Inhaltsbewertung: Dating, Kontakt mit Fremden, In-App-Käufe

## App Privacy (App Store Connect) – Entwurf
Tracking: **Nein** (keine Werbung, keine Analyse-Dienste, nichts über andere Apps hinweg).
Alle Angaben: mit der Person verknüpft, für «App-Funktionalität».

| Apple-Kategorie | Daten |
| --- | --- |
| Kontaktinformationen → Telefonnummer | Anmeldung per SMS |
| Kontaktinformationen → Name | Vorname im Profil |
| Sensible Daten | Glaubensangaben (Werte-Fragebogen), Kopftuch/Niqab |
| Finanzinformationen → Andere | Einkommensbereich (freiwillig), Mahr-Notiz (nur privat) |
| Nutzerinhalte → Fotos | Profilfotos |
| Nutzerinhalte → Audio | Sprachnachrichten |
| Nutzerinhalte → E-Mails oder Textnachrichten | Chat-Nachrichten |
| Nutzerinhalte → Andere | Profiltexte, Empfehlungen (Tazkiya), Meldungen |
| Kennungen → Nutzer-ID | Konto-ID (auch für Abo bei RevenueCat) |
| Kennungen → Geräte-ID | Push-Token für Benachrichtigungen |
| Käufe → Kaufverlauf | Gold-Abo |
| Sonstige Daten | Geburtsdatum, Wohnort (selbst eingegeben), Grösse/Gewicht, Ausweis-/Selfie-Prüfung über Veriff (freiwillig) |

## Review-Notiz an Apple (Englisch) – in App Store Connect → Version 1.0 → «Informationen zur App-Prüfung» → Notizen
> shayra. is a marriage-focused app for Muslims, not a casual dating app. Unique features: optional Wali
> (family guardian) mode, photos blurred until mutual interest, a values questionnaire with a match
> percentage, Tazkiya (endorsements from people who know the user), a focus rule (max. 3 active
> conversations) and a "Questions before Nikah" guide.
>
> Demo accounts (fixed SMS code 123456, no real SMS is sent):
> – Woman (Amina): +41 79 000 00 02
> – Man (Karim): +41 79 000 00 04
> Amina and Karim are already matched, so you can test the chat, voice messages and the
> "Questions before Nikah" guide between the two accounts. Demo accounts only see labelled test profiles.
>
> Safety: every photo is checked automatically (Sightengine); texts are filtered (phone numbers, links,
> insults); users can report and block from every profile and chat; 3 reports pause an account until a
> moderator reviews it; our team reviews reports within 24 hours via an internal admin page.
> If someone takes a screenshot in a chat or on a match's profile, both people see a notice in the chat.
> Account deletion: Start screen → "Delete account" (also linked from Profile).
> Subscriptions: shayra. Gold (1/3/12 months) via In-App Purchase; restore and manage on the Gold screen.
> Contact: support@unickataesthetics.ch
