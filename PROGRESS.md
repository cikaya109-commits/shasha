# Shasha – Fortschritt

Stand: 6. Dezember 2026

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

## ⏳ Offen – nächste Schritte
- [ ] Supabase-Projekt (Frankfurt) verbinden: URL + öffentlichen Schlüssel in `.env` eintragen
- [ ] Expo-Konto verbinden, damit die App per Expo Go aufs Handy kommt
- [ ] Übersetzungen von Muttersprachler·innen prüfen lassen (v. a. ar, ur, tr, id)
- [ ] Schrift für Arabisch und Urdu wählen (Afacad Flux/Instrument Sans haben keine arabischen Buchstaben; im Moment springt die Handy-Schrift ein)
- [ ] Code-Prüfung (Lint) einrichten – das Werkzeug liess sich in der Cloud-Umgebung nicht nachladen
- [ ] Statuszeile «Supabase: …» wieder entfernen, sobald die Registrierung steht

## 📝 Notizen und Entscheidungen
- Kernpunkt «Jedes Profil mit Ausweis und Selfie verifiziert» aus dem Prototyp geändert in «Profile mit Selfie verifiziert», weil die Ausweisprüfung laut SPEC erst in Phase 2 kommt.
- Etappe 2 (Sicherheit): Die Anmeldung wird im Moment im normalen App-Speicher gehalten. Vor dem Start prüfen, ob sie verschlüsselt gespeichert werden soll.
- Etappe 1 (Rest): Pronomen er/sie über Sprach-Platzhalter, Tabs Entdecken/Matches/Profil, ausführliche Logo-Animation.
