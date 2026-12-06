# shayra.

Heirats-App für Musliminnen und Muslime. Bauplan: [SPEC.md](SPEC.md) · Stand: [PROGRESS.md](PROGRESS.md)

## Starten (für Entwickler·innen)

```bash
npm install
cp .env.example .env   # Supabase-URL und öffentlichen Schlüssel eintragen
npm start              # QR-Code mit Expo Go scannen
npm test               # automatische Tests
npm run typecheck      # Typprüfung
```

## Datenbank (Supabase)

Änderungen an der Datenbank liegen als Dateien in `supabase/migrations/`,
Sicherheitstests in `supabase/tests/`. Jeder Test läuft in einer Transaktion,
die zurückgedreht wird – es bleiben keine Testdaten zurück.

```bash
SUPABASE_ACCESS_TOKEN=… npm run db:migrate   # neue Migrationen einspielen
SUPABASE_ACCESS_TOKEN=… npm run db:test      # Sicherheitstests (RLS) ausführen
```
