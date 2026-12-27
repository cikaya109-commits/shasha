/**
 * Rechtliche Texte (Deutsch, Originalfassung). ENTWURF – vor dem Start von einer Fachperson prüfen lassen.
 * Die Übersetzungen folgen erst, wenn die deutsche Fassung geprüft ist.
 */
import { COMPANY, LEGAL_UPDATED } from './company';

export type LegalSection = { h: string; p: string[] };
export type LegalDoc = { title: string; sections: LegalSection[] };
export type LegalDocId = 'privacy' | 'terms' | 'rules' | 'imprint' | 'delete' | 'child-safety';

const c = COMPANY;

const privacy: LegalDoc = {
  title: 'Datenschutzerklärung',
  sections: [
    {
      h: '1. Wer ist verantwortlich?',
      p: [
        `Verantwortlich für die App «shayra.» ist die ${c.name}, ${c.address}. Kontakt für alle Fragen zum Datenschutz: ${c.email}.`,
        'Diese Erklärung gilt für die App und für unsere Webseiten. Sie richtet sich nach dem Schweizer Datenschutzgesetz (DSG) und, für Personen in der EU und in Grossbritannien, nach der Datenschutz-Grundverordnung (DSGVO bzw. UK-GDPR).',
      ],
    },
    {
      h: '2. Welche Daten wir bearbeiten',
      p: [
        'Anmeldung: deine Handynummer (für den SMS-Code und die Anmeldung).',
        'Profil: Vorname, Geschlecht, Geburtsdatum (andere sehen nur dein Alter), Land, Stadt, Nationalität, Beruf, Ausbildung, Grösse, Gewicht (freiwillig), Familienstand, Kinder, Sprachen, gewünschter Zeitpunkt der Heirat, Umzugsbereitschaft, Einkommensbereich (freiwillig), deine Texte («Über mich», «Idealer Partner») und deine Fotos.',
        'Glaube und Werte: deine Antworten im Werte-Fragebogen (z. B. zu Gebet, Kopftuch, Familie) und – bei Frauen – deine Angabe zu Kopftuch/Niqab im Profil. Das sind besonders schützenswerte Personendaten (Art. 5 DSG) bzw. besondere Kategorien von Daten (Art. 9 DSGVO). Wir bearbeiten sie nur mit deiner ausdrücklichen Einwilligung, die du bei der Registrierung separat gibst.',
        'Nutzung: wem du Interesse zeigst oder wen du überspringst, deine Matches, Nachrichten und Sprachnachrichten, Lesebestätigungen, Meldungen und Blockierungen, Einstellungen (z. B. Pause, Ghost, Benachrichtigungen). Machst du im Chat oder auf dem Profil eines Matches ein Bildschirmfoto, speichern wir Zeitpunkt und Ort (Chat oder Profil); die andere Person sieht dazu einen Hinweis im Chat.',
        'Anrufe: wann, mit wem, ob Ton- oder Videoanruf, ob angenommen und wie lange (für das Tageslimit und die Anrufliste). Ton und Bild werden nur live zwischen euch übertragen und nie aufgezeichnet oder gespeichert – weder von uns noch von unserem Dienstleister.',
        'Wali (freiwillig, nur für Frauen): Wenn du eine Vertrauensperson (z. B. Vater oder Bruder) als Wali einlädst, speichern wir ihre Handynummer, die Beziehung zu dir und wann sie beigetreten ist.',
        'Empfehlungen (Tazkiya): Name, Beziehung und Text der Person, die dich empfiehlt. Ihre Handynummer speichern wir nur als unlesbaren Fingerabdruck, damit niemand mehrfach empfehlen kann.',
        'Verifizierung (freiwillig): Das Ergebnis der Ausweis- und Gesichtsprüfung (verifiziert ja/nein). Ausweisbilder und Selfie bearbeitet nur unser Dienstleister Veriff; wir erhalten sie nicht.',
        'Gold-Geschenke: welche Geschenke du gekauft hast (Laufzeit, Kaufdatum, Code, ob eingelöst) und welche du eingelöst hast. Die beschenkte Person sieht nicht, wer bezahlt hat; die kaufende Person sieht nur, ob ihr Code eingelöst wurde, nicht von wem.',
        'Freunde einladen: dein Einladungs-Code, wer mit deinem Code dazugekommen ist (du siehst nur die Anzahl, keine Namen), ob du selbst eingeladen wurdest, die Belohnungen sowie die Tage, an denen du die App geöffnet hast (nur das Datum, höchstens 60 Tage gespeichert; dient nur dazu, den Hinweis «Freunde einladen» passend zu zeigen). Damit nur neue Personen zählen, speichern wir von jeder Handynummer einen nicht umkehrbaren Fingerabdruck. Dieser bleibt auch nach dem Löschen des Kontos erhalten, damit dieselbe Nummer nicht mehrfach als «neu» zählt; die Nummer selbst lässt sich daraus nicht zurückrechnen.',
        'Interesse mit Nachricht: dein Guthaben, deine Käufe (Anzahl, Store, Datum, ob erstattet) und die Sätze, die du geschickt oder bekommen hast. Den Satz sieht nur die Person, an die er geht. Wir prüfen ihn automatisch auf Kontaktdaten, Geldforderungen und Beleidigungen; nach einer Meldung kann ihn unser Team lesen und ausblenden.',
        'Tägliche Erinnerung: wann du die App zuletzt geöffnet hast (nur der letzte Zeitpunkt). Damit schicken wir dir um 19 Uhr deiner Zeit höchstens einmal am Tag «Deine Vorschläge für heute sind da» – nur wenn du an dem Tag noch nicht in der App warst, es offene Vorschläge gibt und du in den letzten 14 Tagen in der App warst. Ohne Namen und Fotos. Ausschalten unter Profil → «Tägliche Erinnerung».',
        'Erinnerung nach längerer Pause: Warst du 14 Tage oder länger nicht in der App, schicken wir dir um 19 Uhr deiner Zeit «Es warten neue Vorschläge auf dich» – höchstens einmal in 30 Tagen, nur wenn es offene Vorschläge gibt, und nach 90 Tagen ohne Besuch gar nicht mehr. Ohne Namen und Fotos. Ausschalten unter Profil → «Erinnerung nach längerer Pause».',
        'Hinweise im Chat: Je nachdem, wie lange ihr euch kennt, zeigen wir im Chat höchstens eine kleine Karte (z. B. Gesprächsfrage, Wali, Anruf, Fragen vor der Nikah, Treffen mit Familie, Erfolgsgeschichte). Dafür zählt der Server nur, wann und wie viele Nachrichten es gibt – er liest keine Inhalte. Gespeichert wird nur, welche Karte du gesehen hast. Keine Mitteilungen aufs Handy. Ausschalten unter Profil → «Hinweise im Chat».',
        'Ramadan und Eid: An den Festtagen zeigen wir in der App eine Grusskarte. Am ersten Eid-Tag schicken wir dir um 9 Uhr deiner Zeit einmal «Eid Mubarak» – ohne Namen, ohne zusätzliche Daten (wir nutzen nur deine Zeitzone). Ausschalten unter Profil → «Eid-Grüsse».',
        'Erfolgsgeschichten (freiwillig): Wenn ihr euch über shayra. gefunden habt, kann eine Person eure Geschichte schreiben (Text, freiwillig Stadt und Nikah-Monat). Sie erscheint nur, wenn beide zustimmen und unser Team sie geprüft hat (wir dürfen sie kürzen). Jede Person wählt selbst, ob ihr Name als Initiale oder Vorname erscheint und ob die Geschichte auch auf unserer Webseite gezeigt werden darf. Keine Fotos, keine Nachnamen. Die Geschichte sehen andere Mitglieder in der App unter «Entdecken». Jede Person kann ihre Zustimmung jederzeit in der App (Chat → ⋯ → «Wir haben uns über shayra. gefunden») oder per E-Mail widerrufen; die Geschichte verschwindet dann sofort. Wird ein Konto gelöscht, bleibt eine freigegebene Geschichte nur mit Initiale/Vorname bestehen, bis eine Person widerruft.',
        'Abo (Gold): ob und bis wann du Gold hast. Andere sehen auf deinem Profil ein Gold-Abzeichen, solange dein Abo läuft (nicht, wie lange oder welches Abo). Zahlungsdaten sehen wir nie; die Zahlung läuft über Apple oder Google.',
        'Mahr (freiwillig, nur für Frauen): deine Vorstellung zur Mahr. Sie ist nur für dich sichtbar. Nur wenn du «Nach einem Match zeigen» einschaltest, sieht sie die Person, mit der du ein aktives Match hast. Ausschalten wirkt sofort.',
        'Technisch: eine Kennung für Push-Mitteilungen (und eine für Anrufe auf dem iPhone), Zeitzone, App-Sprache, Zeitpunkte von Anmeldung und Aktionen.',
      ],
    },
    {
      h: '3. Wofür wir die Daten verwenden',
      p: [
        'Um dir passende Vorschläge zu zeigen, Matches und Chats zu ermöglichen und die App zu betreiben (Vertrag).',
        'Für deine Sicherheit und die der anderen: Fotoprüfung, Erkennen von Kontaktdaten und Links in Texten, Bearbeiten von Meldungen, Sperren bei Verstössen (berechtigtes Interesse).',
        'Glaubens- und Werteangaben verwenden wir nur, um passende Profile vorzuschlagen und die Übereinstimmung zu berechnen. Andere sehen deine Antworten im Fragebogen nie, nur das Ergebnis in %; die Angabe zu Kopftuch/Niqab steht in deinem Profil (Einwilligung).',
        'Wir verkaufen keine Daten, zeigen keine Werbung und erstellen keine Werbeprofile.',
      ],
    },
    {
      h: '4. Wer deine Daten sieht',
      p: [
        'Andere Mitglieder sehen dein Profil erst, wenn ihr euch gegenseitig vorgeschlagen werdet. Deine Fotos bleiben unscharf, bis ihr beide Interesse gezeigt habt. Telefonnummer, Geburtsdatum und deine privaten Angaben sieht niemand.',
        'Nachrichten sehen nur die zwei Personen eines Matches – und, wenn eine Frau einen Wali eingeladen hat, dieser Wali. Er liest ihre Chats ab dem Tag seines Beitritts mit (Texte, Sprachnachrichten und Anruf-Einträge wie «Videoanruf · 12 Min.», nie Ton oder Bild der Anrufe), kann aber selbst nichts schreiben. Beide Personen im Chat sehen den Hinweis, dass ein Wali mitliest. Die Frau kann den Wali jederzeit entfernen.',
        'Unser Team sieht Inhalte nur, wenn sie gemeldet wurden oder wir einen Missbrauch prüfen müssen.',
      ],
    },
    {
      h: '5. Dienstleister',
      p: [
        'Wir arbeiten mit sorgfältig ausgewählten Dienstleistern, die deine Daten nur in unserem Auftrag bearbeiten:',
        'Supabase (Datenbank, Speicher, Anmeldung) – Server in Frankfurt (EU).',
        'Sightengine (Prüfung neuer Fotos auf Nacktheit und Gesicht) – Frankreich (EU).',
        'Veriff (Ausweis- und Gesichtsprüfung, nur wenn du dich verifizierst) – Estland (EU).',
        'Vonage (Versand des SMS-Codes) – Grossbritannien/USA.',
        'Stream (Übertragung von Ton- und Videoanrufen; erhält eine zufällige Konto-Kennung und deinen Vornamen; Ton und Bild werden nur weitergeleitet, nicht aufgezeichnet) – Server in der EU, Unternehmen in den USA. Damit ein Anruf auch bei geschlossener App klingelt, schickt Stream über den Apple-Push-Dienst eine Anruf-Mitteilung mit dem Vornamen der anrufenden Person und der Art des Anrufs (Ton oder Video). Das iPhone zeigt sie in seiner Anrufanzeige; shayra.-Anrufe erscheinen nicht in der Anrufliste des iPhones.',
        'Expo (Zustellung von Push-Mitteilungen und Webseiten) – USA. Wenn du «Vorschau in Mitteilungen» ausschaltest, enthält die Mitteilung keinen Nachrichtentext.',
        'RevenueCat (Verwaltung des Gold-Abos; erhält eine zufällige Konto-Kennung und die Kaufdaten, keinen Namen) – USA.',
        'Sentry (Fehler- und Absturzmeldungen der App: Bildschirm, Gerätetyp, App-Version und technischer Fehlertext; ohne Namen, Telefonnummer, IP-Adresse, Nachrichten oder Fotos) – Server in Frankfurt (EU). Die Meldungen werden nach höchstens 90 Tagen gelöscht.',
        'Apple und Google (App-Stores, Zahlung des Abos) nach deren eigenen Datenschutzbestimmungen.',
        'Bei Dienstleistern in Ländern ohne angemessenes Datenschutzniveau (z. B. USA) sichern wir die Übermittlung mit den Standardvertragsklauseln der EU-Kommission oder einer gleichwertigen Garantie ab.',
      ],
    },
    {
      h: '6. Wie lange wir Daten aufbewahren',
      p: [
        'Solange dein Konto besteht. Beendete Gespräche bleiben 7 Tage lesbar und sind danach für beide nicht mehr sichtbar.',
        'Wenn du dein Konto löschst, bist du sofort unsichtbar und deine Matches und Chats verschwinden. Nach 30 Tagen löschen wir dein Konto mit allen Daten, Fotos und Sprachnachrichten endgültig. Bis dahin kannst du die Löschung zurücknehmen.',
        'Ausnahme Sperren: Wurde ein Konto wegen Verstössen gegen die Regeln gesperrt, speichern wir nach der Löschung nur einen unlesbaren Fingerabdruck der Handynummer und die Zahl der Sperren. Er kann ohne unseren geheimen Schlüssel nicht in die Nummer zurückgerechnet werden. Damit verhindern wir, dass gesperrte Personen sich beliebig oft neu anmelden (nach 2 Sperren ist die Nummer dauerhaft gesperrt).',
        'Veriff und RevenueCat bewahren Daten nach ihren eigenen Fristen auf (z. B. wegen gesetzlicher Pflichten). Auf Wunsch fordern wir sie zur Löschung auf.',
        'Daten, die wir von Gesetzes wegen aufbewahren müssen (z. B. Buchhaltung), bewahren wir so lange auf wie vorgeschrieben.',
      ],
    },
    {
      h: '7. Deine Rechte',
      p: [
        'Du kannst jederzeit Auskunft über deine Daten verlangen, falsche Daten berichtigen, Daten löschen lassen, eine Kopie deiner Daten erhalten und einer Bearbeitung widersprechen. Viele Angaben kannst du direkt in der App ändern; dein Konto löschst du unter Profil → «Konto löschen».',
        'Eine Kopie deiner Daten kannst du direkt in der App herunterladen: Profil → Rechtliches → «Meine Daten herunterladen». Du erhältst eine ZIP-Datei mit deinen Angaben (data.json), deinen eigenen Fotos und deinen eigenen Sprachnachrichten (bis 40 MB, die neuesten zuerst; ältere senden wir dir auf Anfrage). Nachrichten und Profile anderer Personen und die Angabe, wer dich gemeldet hat, sind zu deren Schutz nicht enthalten. Der Download-Link gilt 1 Stunde, die Datei wird nach 24 Stunden gelöscht; eine Anforderung ist einmal pro Tag möglich.',
        'Deine Einwilligung zu den Glaubensangaben kannst du jederzeit in der App widerrufen (Profil → Glaubensangaben). Wir löschen dann sofort deine Antworten im Werte-Fragebogen und deine Angabe zu Kopftuch/Niqab. Dein Konto bleibt bestehen; ohne diese Angaben gibt es aber keine Übereinstimmung in %. Du kannst später wieder einwilligen.',
        `Schreib uns dazu an ${c.email}. Du kannst dich auch beim Eidgenössischen Datenschutz- und Öffentlichkeitsbeauftragten (EDÖB) oder bei der Datenschutzbehörde deines Landes beschweren.`,
      ],
    },
    {
      h: '8. Sicherheit',
      p: [
        'Daten werden verschlüsselt übertragen. Der Zugriff ist durch strenge Regeln in der Datenbank begrenzt: Jede Person sieht nur, was sie sehen darf. Fotos werden nur über kurz gültige Links ausgeliefert; versteckte Bildangaben (z. B. der Aufnahmeort) entfernen wir beim Hochladen.',
      ],
    },
    {
      h: '9. Alter',
      p: ['shayra. ist nur für Personen ab 18 Jahren. Konten von jüngeren Personen löschen wir.'],
    },
    {
      h: '10. Änderungen',
      p: [`Wenn wir diese Erklärung wesentlich ändern, informieren wir dich in der App. Stand: ${LEGAL_UPDATED}.`],
    },
  ],
};

