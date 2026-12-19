import type { ColorValue } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

type IconProps = { color: ColorValue; size?: number };

function Base({ color, size = 18, children }: IconProps & { children: React.ReactNode }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </Svg>
  );
}

export const HeartIcon = (p: IconProps) => (
  <Base {...p}>
    <Path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
  </Base>
);

export const LockIcon = (p: IconProps) => (
  <Base {...p}>
    <Rect x="5" y="11" width="14" height="10" rx="2" />
    <Path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </Base>
);

export const FamilyIcon = (p: IconProps) => (
  <Base {...p}>
    <Circle cx="9" cy="8" r="3" />
    <Circle cx="17" cy="9" r="2.5" />
    <Path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 20c0-2 1-4 3-4.5 2 .5 3 2.5 3 4.5" />
  </Base>
);

export const ShieldIcon = (p: IconProps) => (
  <Base {...p}>
    <Path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z" />
    <Path d="M9 12l2 2 4-4" />
  </Base>
);

export const CompassIcon = (p: IconProps) => (
  <Base {...p}>
    <Circle cx="12" cy="12" r="9" />
    <Path d="M15.5 8.5l-2 5-5 2 2-5z" />
  </Base>
);

export const ChatIcon = (p: IconProps) => (
  <Base {...p}>
    <Path d="M4 5h16v11H9l-5 4z" />
  </Base>
);

export const PersonIcon = (p: IconProps) => (
  <Base {...p}>
    <Circle cx="12" cy="8" r="4" />
    <Path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" />
  </Base>
);

/** Geist (Ghost-Modus). Mit eyes: gefüllter weisser Geist mit farbigen Augen (aktiv). */
export const GhostIcon = ({ color, size = 18, eyes }: IconProps & { eyes?: string }) =>
  eyes ? (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M5 19.5V11C5 7.13 8.13 4 12 4C15.87 4 19 7.13 19 11V19.5L16.5 17.75L14.25 19.5L12 17.75L9.75 19.5L7.5 17.75L5 19.5Z" fill={color} />
      <Circle cx="9.75" cy="10.75" r="1.3" fill={eyes} />
      <Circle cx="14.25" cy="10.75" r="1.3" fill={eyes} />
    </Svg>
  ) : (
    <Base color={color} size={size}>
      <Path d="M5 19.5V11C5 7.13 8.13 4 12 4C15.87 4 19 7.13 19 11V19.5L16.5 17.75L14.25 19.5L12 17.75L9.75 19.5L7.5 17.75L5 19.5Z" />
      <Circle cx="9.75" cy="10.75" r="0.85" fill={color as string} stroke="none" />
      <Circle cx="14.25" cy="10.75" r="0.85" fill={color as string} stroke="none" />
    </Base>
  );

/** Schieberegler (Suchkriterien) */
export const TuneIcon = (p: IconProps) => (
  <Base {...p}>
    <Path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
    <Circle cx="15" cy="7" r="2" />
    <Circle cx="9" cy="17" r="2" />
  </Base>
);

/** Auszeichnung (Gold) */
export const AwardIcon = (p: IconProps) => (
  <Base {...p}>
    <Circle cx="12" cy="9" r="5" />
    <Path d="M9 13.5L8 21l4-2 4 2-1-7.5" />
  </Base>
);

/** Pfeil nach rechts (in RTL gespiegelt durch den Aufrufer) */
export const ChevronIcon = (p: IconProps) => (
  <Base {...p}>
    <Path d="M9 6l6 6-6 6" />
  </Base>
);

/** Auge (Profil ansehen) */
export const EyeIcon = (p: IconProps) => (
  <Base {...p}>
    <Path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <Circle cx="12" cy="12" r="3" />
  </Base>
);

export const SearchIcon = (p: IconProps) => (
  <Base {...p}>
    <Circle cx="11" cy="11" r="6.5" />
    <Path d="M16 16l4.5 4.5" />
  </Base>
);

