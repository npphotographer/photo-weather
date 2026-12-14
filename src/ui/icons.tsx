import { useId } from 'react';
import Svg, { Circle, G, Mask, Path, Rect } from 'react-native-svg';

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

/** Bright overcast: a sun (same 8-ray style) partly hidden behind a cloud, with a clean gap between them. */
const SMALL_CLOUD = 'M7.5 21a3.75 3.75 0 0 1-.5-7.5A5.5 5.5 0 0 1 17.5 12.5a4.25 4.25 0 0 1 0 8.5z';
export function BrightCloudIcon({ size = 24, color, label }: P) {
  const id = `bc${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg {...base(size, label)} strokeWidth={2} strokeLinecap="round">
      <Mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <Rect x="0" y="0" width="24" height="24" fill="#fff" />
        <Path d={SMALL_CLOUD} fill="#000" stroke="#000" strokeWidth={5} />
      </Mask>
      <G mask={`url(#${id})`} stroke={C.sun}>
        <Circle cx="9" cy="9" r="3.5" />
        <Path d="M9 1.5v2M1.5 9h2M3.7 3.7l1.4 1.4M14.3 3.7l-1.4 1.4M3.7 14.3l1.4-1.4M16.5 9h-2" />
      </G>
      <Path d={SMALL_CLOUD} stroke={color} />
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

/** Stars: night photography. */
export function StarsIcon({ size = 24, color, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={1.8} strokeLinejoin="round">
      <Path d="M12 3l1.5 3.5L17 8l-3.5 1.5L12 13l-1.5-3.5L7 8l3.5-1.5zM18 14l.8 1.7 1.7.8-1.7.8L18 19l-.8-1.7-1.7-.8 1.7-.8zM6 15l.6 1.4 1.4.6-1.4.6L6 19l-.6-1.4L4 17l1.4-.6z" />
    </Svg>
  );
}

/** Drone: a quadcopter seen from above, four rotor rings round a slim body (Neil picked a new icon, 2026-12-11). */
export function DroneIcon({ size = 24, color, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Rect x="9.5" y="8.5" width="5" height="7" rx="1.8" />
      <Path d="M9.5 10 6.6 7.1M14.5 10l2.9-2.9M9.5 14l-2.9 2.9M14.5 14l2.9 2.9" />
      <Circle cx="4.8" cy="5.3" r="2.6" />
      <Circle cx="19.2" cy="5.3" r="2.6" />
      <Circle cx="4.8" cy="18.7" r="2.6" />
      <Circle cx="19.2" cy="18.7" r="2.6" />
      <Circle cx="12" cy="10.6" r="0.5" fill={color} />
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

export function BackIcon({ size = 16, color, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={2.2}>
      <Path d="M15 6l-6 6 6 6" />
    </Svg>
  );
}

export function ChevronIcon({ size = 16, color, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={2}>
      <Path d="M9 6l6 6-6 6" />
    </Svg>
  );
}

export function PlusIcon({ size = 20, color, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={2.2}>
      <Path d="M12 5v14M5 12h14" />
    </Svg>
  );
}

export function SearchIcon({ size = 18, color, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={2}>
      <Circle cx="11" cy="11" r="7" />
      <Path d="M20 20l-4-4" />
    </Svg>
  );
}

export function MapIcon({ size = 18, color, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={2}>
      <Path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" />
      <Path d="M9 4v14M15 6v14" />
    </Svg>
  );
}

export function GripIcon({ size = 18, color, label }: P) {
  return (
    <Svg {...base(size, label)} fill={color}>
      <Circle cx="9" cy="6" r="1.6" />
      <Circle cx="15" cy="6" r="1.6" />
      <Circle cx="9" cy="12" r="1.6" />
      <Circle cx="15" cy="12" r="1.6" />
      <Circle cx="9" cy="18" r="1.6" />
      <Circle cx="15" cy="18" r="1.6" />
    </Svg>
  );
}

export function CalendarIcon({ size = 24, color, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={1.8}>
      <Rect x="3" y="5" width="18" height="16" rx="2" />
      <Path d="M3 10h18M8 3v4M16 3v4" />
    </Svg>
  );
}

export function BellIcon({ size = 24, color, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={1.8}>
      <Path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" />
      <Path d="M10 21h4" />
    </Svg>
  );
}

export function ClockIcon({ size = 14, color, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={2}>
      <Circle cx="12" cy="12" r="9" />
      <Path d="M12 7v5l3 2" />
    </Svg>
  );
}

export function CheckIcon({ size = 16, color, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={3}>
      <Path d="M5 12.5l4.5 4.5L19 7.5" />
    </Svg>
  );
}

/** Favourite: an outline heart, filled red when on (My places, Neil 2026-12-09). */
export function HeartIcon({ size = 22, color, label, filled }: P & { filled?: boolean }) {
  return (
    <Svg {...base(size, label)} stroke={filled ? '#e0353b' : color} strokeWidth={2} strokeLinejoin="round">
      <Path
        d="M12 20.5s-7.5-4.6-9.2-9.6C1.6 7.4 3.8 4 7.2 4c2 0 3.6 1.1 4.8 2.8C13.2 5.1 14.8 4 16.8 4c3.4 0 5.6 3.4 4.4 6.9-1.7 5-9.2 9.6-9.2 9.6z"
        fill={filled ? '#e0353b' : 'none'}
      />
    </Svg>
  );
}

/** Menu: Home (the Forecast for the current place). */
export function HomeIcon({ size = 24, color, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M3.5 11 12 4l8.5 7" />
      <Path d="M6 9.5V20h12V9.5" />
      <Path d="M10 20v-5.5h4V20" />
    </Svg>
  );
}

/** Menu: Start over (back to the welcome page). */
export function RestartIcon({ size = 24, color, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" />
      <Path d="M4 4v4.5h4.5" />
    </Svg>
  );
}

/** Menu: My locations (two pins). */
export function PlacesIcon({ size = 24, color, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M9 21s-5.5-5.2-5.5-9.5a5.5 5.5 0 0 1 11 0C14.5 15.8 9 21 9 21z" />
      <Circle cx={9} cy={11.5} r={2} />
      <Path d="M15.5 4.6A5.5 5.5 0 0 1 20.5 10c0 2.6-2 5.6-3.6 7.5" />
    </Svg>
  );
}

/** Menu: Settings (a gear: a ring with eight square teeth). */
export function GearIcon({ size = 24, color, label }: P) {
  const teeth = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4;
    const p = (r: number) => `${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`;
    return `M${p(6.6)}L${p(9.6)}`;
  }).join('');
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={1.6} strokeLinejoin="round">
      <Path d={teeth} strokeWidth={3.4} />
      <Circle cx={12} cy={12} r={6.4} />
      <Circle cx={12} cy={12} r={2.6} />
    </Svg>
  );
}

/** Menu: close (a cross). */
export function CloseIcon({ size = 24, color, label }: P) {
  return (
    <Svg {...base(size, label)} stroke={color} strokeWidth={2} strokeLinecap="round">
      <Path d="M6 6l12 12M18 6 6 18" />
    </Svg>
  );
}

/**
 * The moon as it looks tonight: the lit part shaded in, the rest a faint dark disc (Neil,
 * 2026-12-14). Lit on the right while waxing, as seen from the northern hemisphere.
 */
export function MoonPhaseIcon({ size = 56, lit, waxing, label }: { size?: number; lit: number; waxing: boolean; label?: string }) {
  const r = 10;
  const cx = 12;
  const top = `${cx} ${12 - r}`;
  const bottom = `${cx} ${12 + r}`;
  const rx = Math.abs(1 - 2 * Math.min(1, Math.max(0, lit))) * r;
  const gibbous = lit > 0.5;
  // Lit limb: top to bottom round the lit side; terminator: back up, bulging towards the lit side
  // for a crescent and away from it for a gibbous moon.
  const limb = waxing ? 1 : 0;
  const term = waxing ? (gibbous ? 1 : 0) : gibbous ? 0 : 1;
  const d = `M${top} A${r} ${r} 0 0 ${limb} ${bottom} A${rx} ${r} 0 0 ${term} ${top}Z`;
  return (
    <Svg {...base(size, label)}>
      <Circle cx={cx} cy="12" r={r} fill="rgba(255,255,255,0.10)" stroke="rgba(255,255,255,0.35)" strokeWidth={0.6} />
      {lit > 0.01 && <Path d={d} fill="#f4efe2" />}
    </Svg>
  );
}
