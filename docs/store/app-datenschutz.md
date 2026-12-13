# App-Datenschutz in App Store Connect – was ankreuzen

Stand 13.12.2026, Build mit Bildschirmfoto-Hinweis. Ort: App Store Connect → shayra. → **App-Datenschutz**.

**Datenschutzrichtlinie (URL):** https://shasha.expo.app/legal/privacy

**Erfassen Sie Daten?** → **Ja**

## Bei JEDER Datenart gleich beantworten
- **Wofür?** → **App-Funktionalität** (bei Profil-Angaben zusätzlich **Produktpersonalisierung**, siehe Tabelle)
- **Mit der Identität verknüpft?** → **Ja**
- **Für Tracking verwendet?** → **Nein**

Nie ankreuzen: Werbung von Drittanbietern, Werbung/Marketing des Entwicklers, Analysen, Tracking.

## Welche Datenarten

| Bereich in Apple | Datenart ankreuzen | Was es bei shayra. ist | Zweck |
|---|---|---|---|
| Kontaktinformationen | **Name** | Vorname im Profil | App-Funktionalität |
| Kontaktinformationen | **Telefonnummer** | Anmeldung per SMS-Code | App-Funktionalität |
| Finanzinformationen | **Andere Finanzinformationen** | Einkommens-Spanne (freiwillig) | App-Funktionalität, Produktpersonalisierung |
| Standort | **Ungefährer Standort** | Wohnort/Land (selbst eingegeben, kein GPS) | App-Funktionalität, Produktpersonalisierung |
| Vertrauliche Informationen | **Vertrauliche Informationen** | Glaubensrichtung, Bedeckung, Gesichtsbild bei der Ausweis-Prüfung (Veriff) | App-Funktionalität, Produktpersonalisierung |
| Benutzerinhalte | **Fotos oder Videos** | Profilfotos, Ausweis-Fotos (Veriff) | App-Funktionalität |
| Benutzerinhalte | **Audiodaten** | Sprachnachrichten im Chat | App-Funktionalität |
| Benutzerinhalte | **Andere Benutzerinhalte** | Chat-Nachrichten, Profiltexte, Werte-Fragebogen, Meldungen | App-Funktionalität, Produktpersonalisierung |
| Kennungen | **Benutzer-ID** | interne Konto-Nummer | App-Funktionalität |
| Kennungen | **Geräte-ID** | Push-Kennung für Mitteilungen | App-Funktionalität |
| Käufe | **Kaufverlauf** | shayra. Gold (über Apple / RevenueCat) | App-Funktionalität |
| Nutzungsdaten | **Produktinteraktion** | Interesse/Überspringen, Matches, Bildschirmfoto-Hinweis | App-Funktionalität, Produktpersonalisierung |
| Diagnose | **Absturzdaten** | Absturz- und Fehlermeldungen über Sentry (EU), **nicht** mit der Person verknüpft | App-Funktionalität |
| Diagnose | **Leistungsdaten** | Ladezeiten von 10 % der Bildschirme (Sentry), **nicht** mit der Person verknüpft | App-Funktionalität |
| Sonstige Daten | **Andere Datentypen** | Geburtsdatum, Geschlecht, Grösse, Beruf, Ausbildung, Sprachen, Familienstand, Kinder, Nationalität | App-Funktionalität, Produktpersonalisierung |

**Nicht ankreuzen:** Gesundheit & Fitness, Genauer Standort, E-Mail-Adresse, Kontakte (Adressbuch),
Browserverlauf, Suchverlauf, Andere Diagnosedaten, Andere Nutzungsdaten, Werbedaten.

**Neu ab dem Build mit Sentry (13.12.2026):** Absturzdaten und Leistungsdaten ergänzen (siehe Tabelle) – jeweils «nicht verknüpft», kein Tracking.

## Warum so
- Moderation (Sightengine), Ausweis-Prüfung (Veriff), Abos (RevenueCat) zählen als **App-Funktionalität**
  (Apple: «Sicherheit, Betrugsschutz»). Es gibt keine Werbung und kein Tracking.
- Vorschläge passen sich an Werte, Alter, Wohnort und Wünsche an → **Produktpersonalisierung**.
- Lieber eine Datenart zu viel angeben als zu wenig: Apple lehnt ab, wenn etwas fehlt.