/** Gefülltes Herz (z. B. im Knopf «Interesse zeigen») */
/** Rückgängig: Pfeil zurück */
export const UndoIcon = (p: IconProps) => (
  <Base {...p}>
    <Path d="M9 14 4 9l5-5" />
    <Path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </Base>
);

export const HeartFilledIcon = ({ color, size = 18 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill={color} />
  </Svg>
);

/** Abzeichen «verifiziert»: gefüllte Rosette mit Häkchen */
export const VerifiedIcon = ({ color, size = 16 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d="M12 2l2.4 1.8 3-.2 1 2.8 2.5 1.7-.9 2.9.9 2.9-2.5 1.7-1 2.8-3-.2L12 22l-2.4-1.8-3 .2-1-2.8L3.1 15.9l.9-2.9-.9-2.9 2.5-1.7 1-2.8 3 .2z"
      fill={color}
    />
    <Path d="M8.5 12.2l2.3 2.3 4.7-4.9" stroke="#FFFFFF" strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

/** Abzeichen «Gold»: gefüllter Stern */
export const GoldIcon = ({ color, size = 16 }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.6L12 17.2l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" fill={color} />
  </Svg>
);

/** Telefonhörer */
export const PhoneIcon = (p: IconProps) => (
  <Base {...p}>
    <Path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8.1 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.8 2z" />
  </Base>
);

/** Videokamera */
export const VideoIcon = (p: IconProps) => (
  <Base {...p}>
    <Path d="m22 8-6 4 6 4V8z" />
    <Rect x="2" y="6" width="14" height="12" rx="2" />
  </Base>
);

/** Videokamera durchgestrichen */
export const VideoOffIcon = (p: IconProps) => (
  <Base {...p}>
    <Path d="M16 16v1a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.7 0H14a2 2 0 0 1 2 2v3.3l1 1L22 8v8" />
    <Path d="m2 2 20 20" />
  </Base>
);

/** Mikrofon */
export const MicIcon = (p: IconProps) => (
  <Base {...p}>
    <Rect x="9" y="2" width="6" height="12" rx="3" />
    <Path d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v4" />
  </Base>
);

/** Mikrofon durchgestrichen */
export const MicOffIcon = (p: IconProps) => (
  <Base {...p}>
    <Path d="m2 2 20 20" />
    <Path d="M18.9 13.4A7 7 0 0 0 19 11v-1M5 10v1a7 7 0 0 0 12 5M15 9.3V5a3 3 0 0 0-5.7-1.3M9 9v2a3 3 0 0 0 5.1 2.1M12 18v4" />
  </Base>
);

/** Kamera wechseln (vorne/hinten) */
export const FlipIcon = (p: IconProps) => (
  <Base {...p}>
    <Path d="M20 7h-3l-2-3H9L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z" />
    <Path d="M9 13a3 3 0 0 1 5-2.2M15 13a3 3 0 0 1-5 2.2M14 9.5v1.5h-1.5M10 16.5V15h1.5" />
  </Base>
);

/** Lautsprecher mit Schallwellen */
export const SpeakerIcon = (p: IconProps) => (
  <Base {...p}>
    <Path d="M11 5 6 9H2v6h4l5 4V5z" />
    <Path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
  </Base>
);

/** Person mit Plus (Freunde einladen) */
export const InviteIcon = (p: IconProps) => (
  <Base {...p}>
    <Circle cx="10" cy="8" r="4" />
    <Path d="M3 21c0-3.9 3.1-7 7-7 1.6 0 3 .5 4.2 1.4M19 14v6M16 17h6" />
  </Base>
);

/** Brief mit Herz (Interesse mit Nachricht) */
export const NoteIcon = (p: IconProps) => (
  <Base {...p}>
    <Rect x="3" y="5" width="18" height="14" rx="2" />
    <Path d="M3 7l9 6 9-6" />
  </Base>
);
