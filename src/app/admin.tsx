/**
 * Verwaltung (nur im Browser): Anmeldung mit E-Mail + Passwort + Code aus der Authenticator-App.
 * Alle Rechte prüft der Server. Diese Seite zeigt nur an, was der Server erlaubt.
 */
import { WebHead } from '@/components/WebHead';
import { Redirect } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '@/components/AppText';

import {
  ACTION_LABELS,
  actionsFor,
  adminApi,
  adminError,
  BUTTON_LABELS,
  WARN_NOTE_MAX,
  WARN_REASON_LABELS,
  WARN_REASONS,
  warnProblem,
  type WarnReason,
  formatPhone,
  REASON_LABELS,
  STATUS_LABELS,
  type AdminAction,
  type Person,
  type Report,
} from '@/lib/admin';
import { supabase } from '@/lib/supabase';
import { brand, fonts } from '@/theme/tokens';

type Stage = 'loading' | 'login' | 'enroll' | 'verify' | 'ready' | 'denied';
type Tab = 'reports' | 'photos' | 'stories' | 'search' | 'log';

const C = { bg: '#F4F2F6', card: '#FFFFFF', border: '#E2E1E6', text: '#1B1B1D', muted: '#5C5F66', red: '#C2373C', green: '#2E7D4F', navy: brand.navy };

export default function Admin() {
  if (Platform.OS !== 'web') return <Redirect href="/" />;
  return <AdminWeb />;
}

function AdminWeb() {
  const [stage, setStage] = useState<Stage>('loading');
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!supabase) return setStage('login');
    const { data } = await supabase.auth.getSession();
    if (!data.session || !data.session.user.email) return setStage('login');
    const isAdmin = await adminApi.whoami().catch(() => false);
    if (!isAdmin) return setStage('denied');
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.currentLevel === 'aal2') return setStage('ready');
    const { data: factors } = await supabase.auth.mfa.listFactors();
    setStage((factors?.totp ?? []).some((f) => f.status === 'verified') ? 'verify' : 'enroll');
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const signOut = async () => {
    await supabase?.auth.signOut();
    setError(null);
    setStage('login');
  };

  return (
    <View style={styles.page}>
      <WebHead>
        <title>Verwaltung – shayra.</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="referrer" content="no-referrer" />
      </WebHead>
      <View style={styles.top}>
        <Text style={styles.brand}>shayra. Verwaltung</Text>
        {stage !== 'login' && stage !== 'loading' ? <SmallButton label="Abmelden" onPress={signOut} /> : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {stage === 'loading' ? <ActivityIndicator style={{ marginTop: 40 }} /> : null}
      {stage === 'login' ? <Login onDone={refresh} setError={setError} /> : null}
      {stage === 'enroll' ? <Enroll onDone={refresh} setError={setError} /> : null}
      {stage === 'verify' ? <Verify onDone={refresh} setError={setError} /> : null}
      {stage === 'denied' ? <Box><Text style={styles.p}>Dieses Konto hat keinen Zugang zur Verwaltung.</Text></Box> : null}
      {stage === 'ready' ? <Dashboard setError={setError} /> : null}
    </View>
  );
}

// ---------------------------------------------------------------
// Anmeldung
// ---------------------------------------------------------------
function Login({ onDone, setError }: { onDone: () => void; setError: (e: string | null) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<string | null>(null);

  const login = async () => {
    if (!supabase) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setError(adminError(error));
    else onDone();
  };
  const signUp = async () => {
    if (!supabase) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: `${window.location.origin}/admin` },
    });
    setBusy(false);
    if (error) setError(adminError(error));
    else setInfo('Fast fertig: Wir haben dir eine E-Mail geschickt. Klicke auf den Link darin und melde dich danach hier an.');
  };

  return (
    <Box>
      <Text style={styles.h}>Anmelden</Text>
      <Field label="E-Mail">
        <TextInput style={styles.input} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      </Field>
      <Field label="Passwort (mindestens 12 Zeichen)">
        <TextInput style={styles.input} value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" onSubmitEditing={login} />
      </Field>
      <BigButton label="Anmelden" onPress={login} busy={busy} disabled={!email || password.length < 12} />
      {info ? <Text style={styles.info}>{info}</Text> : null}
      <Text style={styles.muted}>Noch kein Zugang? Nur die freigegebene E-Mail-Adresse kann ein Konto anlegen.</Text>
      <SmallButton label="Konto anlegen" onPress={signUp} disabled={busy || !email || password.length < 12} />
    </Box>
  );
}

