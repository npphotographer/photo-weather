import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { C } from './theme';

/** Line icons from the approved mock-ups. Every sun uses the 8-ray Sun tracker style. */
type P = { size?: number; color?: string; label?: string };

const base = (size: number, label?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  accessibilityLabel: label,
  accessible: !!label,
});

export function SunIcon({ size = 24, color = C.sun, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={2}>
      <Circle cx="12" cy="12" r="4.5" />
      <Path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" />
    </Svg>
  );
}

export function CloudIcon({ size = 24, color = 'currentColor', label, fill }: P & { fill?: string }) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={2}>
      <Path d="M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1 0 9z" fill={fill ?? 'none'} />
    </Svg>
  );
}

/** Bright overcast: cloud with a sun peeking from behind. */
export function BrightCloudIcon({ size = 24, color = 'currentColor', label }: P) {
  return (
    <Svg {...base(size, label)} strokeWidth={2}>
      <Path d="M8 6.5a3.5 3.5 0 0 1 6.3-1.6M8.5 2v1.3M3.3 4.3l1 1M2 8.5h1.3" stroke={C.sun} />
      <Path d="M7 20a4 4 0 0 1-.5-8A6 6 0 0 1 18 11a4.5 4.5 0 0 1 0 9z" stroke={color} />
    </Svg>
  );
}

export function RainIcon({ size = 24, color = C.rain, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={2}>
      <Path d="M7 15a4 4 0 0 1-.5-8A6 6 0 0 1 18 6a4.5 4.5 0 0 1 0 9zM8 19l-1 2M12 19l-1 2M16 19l-1 2" />
    </Svg>
  );
}

export function DropIcon({ size = 24, color = C.rain, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={2}>
      <Path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z" />
    </Svg>
  );
}

export function WindIcon({ size = 24, color, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={2}>
      <Path d="M3 8h10a3 3 0 1 0-3-3M3 16h14a3 3 0 1 1-3 3M3 12h17" />
    </Svg>
  );
}

export function EyeIcon({ size = 24, color, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={2}>
      <Path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
      <Circle cx="12" cy="12" r="3" />
    </Svg>
  );
}

export function ThermometerIcon({ size = 24, color, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={2}>
      <Path d="M10 14V4a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0z" />
    </Svg>
  );
}

export function CameraIcon({ size = 24, color, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={2}>
      <Path d="M4 8h3l2-3h6l2 3h3v11H4z" />
      <Circle cx="12" cy="13" r="3.5" />
    </Svg>
  );
}

export function DroneIcon({ size = 24, color, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={2}>
      <Path d="M2 6h7M15 6h7M5.5 6v3M18.5 6v3M5.5 9h13" />
      <Rect x="8" y="9" width="8" height="5" rx="1.5" />
      <Circle cx="12" cy="16.5" r="1.8" />
      <Path d="M8 14l-2 4M16 14l2 4" />
    </Svg>
  );
}

export function SunriseIcon({ size = 28, color = C.sun, label = 'Sunrise' }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={2}>
      <Path d="M17 18a5 5 0 0 0-10 0M12 3v6M8 6l4-3 4 3M3 22h18" />
    </Svg>
  );
}

export function SunsetIcon({ size = 28, color = C.sun, label = 'Sunset' }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={2}>
      <Path d="M17 18a5 5 0 0 0-10 0M12 9V3M8 6l4 3 4-3M3 22h18" />
    </Svg>
  );
}

/** Twilight: half sun on the horizon, in blue-hour colour. */
export function TwilightIcon({ size = 24, color = C.blue, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={2}>
      <Path d="M17 17a5 5 0 0 0-10 0M3 17h18M12 7v3M5.6 10.6l1.4 1.4M18.4 10.6 17 12M3 21h18" />
    </Svg>
  );
}

export function MoonIcon({ size = 20, color, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={2}>
      <Path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </Svg>
  );
}

export function PinIcon({ size = 14, color, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={2}>
      <Path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z" />
      <Circle cx="12" cy="9" r="2.5" />
    </Svg>
  );
}