const terms: LegalDoc = {
  title: 'Nutzungsbedingungen',
  sections: [
    {
      h: '1. Anbieterin und Geltung',
      p: [
        `Die App «shayra.» wird von der ${c.name}, ${c.address} («wir») betrieben. Diese Bedingungen gelten für alle, die die App oder unsere Webseiten nutzen. Mit der Registrierung stimmst du ihnen zu.`,
      ],
    },
    {
      h: '2. Wer mitmachen darf',
      p: [
        'shayra. ist für Musliminnen und Muslime ab 18 Jahren, die eine ernsthafte Verbindung suchen. Du darfst nur ein Konto haben und musst wahre Angaben machen.',
        'Wir können ein Konto ablehnen, pausieren oder sperren, wenn diese Voraussetzungen fehlen oder die Regeln von shayra verletzt werden.',
      ],
    },
    {
      h: '3. Was wir bieten',
      p: [
        'Wir zeigen dir täglich Vorschläge, die zu deinem Filter und deinen Werten passen, und ermöglichen nach gegenseitigem Interesse einen Chat. Wir vermitteln keine Ehe und garantieren keinen Erfolg. Wir prüfen die Angaben anderer Mitglieder nicht vollständig; eine Verifizierung bestätigt nur Ausweis und Gesicht.',
        'Sicherheitsfunktionen (Fotoschutz, Melden, Blockieren, Verifizierung) sind immer kostenlos.',
      ],
    },
    {
      h: '4. Gold-Abo',
      p: [
        'Mit Gold erhältst du zusätzliche Funktionen (z. B. mehr Vorschläge pro Tag, Ghost-Modus, sehen, wer Interesse zeigt). Preis und Laufzeit siehst du vor dem Kauf in der App.',
        'Der Kauf und die Zahlung laufen über Apple (App Store) oder Google (Google Play). Das Abo verlängert sich automatisch, wenn du es nicht spätestens 24 Stunden vor Ablauf in den Einstellungen deines Handys kündigst. Erstattungen richten sich nach den Regeln von Apple bzw. Google.',
        'Wenn du dein Konto löschst, läuft das Abo beim Store weiter. Bitte kündige es selbst in den Einstellungen deines Handys.',
        'Gold-Geschenk: Du kannst Gold für 1 oder 3 Monate als Einmalkauf (kein Abo, keine Verlängerung) kaufen und den Code weitergeben. Der Code gilt 12 Monate ab Kauf und kann einmal eingelöst werden; er ist nicht in Geld umtauschbar. Erstattungen gibt es nur an die kaufende Person nach den Regeln von Apple bzw. Google; ein noch nicht eingelöster Code wird dann ungültig. Wer einen Code einlöst, bekommt die Gold-Zeit zu seinem Konto dazu (bei laufendem Gold hinten angehängt).',
        'Freunde einladen: Du bekommst 7 Tage Gold (hinten angehängt, ohne Verlängerung) für jede neue Person, die deinen Code in ihren ersten 7 Tagen eingibt, ihr Profil fertig ausfüllt und ein freigegebenes Foto hat; höchstens 5-mal in 12 Monaten. Es zählen nur Handynummern, die noch nie bei shayra. waren. Die eingeladene Person bekommt nichts. Die Belohnung ist nicht in Geld umtauschbar. Missbrauch (z. B. Scheinkonten) führt zum Verlust der Belohnung und kann zur Sperre führen. Wir können das Angebot jederzeit ändern oder beenden; bereits erhaltene Gold-Tage bleiben.',
        'Interesse mit Nachricht: Du kannst beim Interesse zeigen einen kurzen Satz (höchstens 150 Zeichen) an eine Person schicken, mit der du noch kein Match hast – höchstens einmal pro Person. Mit Gold ist 1 Nachricht pro 7 Tage inklusive; sonst kaufst du Guthaben als Einmalkauf (kein Abo). Guthaben verfällt nicht, ist nicht übertragbar und nicht in Geld umtauschbar. Erstattungen gibt es nach den Regeln von Apple bzw. Google; erstattetes Guthaben wird abgezogen. Eine verschickte Nachricht kann nicht zurückgeholt werden; wird sie von uns wegen eines Verstosses ausgeblendet, gibt es kein Guthaben zurück. Kontaktdaten, Geldforderungen und unhöfliche Texte sind nicht erlaubt.',
      ],
    },
    {
      h: '5. Deine Pflichten',
      p: [
        'Halte dich an die Regeln von shayra. Du bist für deine Inhalte (Texte, Fotos, Nachrichten) verantwortlich und darfst nur Fotos hochladen, die dich zeigen und an denen du die Rechte hast.',
        'Du gibst uns das Recht, deine Inhalte in der App anzuzeigen, solange dein Konto besteht. Du darfst die App nicht für Werbung, Geldforderungen oder andere geschäftliche Zwecke nutzen.',
      ],
    },
    {
      h: '6. Sperren',
      p: [
        'Bei Verstössen können wir Inhalte entfernen und dein Konto pausieren oder sperren. Nach einer Sperre ist eine Neuanmeldung mit derselben Nummer einmal möglich; nach einer zweiten Sperre ist die Nummer dauerhaft gesperrt.',
      ],
    },
    {
      h: '7. Konto löschen',
      p: [
        'Du kannst dein Konto jederzeit in der App löschen (Profil → «Konto löschen»). Du bist dann sofort unsichtbar; nach 30 Tagen wird alles endgültig gelöscht (siehe Datenschutzerklärung).',
      ],
    },
    {
      h: '8. Haftung',
      p: [
        'Triff dich mit Personen aus der App mit Vorsicht: an einem öffentlichen Ort, informiere deine Familie und schicke nie Geld. Wir haften nicht für das Verhalten anderer Mitglieder. Im Übrigen haften wir nur für Vorsatz und grobe Fahrlässigkeit, soweit das Gesetz es zulässt.',
        'Wir bemühen uns, dass die App immer funktioniert, können das aber nicht garantieren.',
      ],
    },
    {
      h: '9. Änderungen',
      p: ['Wir können diese Bedingungen ändern. Über wesentliche Änderungen informieren wir dich in der App; wenn nötig, bitten wir dich erneut um Zustimmung.'],
    },
    {
      h: '10. Recht und Gerichtsstand',
      p: [
        `Es gilt Schweizer Recht. Gerichtsstand ist der Sitz der ${c.name}. Zwingende Rechte von Konsumentinnen und Konsumenten in ihrem Wohnsitzland bleiben vorbehalten. Stand: ${LEGAL_UPDATED}.`,
      ],
    },
  ],
};