function Enroll({ onDone, setError }: { onDone: () => void; setError: (e: string | null) => void }) {
  const [factor, setFactor] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      if (!supabase) return;
      // alte, nie bestätigte Versuche aufräumen
      const { data: list } = await supabase.auth.mfa.listFactors();
      for (const f of list?.all ?? []) if (f.status !== 'verified') await supabase.auth.mfa.unenroll({ factorId: f.id });
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `shayra Verwaltung ${Date.now()}` });
      if (error || !data) return setError(adminError(error));
      setFactor({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    })();
  }, [setError]);

  const verify = async () => {
    if (!supabase || !factor) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: code.trim() });
    setBusy(false);
    if (error) setError(adminError(error));
    else onDone();
  };

  return (
    <Box>
      <Text style={styles.h}>Zweiter Schritt einrichten (einmalig)</Text>
      <Text style={styles.p}>1. Öffne auf dem iPhone die App «Passwörter» (oder Google Authenticator) und scanne diesen Code.</Text>
      {factor ? (
        <>
          <Image source={{ uri: factor.qr }} style={styles.qr} accessibilityLabel="QR-Code für die Authenticator-App" />
          <Text style={styles.muted} selectable>Oder diesen Schlüssel von Hand eingeben: {factor.secret}</Text>
        </>
      ) : (
        <ActivityIndicator />
      )}
      <Text style={styles.p}>2. Gib den 6-stelligen Code ein, den die App jetzt anzeigt.</Text>
      <TextInput style={styles.input} value={code} onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" autoComplete="one-time-code" onSubmitEditing={verify} />
      <BigButton label="Bestätigen" onPress={verify} busy={busy} disabled={code.length !== 6 || !factor} />
    </Box>
  );
}

function Verify({ onDone, setError }: { onDone: () => void; setError: (e: string | null) => void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const verify = async () => {
    if (!supabase) return;
    setBusy(true);
    setError(null);
    const { data } = await supabase.auth.mfa.listFactors();
    const factor = (data?.totp ?? []).find((f) => f.status === 'verified');
    if (!factor) {
      setBusy(false);
      return onDone();
    }
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: code.trim() });
    setBusy(false);
    if (error) setError(adminError(error));
    else onDone();
  };
  return (
    <Box>
      <Text style={styles.h}>Code eingeben</Text>
      <Text style={styles.p}>Gib den 6-stelligen Code aus deiner Authenticator-App ein.</Text>
      <TextInput style={styles.input} value={code} onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" autoComplete="one-time-code" onSubmitEditing={verify} autoFocus />
      <BigButton label="Weiter" onPress={verify} busy={busy} disabled={code.length !== 6} />
    </Box>
  );
}

