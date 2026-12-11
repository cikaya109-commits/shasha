import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { RegisterFrame } from '@/components/RegisterFrame';
import { Body, Checkbox, Chips, ErrorText, Field, LinkButton, PrimaryButton, RadioRow } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useFaithConsent } from '@/lib/faithConsent';
import {
  acceptsOwn,
  defaultDraft,
  IMPORTANCE,
  isValidAnswer,
  loadMyAnswers,
  QUESTIONS,
  saveAnswer,
  toggleAccepted,
  type Importance,
} from '@/lib/values';

type Draft = { answer: number | null; accepted: number[]; importance: Importance };

/** Werte-Fragebogen: Einführung, dann 10 Fragen; jede Antwort wird sofort gespeichert. */
export default function ValuesScreen() {
  const { loading, profile } = useAuth();
  const { consent } = useFaithConsent(!!profile);
  if (loading) return null;
  if (!profile) return <Redirect href="/" />;
  // Zustimmung zu Glaubensangaben widerrufen → kein Fragebogen, Hinweis mit Weg zurück
  if (consent && !consent.active) return <NoConsent />;
  return <Questionnaire userId={profile.id} male={profile.gender === 'male'} />;
}

function NoConsent() {
  const { t } = useTranslation();
  const { from } = useLocalSearchParams<{ from?: string }>();
  return (
    <RegisterFrame title={t('faith.valuesBlockedTitle')} onBack={() => router.replace(from === 'profile' ? '/profile' : '/discover')}>
      <Body>{t('faith.valuesBlocked')}</Body>
      <PrimaryButton label={t('faith.openSettings')} onPress={() => router.push('/faith-consent')} />
    </RegisterFrame>
  );
}

function Questionnaire({ userId, male }: { userId: string; male: boolean }) {
  const { t } = useTranslation();
  const tKey = t as unknown as (key: string, opts?: object) => string;
  const { from } = useLocalSearchParams<{ from?: string }>();
  const done = () => router.replace(from === 'profile' ? '/profile' : '/discover');

  const [step, setStep] = useState(0);
  const [drafts, setDrafts] = useState<Record<number, Draft>>(() =>
    Object.fromEntries(QUESTIONS.map((q) => [q.id, defaultDraft(q)])),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    loadMyAnswers().then((list) => {
      if (list.length === 0) return;
      setDrafts((d) => {
        const next = { ...d };
        for (const a of list) next[a.question_id] = { answer: a.answer, accepted: a.accepted, importance: a.importance };
        return next;
      });
    });
  }, []);

  if (step === 0) {
    return (
      <RegisterFrame title={t('values.intro.title')} onBack={from === 'profile' || from === 'discover' ? done : null}>
        <Body>{t('values.intro.text')}</Body>
        <Body muted>{t('values.intro.privacy')}</Body>
        <PrimaryButton label={t('values.intro.start')} onPress={() => setStep(1)} />
        <LinkButton label={t('values.intro.later')} onPress={done} />
      </RegisterFrame>
    );
  }

  const q = QUESTIONS[step - 1];
  const draft = drafts[q.id];
  const set = (patch: Partial<Draft>) => setDrafts((d) => ({ ...d, [q.id]: { ...d[q.id], ...patch } }));
  const option = (i: number) => tKey(`values.q.${q.topic}.o${i}`);
  const last = step === QUESTIONS.length;
  const go = () => (last ? done() : setStep(step + 1));

  async function next() {
    if (!isValidAnswer(q, draft) || draft.answer === null) return;
    setBusy(true);
    setError(false);
    const ok = await saveAnswer(userId, { question_id: q.id, answer: draft.answer, accepted: draft.accepted, importance: draft.importance });
    setBusy(false);
    if (!ok) {
      setError(true);
      return;
    }
    go();
  }

  return (
    <RegisterFrame
      step={step}
      total={QUESTIONS.length}
      stepText={t('values.questionOf', { current: step, total: QUESTIONS.length })}
      title={tKey(`values.q.${q.topic}.question`)}
      onBack={() => setStep(step - 1)}
    >
      <Body muted style={styles.category}>{tKey(`values.categories.${q.category}`)}</Body>

      <Field label={t('values.myAnswer')}>
        <View style={styles.list} accessibilityRole="radiogroup">
          {Array.from({ length: q.options }, (_, i) => (
            <RadioRow key={i} selected={draft.answer === i} onPress={() => set({ answer: i })} label={option(i)} />
          ))}
        </View>
      </Field>

      <Field label={t(male ? 'values.acceptedMale' : 'values.acceptedFemale')}>
        <Body muted style={styles.hint}>{t('values.acceptedHint')}</Body>
        <View style={styles.list}>
          {Array.from({ length: q.options }, (_, i) => (
            <Checkbox key={i} checked={draft.accepted.includes(i)} onToggle={() => set({ accepted: toggleAccepted(draft.accepted, i) })}>
              <Body>{option(i)}</Body>
            </Checkbox>
          ))}
        </View>
        {!acceptsOwn(draft) ? <Body muted style={styles.hint}>{t('values.ownNotAccepted')}</Body> : null}
      </Field>

      <Field label={t('values.importance')}>
        <Chips
          options={IMPORTANCE.map((v) => ({ value: v, label: tKey(`values.imp.${v}`) }))}
          value={draft.importance}
          onSelect={(v) => set({ importance: v })}
        />
        {draft.importance === 'dealbreaker' ? <Body muted style={styles.hint}>{t('values.dealbreakerHint')}</Body> : null}
      </Field>

      {error ? <ErrorText>{t('values.saveError')}</ErrorText> : null}
      <PrimaryButton label={last ? t('values.finish') : t('values.next')} onPress={next} loading={busy} disabled={draft.answer === null || !isValidAnswer(q, draft)} />
      <LinkButton label={t('values.skip')} onPress={go} />
    </RegisterFrame>
  );
}

const styles = StyleSheet.create({
  category: { fontSize: 13, marginTop: -8 },
  hint: { fontSize: 13 },
  list: { gap: 8 },
});