const rules: LegalDoc = {
  title: 'Regeln von shayra.',
  sections: [
    {
      h: 'Wofür shayra. da ist',
      p: ['shayra. ist für Musliminnen und Muslime, die ernsthaft heiraten möchten. Behandle alle so, wie du und deine Familie behandelt werden möchten.'],
    },
    {
      h: 'Das ist erwünscht',
      p: [
        'Ehrliche Angaben und echte, aktuelle Fotos von dir.',
        'Respektvolle, anständige Sprache – auch wenn du kein Interesse hast.',
        'Ein Gespräch freundlich beenden, statt einfach zu verschwinden.',
        'Die Familie einbeziehen, wenn es ernst wird.',
      ],
    },
    {
      h: 'Das ist nicht erlaubt',
      p: [
        'Unter 18 Jahren oder ohne ernsthafte Heiratsabsicht dabei sein.',
        'Falsche Angaben, fremde Fotos oder mehrere Konten.',
        'Beleidigungen, Drohungen, Belästigung oder Druck.',
        'Anzügliche oder freizügige Fotos und Nachrichten.',
        'Nach Geld fragen, Geschäfte, Werbung oder Links zu anderen Diensten.',
        'Telefonnummern oder Profilnamen in öffentliche Profiltexte schreiben (im Chat nach dem Match darfst du selbst entscheiden).',
        'Hass gegen andere wegen Herkunft, Hautfarbe, Rechtsschule oder Glaubenspraxis.',
      ],
    },
    {
      h: 'Was bei Verstössen passiert',
      p: [
        'Melde Verstösse direkt im Profil oder Chat. Wir prüfen Meldungen so schnell wie möglich, in der Regel innerhalb von 24 Stunden. Wer gemeldet wurde, erfährt nicht, von wem.',
        'Je nach Schwere: Hinweis, Pause oder Sperre. Nach einer Sperre gibt es mit derselben Nummer eine letzte Chance; nach der zweiten Sperre ist die Nummer dauerhaft gesperrt.',
        'Bei Gefahr für Leib und Leben wende dich sofort an die Polizei.',
      ],
    },
  ],
};

