/**
 * Absturz-Meldungen über Sentry (Speicherort EU, Frankfurt).
 *
 * Datenschutz: Es geht nur mit, was zum Fehler gehört (Bildschirm, Gerät, App-Version).
 * Keine Personendaten (sendDefaultPii aus), keine Bildschirm-Aufnahmen (kein Replay),
 * keine Konsolen-Texte, Adressen ohne Abfrage-Teil, Telefonnummern/E-Mails/Tokens
 * in Texten werden ersetzt. Die Regeln stehen als reine Funktionen hier und sind getestet.
 */
import * as Sentry from '@sentry/react-native';

/** Öffentliche Ziel-Adresse (kein Geheimnis; steht in jeder App). */
export const SENTRY_DSN =
  process.env.EXPO_PUBLIC_SENTRY_DSN ??
  'https://74b29d69dca5145d909466d3a9aa5dbd@o4512591775203328.ingest.de.sentry.io/4512591795847248';

/** Anteil der Leistungs-Messungen: lokal alles, im Betrieb 10 %. */
export function tracesRate(dev: boolean): number {
  return dev ? 1.0 : 0.1;
}

const PHONE = /\+?\d[\d\s().-]{7,}\d/g;
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const JWT = /eyJ[\w-]+\.[\w-]+\.[\w-]+/g;
const BEARER = /\b(Bearer|apikey)\s+[\w.-]+/gi;

/** Ersetzt Telefonnummern, E-Mails und Schlüssel in einem Text. */
export function scrubText(text: string): string {
  return text
    .replace(JWT, '[token]')
    .replace(BEARER, '$1 [token]')
    .replace(EMAIL, '[email]')
    .replace(PHONE, '[nummer]');
}

/** Adresse ohne Abfrage-Teil (?…) und ohne Anker (#…). */
export function stripQuery(url: string): string {
  const cut = url.search(/[?#]/);
  return cut === -1 ? url : url.slice(0, cut);
}

type Crumb = { category?: string; message?: string; data?: Record<string, unknown> };

/** Konsolen-Einträge fallen weg; Netz-Einträge ohne Abfrage-Teil; Texte bereinigt. */
export function cleanBreadcrumb<T extends Crumb>(crumb: T): T | null {
  if (crumb.category === 'console') return null;
  const data = crumb.data ? { ...crumb.data } : undefined;
  if (data && typeof data.url === 'string') data.url = stripQuery(data.url);
  if (data && typeof data.to === 'string') data.to = stripQuery(data.to);
  if (data && typeof data.from === 'string') data.from = stripQuery(data.from);
  return {
    ...crumb,
    ...(data ? { data } : {}),
    ...(crumb.message ? { message: scrubText(crumb.message) } : {}),
  };
}

type Ev = {
  message?: string;
  user?: unknown;
  request?: { url?: string; headers?: unknown; cookies?: unknown; data?: unknown; query_string?: unknown };
  exception?: { values?: { value?: string }[] };
  breadcrumbs?: Crumb[];
};

/** Letzte Kontrolle vor dem Senden. */
export function cleanEvent<T extends Ev>(event: T): T {
  const e = { ...event };
  delete e.user;
  if (e.message) e.message = scrubText(e.message);
  if (e.request) {
    e.request = { url: e.request.url ? stripQuery(e.request.url) : undefined };
  }
  if (e.exception?.values) {
    e.exception = {
      ...e.exception,
      values: e.exception.values.map((v) => (v.value ? { ...v, value: scrubText(v.value) } : v)),
    };
  }
  if (e.breadcrumbs) {
    e.breadcrumbs = e.breadcrumbs.map((b) => cleanBreadcrumb(b)).filter((b): b is Crumb => b !== null);
  }
  return e;
}

/** Bildschirm-Namen (z. B. «chat/[id]») für Meldungen; ohne Inhalte. */
export const navigationIntegration = Sentry.reactNavigationIntegration();

export function initSentry(): void {
  Sentry.init({
    dsn: SENTRY_DSN,
    environment: __DEV__ ? 'development' : 'production',
    sendDefaultPii: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    enableLogs: false,
    tracesSampleRate: tracesRate(__DEV__),
    integrations: [navigationIntegration],
    beforeBreadcrumb: (crumb) => cleanBreadcrumb(crumb),
    beforeSend: (event) => cleanEvent(event),
    beforeSendTransaction: (event) => cleanEvent(event),
  });
}

export { Sentry };
