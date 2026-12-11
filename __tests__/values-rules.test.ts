jest.mock('@/lib/supabase', () => ({ supabase: null }));

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { LANGUAGES } from '@/i18n/languages';
import { acceptsOwn, CATEGORIES, defaultDraft, IMPORTANCE, isValidAnswer, QUESTIONS, toggleAccepted } from '@/lib/values';

const q1 = QUESTIONS[0];

describe('Werte-Fragebogen: Aufbau', () => {
  it('10 Fragen in genau den 6 Kategorien aus SPEC', () => {
    expect(QUESTIONS).toHaveLength(10);
    expect(new Set(QUESTIONS.map((q) => q.category))).toEqual(new Set(CATEGORIES));
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(10);
  });

  it('stimmt mit der Datenbank (value_questions) überein', () => {
    const sql = readFileSync(join(__dirname, '../supabase/migrations/20261206200000_werte.sql'), 'utf8');
    const rows = [...sql.matchAll(/\((\d+), '([a-z_]+)', '([a-z]+)', (\d+)\)/g)].map((m) => ({
      id: Number(m[1]),
      topic: m[2],
      category: m[3],
      options: Number(m[4]),
    }));
    expect(rows).toEqual(QUESTIONS);
  });

  it('jede Frage hat Frage-Text und alle Antworten in allen 7 Sprachen', () => {
    for (const code of LANGUAGES) {
      const v = JSON.parse(readFileSync(join(__dirname, `../src/i18n/locales/${code}.json`), 'utf8')).values;
      for (const q of QUESTIONS) {
        expect(v.q[q.topic].question).toBeTruthy();
        for (let i = 0; i < q.options; i++) expect(v.q[q.topic][`o${i}`]).toBeTruthy();
      }
      for (const c of CATEGORIES) expect(v.categories[c]).toBeTruthy();
      for (const i of IMPORTANCE) expect(v.imp[i]).toBeTruthy();
    }
  });
});

describe('Werte-Fragebogen: Antworten', () => {
  it('neu: alles akzeptiert, Wichtigkeit «wichtig», noch keine eigene Antwort', () => {
    expect(defaultDraft(q1)).toEqual({ answer: null, accepted: [], importance: 'important' });
  });

  it('mindestens eine akzeptierte Antwort bleibt immer', () => {
    expect(toggleAccepted([0, 1], 1)).toEqual([0]);
    expect(toggleAccepted([0], 0)).toEqual([0]);
    expect(toggleAccepted([2], 0)).toEqual([0, 2]);
  });

  it('gültig nur mit eigener Antwort und passenden Nummern', () => {
    expect(isValidAnswer(q1, { answer: 0, accepted: [0, 1] })).toBe(true);
    expect(isValidAnswer(q1, { answer: null, accepted: [0] })).toBe(false);
    expect(isValidAnswer(q1, { answer: 4, accepted: [0] })).toBe(false);
    expect(isValidAnswer(q1, { answer: 0, accepted: [] })).toBe(false);
    expect(isValidAnswer(q1, { answer: 0, accepted: [0, 0] })).toBe(false);
    expect(isValidAnswer(q1, { answer: 0, accepted: [5] })).toBe(false);
  });

  it('Hinweis, wenn die eigene Antwort nicht akzeptiert ist', () => {
    expect(acceptsOwn({ answer: 1, accepted: [0, 2] })).toBe(false);
    expect(acceptsOwn({ answer: 1, accepted: [1] })).toBe(true);
  });

  it('Am Anfang nichts angekreuzt: kein Hinweis, aber Weiter erst mit mindestens einem Häkchen', () => {
    const q1 = QUESTIONS[0];
    expect(acceptsOwn({ answer: 1, accepted: [] })).toBe(true);
    expect(isValidAnswer(q1, { answer: 1, accepted: [] })).toBe(false);
    expect(isValidAnswer(q1, { answer: 1, accepted: [toggleAccepted([], 2)[0]] })).toBe(true);
  });
});