const imprint: LegalDoc = {
  title: 'Impressum',
  sections: [
    {
      h: 'Anbieterin',
      p: [c.name, c.address, `E-Mail: ${c.email}`, `UID: ${c.uid}`],
    },
    {
      h: 'Verantwortlich für den Inhalt',
      p: [`${c.name}, vertreten durch die Geschäftsführung.`],
    },
    {
      h: 'Quellen',
      p: ['Ortsliste für den Wohnort: GeoNames (geonames.org), Lizenz CC BY 4.0.'],
    },
  ],
};

const deletion: LegalDoc = {
  title: 'Konto löschen',
  sections: [
    {
      h: 'In der App (am einfachsten)',
      p: [
        'Öffne shayra. → Profil → ganz unten «Konto löschen». Tippe zur Bestätigung das angezeigte Wort ein.',
        'Du bist sofort für alle unsichtbar; deine Matches und Chats verschwinden. Nach 30 Tagen werden dein Konto, deine Fotos, Sprachnachrichten und Antworten endgültig gelöscht. Bis dahin kannst du dich wieder anmelden und «Konto behalten» wählen.',
      ],
    },
    {
      h: 'Ohne App',
      p: [
        `Du hast die App nicht mehr? Schreib uns von dir aus an ${c.email} mit der Handynummer deines Kontos. Wir bestätigen dir die Löschung, nachdem wir geprüft haben, dass das Konto dir gehört.`,
      ],
    },
    {
      h: 'Was bleibt',
      p: [
        'Nur wenn ein Konto wegen Verstössen gesperrt war: ein unlesbarer Fingerabdruck der Handynummer und die Zahl der Sperren (siehe Datenschutzerklärung). Ein Gold-Abo bei Apple oder Google musst du selbst in den Einstellungen deines Handys kündigen.',
      ],
    },
  ],
};