// ---------------------------------------------------------------
// Verwaltung
// ---------------------------------------------------------------
function Dashboard({ setError }: { setError: (e: string | null) => void }) {
  const [tab, setTab] = useState<Tab>('reports');
  const [counts, setCounts] = useState({ reports: 0, photos: 0, stories: 0 });
  const reload = useCallback(async () => {
    try {
      const [r, p, s] = await Promise.all([adminApi.reports(), adminApi.photoQueue(), adminApi.stories()]);
      setCounts({ reports: r.length, photos: p.length, stories: s.filter((x) => x.status === 'review').length });
    } catch (e) {
      setError(adminError(e));
    }
  }, [setError]);
  useEffect(() => {
    reload();
  }, [reload, tab]);

  const tabs: [Tab, string][] = [
    ['reports', `Meldungen (${counts.reports})`],
    ['photos', `Fotos prüfen (${counts.photos})`],
    ['stories', `Erfolgsgeschichten (${counts.stories})`],
    ['search', 'Konto suchen'],
    ['log', 'Protokoll'],
  ];
  return (
    <View style={{ gap: 16 }}>
      <View style={styles.tabs}>
        {tabs.map(([k, label]) => (
          <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} onPress={() => setTab(k)} style={[styles.tab, tab === k && styles.tabOn]}>
            <Text style={[styles.tabText, tab === k && { color: '#FFFFFF' }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {tab === 'reports' ? <Reports setError={setError} onChange={reload} /> : null}
      {tab === 'photos' ? <PhotoQueue setError={setError} onChange={reload} /> : null}
      {tab === 'stories' ? <Stories setError={setError} onChange={reload} /> : null}
      {tab === 'search' ? <Search setError={setError} /> : null}
      {tab === 'log' ? <Log setError={setError} /> : null}
    </View>
  );
}

function Reports({ setError, onChange }: { setError: (e: string | null) => void; onChange: () => void }) {
  const [list, setList] = useState<Report[] | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const load = useCallback(() => {
    adminApi.reports().then(setList).catch((e) => setError(adminError(e)));
  }, [setError]);
  useEffect(load, [load]);

  const resolve = async (r: Report, action: 'dismiss' | 'pause' | 'ban') => {
    const text = { dismiss: 'Kein Verstoss: Meldung schliessen?', pause: `${r.reported.first_name} pausieren (unsichtbar, bis du die Pause aufhebst)?`, ban: `${r.reported.first_name} SPERREN? Das zählt für die Regel «höchstens 2 Möglichkeiten».` }[action];
    if (!window.confirm(text)) return;
    const note = action === 'dismiss' ? undefined : window.prompt('Kurze Notiz fürs Protokoll (freiwillig):') ?? undefined;
    try {
      await adminApi.resolve(r.id, action, note);
      load();
      onChange();
    } catch (e) {
      setError(adminError(e));
    }
  };

  if (!list) return <ActivityIndicator />;
  if (!list.length) return <Box><Text style={styles.p}>Keine offenen Meldungen. 🎉</Text></Box>;
  return (
    <View style={{ gap: 12 }}>
      {list.map((r) => (
        <Box key={r.id}>
          <View style={styles.rowBetween}>
            <Text style={[styles.h, r.reason === 'underage' || r.reason === 'money' ? { color: C.red } : null]}>{REASON_LABELS[r.reason] ?? r.reason}</Text>
            <Text style={styles.muted}>{new Date(r.created_at).toLocaleString('de-CH')}</Text>
          </View>
          <Text style={styles.p}>Gemeldet von {r.reporter.first_name ?? '–'}{r.blocked ? ' (hat auch blockiert)' : ''}</Text>
          {r.note ? <Text style={styles.quote}>«{r.note}»</Text> : null}
          {r.interest_note ? (
            <View style={{ gap: 6 }}>
              <Text style={styles.p}>Interesse mit Nachricht an {r.reporter.first_name ?? '–'}{r.interest_note.hidden ? ' (ausgeblendet)' : ''}:</Text>
              <Text style={styles.quote}>«{r.interest_note.text}»</Text>
              {!r.interest_note.hidden ? (
                <SmallButton
                  label="Nachricht ausblenden"
                  onPress={async () => {
                    if (!window.confirm('Diese Nachricht ausblenden? Die Empfängerin sieht sie dann nicht mehr.')) return;
                    try {
                      await adminApi.hideInterestNote(r.reported.id, r.reporter.id);
                      load();
                    } catch (e) {
                      setError(adminError(e));
                    }
                  }}
                />
              ) : null}
            </View>
          ) : null}
          <PersonCard person={r.reported} reportId={r.match_id ? r.id : undefined} />
          <View style={styles.buttons}>
            <SmallButton label="Kein Verstoss" onPress={() => resolve(r, 'dismiss')} />
            <SmallButton label="Verwarnen" onPress={() => setWarning(warning === r.id ? null : r.id)} />
            <SmallButton label="Pausieren" onPress={() => resolve(r, 'pause')} />
            <SmallButton label="Sperren" danger onPress={() => resolve(r, 'ban')} />
          </View>
          {warning === r.id ? (
            <WarnForm
              person={r.reported}
              reportId={r.id}
              onCancel={() => setWarning(null)}
              onDone={() => {
                setWarning(null);
                load();
                onChange();
              }}
            />
          ) : null}
        </Box>
      ))}
    </View>
  );
}

/** Kurzinfo zu einem Konto, aufklappbar mit Profil, scharfen Fotos und (bei Meldung aus dem Chat) dem Chat. */
function PersonCard({ person, reportId, actions, onAction }: { person: Person; reportId?: string; actions?: boolean; onAction?: (p: Person) => void }) {
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [chat, setChat] = useState<Awaited<ReturnType<typeof adminApi.chat>> | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [warnOpen, setWarnOpen] = useState(false);

  const toggle = async () => {
    setOpen(!open);
    if (open || detail) return;
    try {
      const d = await adminApi.profile(person.id);
      setDetail(d);
      const photos = (d.photos as { id: string }[]) ?? [];
      setUrls(await adminApi.photoUrls(photos.map((p) => p.id)));
    } catch (e) {
      setErr(adminError(e));
    }
  };
  const showChat = async () => {
    if (!reportId) return;
    try {
      setChat(await adminApi.chat(reportId));
    } catch (e) {
      setErr(adminError(e));
    }
  };
  const act = async (a: AdminAction) => {
    const texts: Record<AdminAction, string> = {
      pause: `${person.first_name} pausieren?`,
      unpause: `Pause von ${person.first_name} aufheben?`,
      ban: `${person.first_name} SPERREN? Das zählt für die Regel «höchstens 2 Möglichkeiten».`,
      unban: `${person.first_name} entsperren? (Die Sperre zählt dann nicht mehr.)`,
      delete: `Löschung für ${person.first_name} einleiten? Nur nach geprüfter Anfrage! Die Person ist sofort unsichtbar, Chats verschwinden. Sie kann 30 Tage lang selbst «Konto behalten» wählen.`,
    };
    if (!window.confirm(texts[a])) return;
    const note = window.prompt(a === 'delete' ? 'Wie wurde die Anfrage geprüft? (fürs Protokoll)' : 'Kurze Notiz fürs Protokoll (freiwillig):') ?? undefined;
    try {
      onAction?.(await adminApi.setStatus(person.id, a, note));
    } catch (e) {
      setErr(adminError(e));
    }
  };

  const photos = (detail?.photos as { id: string; position: number; status: string; reason: string | null }[]) ?? [];
  const warns = (detail?.warning_list as { reason: string; note: string | null; created_at: string; seen_at: string | null }[]) ?? [];
  const prev = (detail?.reports as { id: string; reason: string; status: string; created_at: string }[]) ?? [];
  return (
    <View style={styles.person}>
      <View style={styles.rowBetween}>
        <Text style={styles.personName}>
          {person.first_name ?? '–'}, {person.age ?? '?'} · {person.gender === 'female' ? 'Frau' : 'Mann'} · {person.city ?? '–'} ({person.country ?? '–'}){person.is_demo ? ' · Testprofil' : ''}
        </Text>
        <Text style={[styles.badge, person.status === 'banned' ? { color: C.red } : person.status === 'active' ? { color: C.green } : null]}>{STATUS_LABELS[person.status]}</Text>
      </View>
      <Text style={styles.muted}>
        Tel. {formatPhone(person.phone)} · seit {new Date(person.created_at).toLocaleDateString('de-CH')} · Meldungen offen {person.reports_open} / gesamt {person.reports_total} · Sperren {person.strikes}
        {person.warnings ? ` · Verwarnungen ${person.warnings}${person.warnings_unseen ? ` (${person.warnings_unseen} noch nicht gelesen)` : ' (alle gelesen)'}` : ''}
        {person.verified_level > 0 ? ' · verifiziert' : ''}
      </Text>
      <View style={styles.buttons}>
        <SmallButton label={open ? 'Profil zuklappen' : 'Profil ansehen'} onPress={toggle} />
        {reportId ? <SmallButton label="Gemeldeten Chat ansehen" onPress={showChat} /> : null}
        {actions && person.status !== 'deleting' ? <SmallButton label="Verwarnen" onPress={() => setWarnOpen(!warnOpen)} /> : null}
        {actions ? actionsFor(person.status).map((a) => <SmallButton key={a} label={BUTTON_LABELS[a]} danger={a === 'ban' || a === 'delete'} onPress={() => act(a)} />) : null}
      </View>
      {err ? <Text style={styles.error}>{err}</Text> : null}
      {warnOpen ? (
        <WarnForm
          person={person}
          onCancel={() => setWarnOpen(false)}
          onDone={(p) => {
            setWarnOpen(false);
            setDetail(null);
            setOpen(false);
            onAction?.(p);
          }}
        />
      ) : null}
      {open && detail ? (
        <View style={{ gap: 8 }}>
          <View style={styles.photos}>
            {photos.map((p) => (
              <View key={p.id} style={{ gap: 4 }}>
                {urls[p.id] ? <Image source={{ uri: urls[p.id] }} style={styles.photo} /> : <View style={[styles.photo, styles.photoMissing]} />}
                <Text style={styles.muted}>Foto {p.position + 1}: {p.status}{p.reason ? ` (${p.reason})` : ''}</Text>
              </View>
            ))}
          </View>
          {(['nationality', 'job', 'education', 'marital_status', 'children'] as const).map((k) => (
            <Text key={k} style={styles.p}>{k}: {String(detail[k] ?? '–')}</Text>
          ))}
          <Text style={styles.p}>Über mich: {String(detail.about ?? '–')}</Text>
          <Text style={styles.p}>Idealer Partner: {String(detail.ideal_partner ?? '–')}</Text>
          {warns.length ? (
            <Text style={styles.p}>
              Verwarnungen: {warns.map((w) => `${WARN_REASON_LABELS[w.reason as WarnReason] ?? w.reason}${w.note ? ` «${w.note}»` : ''} (${new Date(w.created_at).toLocaleDateString('de-CH')}, ${w.seen_at ? 'gelesen' : 'noch nicht gelesen'})`).join(' · ')}
            </Text>
          ) : null}
          {prev.length ? <Text style={styles.p}>Frühere Meldungen: {prev.map((r) => `${REASON_LABELS[r.reason] ?? r.reason} (${r.status}, ${new Date(r.created_at).toLocaleDateString('de-CH')})`).join(' · ')}</Text> : null}
        </View>
      ) : null}
      {chat ? (
        <View style={styles.chat}>
          {chat.length === 0 ? <Text style={styles.muted}>Kein Chat (mehr) vorhanden.</Text> : null}
          {chat.map((m, i) => (
            <Text key={i} style={[styles.p, m.sender === person.id ? { color: C.red } : null]}>
              {new Date(m.created_at).toLocaleString('de-CH')} · {m.sender === person.id ? person.first_name : 'Gegenüber'}:{' '}
              {m.type === 'voice' ? `[Sprachnachricht ${m.duration ?? '?'} s]` : m.hidden ? `[ausgeblendet: ${m.hidden}]` : m.body}
              {m.flag ? `  ⚠ ${m.flag}` : ''}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Verwarnung schreiben: Grund wählen, kurzer Satz (bei «Sonstiges» Pflicht). Die Person sieht sie beim nächsten Öffnen der App.
 *  Bestätigung direkt in der Seite (keine Browser-Fenster, die Safari blockieren kann). */
function WarnForm({ person, reportId, onCancel, onDone }: { person: Person; reportId?: string; onCancel: () => void; onDone: (p: Person) => void }) {
  const [reason, setReason] = useState<WarnReason | null>(null);
  const [note, setNote] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const check = () => {
    setErr(null);
    const problem = warnProblem(reason, note);
    if (problem) return setErr(problem);
    setConfirming(true);
  };
  const send = async () => {
    if (!reason || warnProblem(reason, note)) return;
    setBusy(true);
    setErr(null);
    try {
      onDone(await adminApi.warn(person.id, reason, note, reportId));
    } catch (e) {
      setErr(adminError(e));
      setConfirming(false);
    }
    setBusy(false);
  };
  return (
    <View style={styles.warnBox}>
      <Text style={styles.label}>1. Grund wählen</Text>
      <View style={styles.buttons}>
        {WARN_REASONS.map((r) => (
          <Pressable
            key={r}
            accessibilityRole="radio"
            accessibilityState={{ selected: reason === r }}
            onPress={() => {
              setReason(r);
              setErr(null);
              setConfirming(false);
            }}
            style={[styles.tab, reason === r && styles.tabOn]}
          >
            <Text style={[styles.tabText, reason === r && { color: '#FFFFFF' }]}>{reason === r ? '✓ ' : ''}{WARN_REASON_LABELS[r]}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.label}>2. Kurzer Satz an die Person {reason === 'other' ? '(nötig)' : '(freiwillig)'} – sie sieht ihn so, wie du ihn schreibst</Text>
      <TextInput
        value={note}
        onChangeText={(v) => {
          setNote(v);
          setConfirming(false);
        }}
        multiline
        maxLength={WARN_NOTE_MAX}
        style={[styles.input, { minHeight: 70, maxWidth: 640 }]}
        placeholder="z. B. Bitte schreibe respektvoll."
      />
      <Text style={styles.muted}>{note.trim().length} / {WARN_NOTE_MAX}</Text>
      {err ? <Text style={styles.error}>{err}</Text> : null}
      {confirming && reason ? (
        <View style={styles.confirmBox}>
          <Text style={styles.p}>
            <Text style={{ fontFamily: fonts.bodySemiBold }}>{person.first_name ?? '–'} verwarnen</Text> wegen «{WARN_REASON_LABELS[reason].replace(' (Satz nötig)', '')}»?
            Die Person sieht die Verwarnung beim nächsten Öffnen der App – ohne zu erfahren, wer gemeldet hat.
          </Text>
          <View style={styles.buttons}>
            <BigButton label="Ja, verwarnen" onPress={send} busy={busy} />
            <SmallButton label="Zurück" onPress={() => setConfirming(false)} disabled={busy} />
          </View>
        </View>
      ) : (
        <View style={styles.buttons}>
          <BigButton label="Verwarnung senden" onPress={check} />
          <SmallButton label="Abbrechen" onPress={onCancel} />
        </View>
      )}
    </View>
  );
}

function PhotoQueue({ setError, onChange }: { setError: (e: string | null) => void; onChange: () => void }) {
  const [list, setList] = useState<Awaited<ReturnType<typeof adminApi.photoQueue>> | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const load = useCallback(async () => {
    try {
      const l = await adminApi.photoQueue();
      setList(l);
      setUrls(await adminApi.photoUrls(l.slice(0, 50).map((p) => p.id)));
    } catch (e) {
      setError(adminError(e));
    }
  }, [setError]);
  useEffect(() => {
    load();
  }, [load]);
  const decide = async (id: string, approve: boolean) => {
    try {
      await adminApi.decidePhoto(id, approve);
      load();
      onChange();
    } catch (e) {
      setError(adminError(e));
    }
  };
  if (!list) return <ActivityIndicator />;
  if (!list.length) return <Box><Text style={styles.p}>Keine Fotos zu prüfen.</Text></Box>;
  return (
    <View style={styles.photos}>
      {list.map((p) => (
        <Box key={p.id}>
          {urls[p.id] ? <Image source={{ uri: urls[p.id] }} style={styles.photoBig} /> : <View style={[styles.photoBig, styles.photoMissing]} />}
          <Text style={styles.p}>{p.person.first_name}, {p.person.age} · Foto {p.position + 1}</Text>
          <View style={styles.buttons}>
            <SmallButton label="Freigeben" onPress={() => decide(p.id, true)} />
            <SmallButton label="Ablehnen" danger onPress={() => decide(p.id, false)} />
          </View>
        </Box>
      ))}
    </View>
  );
}

function Search({ setError }: { setError: (e: string | null) => void }) {
  const [q, setQ] = useState('');
  const [list, setList] = useState<Person[] | null>(null);
  const run = async () => {
    try {
      setList(await adminApi.search(q));
    } catch (e) {
      setError(adminError(e));
    }
  };
  return (
    <View style={{ gap: 12 }}>
      <Box>
        <Field label="Handynummer oder Vorname">
          <TextInput style={styles.input} value={q} onChangeText={setQ} onSubmitEditing={run} placeholder="z. B. 079 123 45 67 oder Amina" />
        </Field>
        <BigButton label="Suchen" onPress={run} disabled={q.trim().length < 2} />
        <Text style={styles.muted}>
          Löschung per E-Mail: Erst einleiten, wenn die Anfrage geprüft ist – schicke von unserem Telefon eine SMS an die Nummer des Kontos und lass sie
          mit einem Code bestätigen. Notiere im Protokoll, wie geprüft wurde.
        </Text>
      </Box>
      {list?.length === 0 ? <Text style={styles.p}>Nichts gefunden.</Text> : null}
      {list?.map((p) => (
        <Box key={p.id}>
          <PersonCard person={p} actions onAction={(np) => setList((l) => l?.map((x) => (x.id === np.id ? np : x)) ?? null)} />
        </Box>
      ))}
    </View>
  );
}

// Erfolgsgeschichten: beide haben zugestimmt → freigeben (auch gekürzt) oder ablehnen.
// Freigegebene können später noch abgelehnt (entfernt) werden.
function Stories({ setError, onChange }: { setError: (e: string | null) => void; onChange: () => void }) {
  const [list, setList] = useState<Awaited<ReturnType<typeof adminApi.stories>> | null>(null);
  const [edit, setEdit] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(() => {
    adminApi.stories().then(setList).catch((e) => setError(adminError(e)));
  }, [setError]);
  useEffect(load, [load]);
  const decide = async (id: string, approve: boolean, original: string) => {
    setBusy(id);
    setError(null);
    try {
      const text = edit[id];
      const res = await adminApi.reviewStory(id, approve, approve && text !== undefined && text.trim() !== original ? text : undefined);
      if (res?.error) setError(adminError(res.error));
    } catch (e) {
      setError(adminError(e));
    }
    setBusy(null);
    load();
    onChange();
  };
  if (!list) return <ActivityIndicator />;
  return (
    <View style={{ gap: 12 }}>
      <Text style={styles.muted}>
        Beide Personen haben zugestimmt. Erst nach «Freigeben» erscheint die Geschichte in der App (Entdecken, ganz unten). Du kannst den Text vorher kürzen. Zieht eine Person zurück, verschwindet die Geschichte sofort.
      </Text>
      {list.length === 0 ? (
        <Box>
          <Text style={styles.p}>Keine Geschichten.</Text>
        </Box>
      ) : null}
      {list.map((s) => (
        <Box key={s.id}>
          <View style={styles.rowBetween}>
            <Text style={styles.h}>{s.names}</Text>
            <Text style={[styles.badge, s.status === 'approved' && { color: C.green }]}>{s.status === 'approved' ? 'Freigegeben' : 'Wartet auf Prüfung'}</Text>
          </View>
          <Text style={styles.muted}>
            {[s.city, s.nikah, s.website ? 'Webseite: beide erlaubt' : 'Webseite: nein', new Date(s.created_at).toLocaleDateString('de-CH')].filter(Boolean).join(' · ')}
          </Text>
          {s.status === 'review' ? (
            <TextInput
              style={[styles.input, { minHeight: 120, maxWidth: 640 }]}
              multiline
              maxLength={600}
              value={edit[s.id] ?? s.story}
              onChangeText={(v) => setEdit((e) => ({ ...e, [s.id]: v }))}
            />
          ) : (
            <Text style={styles.quote}>«{s.story}»</Text>
          )}
          <Text style={styles.muted}>
            {s.a ? `${s.a.first_name ?? '–'} (${formatPhone(s.a.phone)})` : 'Konto gelöscht'} · {s.b ? `${s.b.first_name ?? '–'} (${formatPhone(s.b.phone)})` : 'Konto gelöscht'}
          </Text>
          <View style={styles.buttons}>
            {s.status === 'review' ? <SmallButton label="Freigeben" onPress={() => decide(s.id, true, s.story)} disabled={busy === s.id} /> : null}
            <SmallButton label={s.status === 'approved' ? 'Entfernen' : 'Ablehnen'} danger onPress={() => decide(s.id, false, s.story)} disabled={busy === s.id} />
          </View>
        </Box>
      ))}
    </View>
  );
}

function Log({ setError }: { setError: (e: string | null) => void }) {
  const [list, setList] = useState<Awaited<ReturnType<typeof adminApi.log>> | null>(null);
  useEffect(() => {
    adminApi.log().then(setList).catch((e) => setError(adminError(e)));
  }, [setError]);
  if (!list) return <ActivityIndicator />;
  return (
    <Box>
      {list.length === 0 ? <Text style={styles.p}>Noch keine Einträge.</Text> : null}
      {list.map((a, i) => (
        <Text key={i} style={styles.p}>
          {new Date(a.created_at).toLocaleString('de-CH')} · {ACTION_LABELS[a.action] ?? a.action}
          {a.target_name ? ` · ${a.target_name}` : ''}
          {a.note ? ` · «${a.note}»` : ''}
        </Text>
      ))}
    </Box>
  );
}

// ---------------------------------------------------------------
// Bausteine
// ---------------------------------------------------------------
function Box({ children }: { children: ReactNode }) {
  return <View style={styles.box}>{children}</View>;
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}
function BigButton({ label, onPress, busy, disabled }: { label: string; onPress: () => void; busy?: boolean; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled || busy} onPress={onPress} style={[styles.big, (disabled || busy) && { opacity: 0.4 }]}>
      <Text style={styles.bigText}>{busy ? '…' : label}</Text>
    </Pressable>
  );
}
function SmallButton({ label, onPress, danger, disabled }: { label: string; onPress: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.small, danger && { borderColor: C.red }, disabled && { opacity: 0.4 }]}>
      <Text style={[styles.smallText, danger && { color: C.red }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg, padding: 20, gap: 16, width: '100%', maxWidth: 1100, alignSelf: 'center' },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { fontFamily: fonts.heading, fontSize: 26, color: C.navy },
  box: { backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 16, gap: 10 },
  h: { fontFamily: fonts.bodySemiBold, fontSize: 18, color: C.text },
  p: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: C.text },
  muted: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: C.muted },
  info: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: C.green },
  error: { fontFamily: fonts.bodySemiBold, fontSize: 15, color: C.red, backgroundColor: '#FDECEC', padding: 10, borderRadius: 10 },
  quote: { fontFamily: fonts.body, fontSize: 15, fontStyle: 'italic', color: C.text },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 13, color: C.muted },
  input: { borderWidth: 1, borderColor: C.border, borderRadius: 10, padding: 12, fontSize: 16, fontFamily: fonts.body, backgroundColor: '#FFFFFF', maxWidth: 420 },
  big: { backgroundColor: C.navy, borderRadius: 999, height: 46, alignItems: 'center', justifyContent: 'center', maxWidth: 420, paddingHorizontal: 24 },
  bigText: { color: '#FFFFFF', fontFamily: fonts.bodySemiBold, fontSize: 15 },
  small: { alignSelf: 'flex-start', borderWidth: 1, borderColor: C.border, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#FFFFFF' },
  smallText: { fontFamily: fonts.bodySemiBold, fontSize: 14, color: C.text },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tab: { borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: C.border },
  tabOn: { backgroundColor: C.navy, borderColor: C.navy },
  tabText: { fontFamily: fonts.bodySemiBold, fontSize: 14, color: C.text },
  confirmBox: { backgroundColor: '#FFFFFF', borderColor: C.navy, borderWidth: 1, borderRadius: 12, padding: 12, gap: 10 },
  warnBox: { backgroundColor: '#FFF6DB', borderColor: '#F0D98C', borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 },
  person: { borderTopWidth: 1, borderTopColor: C.border, paddingTop: 10, gap: 8 },
  personName: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: C.text },
  badge: { fontFamily: fonts.bodySemiBold, fontSize: 13, color: C.muted },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  photo: { width: 140, height: 175, borderRadius: 10, backgroundColor: '#EEE' },
  photoBig: { width: 220, height: 275, borderRadius: 12, backgroundColor: '#EEE' },
  photoMissing: { borderWidth: 1, borderColor: C.border },
  qr: { width: 200, height: 200 },
  chat: { backgroundColor: '#FAFAFB', borderRadius: 10, padding: 12, gap: 6 },
});
