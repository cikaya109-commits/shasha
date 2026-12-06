/**
 * Design-Tokens aus SPEC.md (Abschnitt «Überblick → Design» und
 * «Frauen- und Männer-Version»). EIN Theme mit zwei Varianten,
 * gewählt nach Geschlecht – keine doppelten Bildschirme.
 */

export type Gender = 'female' | 'male';

/** Farben, die für beide Varianten gleich sind. */
export const brand = {
  yellow: '#F6C445', // Hauptbuttons, Slogan (Männer)
  gold: '#C9A24A', // Gold-Abo
  red: '#E5484D', // Interesse-Herz
  white: '#FFFFFF',
  navy: '#1B2A41',
  pinkLight: '#F2B8C6',
  roseAccent: '#B5657E', // Logo-Feld, Chips, Auswahl (Frauen)
  roseAccentText: '#9A4F67', // Altrosa für Text auf Weiss (besserer Kontrast)
  roseDeep: '#8E4A61',
  ghostPink: '#E596AE',
  heartBlue: '#93C5FD', // blaues Herz im Logo
} as const;

export type Theme = {
  gender: Gender;
  /** Hintergrund: eine Farbe oder ein Verlauf von oben nach unten. */
  background: readonly string[];
  text: string;
  textMuted: string;
  /** Akzent für Wortmarke, Icons, Chips. */
  accent: string;
  /** Feld hinter dem Logo. */
  logoTile: string;
  logoInk: string;
  slogan: string;
  sloganHighlight: string;
  primaryButton: { background: string; text: string };
  chip: {
    onBackground: string;
    onText: string;
    offBorder: string;
    offText: string;
  };
  segment: {
    trackBackground: string;
    trackBorder: string;
    activeBackground: string;
    activeText: string;
    inactiveText: string;
  };
  statusBar: 'light' | 'dark';
  /** Innenseiten der App (Entdecken, Matches, Profil) laut Stitch-Prototyp. */
  app: {
    background: readonly string[];
    surface: string;
    border: string;
    text: string;
    textMuted: string;
    accent: string;
    logoTile: string;
    tabActive: string;
    tabInactive: string;
  };
};

const appShared = {
  surface: brand.white,
  border: '#E2E1E6',
  text: '#1B1B1D',
  textMuted: '#44474D',
  tabInactive: '#44474D',
} as const;

const male: Theme = {
  gender: 'male',
  background: [brand.navy],
  text: brand.white,
  textMuted: 'rgba(255,255,255,0.8)',
  accent: brand.yellow,
  logoTile: 'rgba(255,255,255,0.1)',
  logoInk: brand.white,
  slogan: brand.yellow,
  sloganHighlight: brand.yellow,
  primaryButton: { background: brand.yellow, text: brand.navy },
  chip: {
    onBackground: brand.yellow,
    onText: brand.navy,
    offBorder: 'rgba(255,255,255,0.25)',
    offText: brand.white,
  },
  segment: {
    trackBackground: 'rgba(255,255,255,0.1)',
    trackBorder: 'rgba(255,255,255,0.15)',
    activeBackground: brand.white,
    activeText: brand.navy,
    inactiveText: brand.white,
  },
  statusBar: 'light',
  app: {
    ...appShared,
    background: ['#ECF1FF', '#FBF9FB', '#FFD9E3'],
    accent: brand.navy,
    logoTile: brand.navy,
    tabActive: brand.navy,
  },
};

const female: Theme = {
  gender: 'female',
  background: [brand.pinkLight, '#FFD9E3', '#FBF9FB'],
  text: '#38081F',
  textMuted: 'rgba(56,8,31,0.75)',
  accent: brand.roseAccent,
  logoTile: brand.roseAccent,
  logoInk: brand.white,
  slogan: '#38081F',
  sloganHighlight: brand.roseAccentText,
  primaryButton: { background: brand.yellow, text: '#38081F' },
  chip: {
    onBackground: brand.roseAccent,
    onText: brand.white,
    offBorder: 'rgba(56,8,31,0.25)',
    offText: '#38081F',
  },
  segment: {
    trackBackground: 'rgba(255,255,255,0.5)',
    trackBorder: 'rgba(181,101,126,0.3)',
    activeBackground: brand.roseAccent,
    activeText: brand.white,
    inactiveText: '#38081F',
  },
  statusBar: 'dark',
  app: {
    ...appShared,
    background: ['#FDF0F3', '#FBF9FB', '#FFD9E3'],
    accent: brand.roseDeep,
    logoTile: brand.roseDeep,
    tabActive: brand.roseDeep,
  },
};

export const themes: Record<Gender, Theme> = { male, female };

export function themeFor(gender: Gender): Theme {
  return themes[gender];
}

/** Schriften aus SPEC.md: Afacad Flux (Überschriften), Instrument Sans (Text). */
export const fonts = {
  heading: 'AfacadFlux_600SemiBold',
  body: 'InstrumentSans_400Regular',
  bodyMedium: 'InstrumentSans_500Medium',
  bodySemiBold: 'InstrumentSans_600SemiBold',
} as const;