/** Für Google Play («Sicherheitsstandards zum Schutz von Kindern»): öffentlich unter /legal/child-safety, mit englischer Fassung. */
const childSafety: LegalDoc = {
  title: 'Kinderschutz',
  sections: [
    {
      h: 'Null Toleranz',
      p: [
        `shayra. (Anbieterin: ${c.name}) ist nur für Erwachsene ab 18 Jahren. Sexueller Missbrauch und sexuelle Ausbeutung von Kindern sind bei shayra. ausnahmslos verboten. Dazu gehören Darstellungen von sexuellem Missbrauch von Kindern, sexualisierte Inhalte mit Minderjährigen, das gezielte Ansprechen oder Anwerben von Minderjährigen (Grooming) und jede Form von Kinderhandel oder Zwangsheirat von Minderjährigen.`,
      ],
    },
    {
      h: 'Wie wir Kinder schützen',
      p: [
        'Bei der Anmeldung geben alle ihr Geburtsdatum an; unter 18 Jahren ist keine Anmeldung möglich. Konten von Minderjährigen löschen wir, sobald wir davon erfahren.',
        'Jedes Foto wird vor der Freigabe geprüft. Telefonnummern und Links sind in den ersten Nachrichten ausgeblendet. Eine freiwillige Prüfung mit Ausweis und Selfie ist möglich.',
      ],
    },
    {
      h: 'Melden',
      p: [
        `In jedem Profil und in jedem Chat gibt es «Melden». Du kannst uns auch jederzeit an ${c.email} schreiben. Meldungen zum Kinderschutz prüfen wir vorrangig.`,
      ],
    },
    {
      h: 'Was wir tun',
      p: [
        'Bei einem Verdacht sperren wir das Konto sofort und entfernen die Inhalte. Wir sichern die nötigen Informationen und melden Darstellungen von sexuellem Missbrauch von Kindern und andere Fälle an die zuständigen Behörden (in der Schweiz an die Polizei bzw. fedpol). Wir halten die geltenden Gesetze zum Schutz von Kindern ein.',
        'Wenn ein Kind in Gefahr ist, wende dich sofort an die Polizei.',
      ],
    },
    {
      h: 'Kontakt für Kinderschutz',
      p: [`${c.name}, ${c.address}. E-Mail: ${c.email}`],
    },
    {
      h: 'English',
      p: [
        `shayra. (provider: ${c.name}) is for adults aged 18 and over only. Child sexual abuse and exploitation (CSAE) are strictly prohibited, including child sexual abuse material (CSAM), sexualised content involving minors, grooming, and any form of child trafficking or forced marriage of minors.`,
        'Everyone enters their date of birth when signing up; people under 18 cannot register, and we delete accounts of minors as soon as we learn about them. Every photo is checked before it is shown, and phone numbers and links are hidden in the first messages.',
        `Every profile and chat has a "Report" button. You can also write to us at any time at ${c.email}. Reports about child safety are handled with priority.`,
        'If we suspect abuse, we block the account immediately, remove the content, preserve the necessary information and report CSAM and other cases to the competent authorities (in Switzerland the police or fedpol). We comply with all applicable child safety laws. If a child is in danger, contact the police immediately.',
        `Child safety contact: ${c.name}, ${c.address}. Email: ${c.email}`,
      ],
    },
  ],
};

export const DOCS_DE: Record<LegalDocId, LegalDoc> = { privacy, terms, rules, imprint, delete: deletion, 'child-safety': childSafety };
