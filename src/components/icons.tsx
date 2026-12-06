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
