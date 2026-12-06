# Shasha – Fortschritt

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

## ⏳ Offen – nächste Schritte
- [ ] Apple Developer Program: Freigabe abwarten
- [x] App-Kennung festgelegt: `ch.unickat.shasha`
- [ ] App Store Connect API-Schlüssel erstellen und bei Expo hinterlegen
- [ ] Erste iPhone-Test-App über TestFlight
- [ ] Arabisch/Urdu: Tab-Leiste und Navigation ganz spiegeln (braucht einen Neustart der App beim Sprachwechsel)
- [ ] Übersetzungen von Muttersprachler·innen prüfen lassen (v. a. ar, ur, tr, id)
- [ ] Schrift für Arabisch und Urdu wählen (Afacad Flux/Instrument Sans haben keine arabischen Buchstaben; im Moment springt die Handy-Schrift ein)
- [ ] Code-Prüfung (Lint) einrichten – das Werkzeug liess sich in der Cloud-Umgebung nicht nachladen
- [ ] Statuszeile «Supabase: …» wieder entfernen, sobald die Registrierung steht

## 📝 Notizen und Entscheidungen
- Kernpunkt «Jedes Profil mit Ausweis und Selfie verifiziert» aus dem Prototyp geändert in «Profile mit Selfie verifiziert», weil die Ausweisprüfung laut SPEC erst in Phase 2 kommt.
- Etappe 2 (Sicherheit): Die Anmeldung wird im Moment im normalen App-Speicher gehalten. Vor dem Start prüfen, ob sie verschlüsselt gespeichert werden soll.
- Etappe 1 (Rest): Pronomen er/sie über Sprach-Platzhalter, Tabs Entdecken/Matches/Profil, ausführliche Logo-Animation.
