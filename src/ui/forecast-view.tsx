import { Link, router, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { buildDays, type ForecastDay } from '@/lib/days';
import { brightnessSunLine, cloudLine, hourSummary, rainLine, temperatureLine, visibilityLine, windLine } from '@/lib/describe';
import { activeProvider } from '@/lib/providers';
import { moonAt, moonLine } from '@/lib/moon';
import { DRONE_DISCLAIMER, droneVerdict, word, type Band, type BestSpell, type HourScore, type MainFactor, type Mode } from '@/lib/score';
import type { DayLight } from '@/lib/sun';
import { dayLabel, formatTime } from '@/lib/time';
import {
  BrightCloudIcon,
  CameraIcon,
  CloudIcon,
  DropIcon,
  DroneIcon,
  EyeIcon,
  MoonIcon,
  PinIcon,
  RainIcon,
  SunIcon,
  SunriseIcon,
  SunsetIcon,
  StarsIcon,
  ThermometerIcon,
  TwilightIcon,
  WindIcon,
} from '@/ui/icons';
import { T } from '@/ui/text';
import { bandColours, C, droneColours, useTheme, useSunPlace, type Theme, PAGE_MAX_WIDTH, glass } from '@/ui/theme';
import { CloudMapView } from '@/ui/cloud-map-view';
import { setCurrentPlace } from '@/ui/current-place';
import { MapScrollLock, PageBg, useMapScrollLock } from '@/ui/page';
import { SunTrackerPanel } from '@/ui/sun-tracker-panel';
import { WEB_LAYOUT } from '@/ui/platform';
import { useUnits } from '@/ui/units';
import type { Forecast, SavedLocation } from '@/lib/types';
import { formatTemp } from '@/lib/units';
import { BackIcon, ChevronIcon, SearchIcon } from '@/ui/icons';
import { NavMenuButton } from '@/ui/nav-menu';
import { SavePlaceButton } from '@/ui/save-place';
import { SearchNewLocation } from '@/ui/search-overlay';

const HOUR = 3600_000;
const WEB = WEB_LAYOUT;

export interface ForecastViewProps {
  place: SavedLocation | null;
  forecast: Forecast | null;
  loading: boolean;
  note: string | null;
  refresh: () => void;
  /**
   * 'here' = the Forecast tab (current location); 'saved' = a place opened from My places;
   * 'spot' = a place found with the welcome page's search.
   */
  kind: 'here' | 'saved' | 'spot';
}

/** The full day screen: used by the Forecast tab and by every place in My places. */
export function ForecastView({ place, forecast, loading, note, refresh, kind }: ForecastViewProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [dayIndex, setDayIndex] = useState(0);
  const [open, setOpen] = useState<number | null>(null);

  const [tool, setTool] = useState<'sun' | 'cloud' | null>(null);
  const lock = useMapScrollLock();

  const days = useMemo(() => (forecast ? buildDays(forecast) : []), [forecast]);
  const day = days[Math.min(dayIndex, days.length - 1)];
  const tz = forecast?.timezone ?? 'Europe/London';
  const sunPlace = useSunPlace();
  useEffect(() => {
    if (forecast) sunPlace(forecast.latitude, forecast.longitude);
  }, [forecast?.latitude, forecast?.longitude, sunPlace]);

  // The browser header shows the place being looked at (Neil, 2026-12-09).
  useEffect(() => {
    if (!place) return;
    const href: Href =
      kind === 'here'
        ? '/'
        : kind === 'saved'
          ? `/place/${place.id}`
          : { pathname: '/spot', params: { name: place.name, lat: place.latitude, lon: place.longitude } };
    setCurrentPlace({
      name: place.name,
      href,
      latitude: place.latitude,
      longitude: place.longitude,
      id: kind === 'saved' ? place.id : undefined,
    });
  }, [place, kind]);

  // Opening the Sun tracker or Cloud map scrolls the page so all of it is in view; closing it
  // scrolls back to where the page was (Neil, 2026-12-10).
  const scroller = useRef<ScrollViewInstance>(null);
  const scrollY = useRef(0);
  const viewH = useRef(0);
  const before = useRef<number | null>(null);
  const reveal = useRef(false);
  const toolsBox = useRef({ y: 0, h: 0 });

  const pick = (which: 'sun' | 'cloud') => {
    if (tool === which) return closeTool();
    if (before.current === null) before.current = scrollY.current;
    reveal.current = true;
    setTool(which);
  };
  const closeTool = () => {
    setTool(null);
    const back = before.current;
    before.current = null;
    reveal.current = false;
    if (back !== null) requestAnimationFrame(() => scroller.current?.scrollTo({ y: back, animated: true }));
  };
  const toolButtons = (
    <>
      <ToolButton label="Sun tracker" icon={<SunIcon size={44} />} open={tool === 'sun'} onPress={() => pick('sun')} />
      <ToolButton label="Cloud map" icon={<CloudIcon size={44} color={t.text} />} open={tool === 'cloud'} onPress={() => pick('cloud')} />
    </>
  );
  // The same for the hours (Neil, 2026-12-10): opening one scrolls it fully into view, closing it
  // scrolls back, and only one is open at a time.
  const hoursY = useRef(0);
  const hourBefore = useRef<number | null>(null);
  const hourReveal = useRef<number | null>(null);
  const toggleHour = (time: number) => {
    if (open === time) {
      setOpen(null);
      const back = hourBefore.current;
      hourBefore.current = null;
      hourReveal.current = null;
      if (back !== null) requestAnimationFrame(() => scroller.current?.scrollTo({ y: back, animated: true }));
      return;
    }
    if (hourBefore.current === null) hourBefore.current = scrollY.current;
    hourReveal.current = time;
    setOpen(time);
  };
  const onHourLayout = (time: number, y: number, h: number) => {
    if (hourReveal.current !== time || h < 80) return;
    hourReveal.current = null;
    const top = hoursY.current + y;
    const bottom = top + h - viewH.current + 16;
    // If the row is already in view, leave the page where it is.
    if (top >= scrollY.current && top + h <= scrollY.current + viewH.current) return;
    scroller.current?.scrollTo({ y: Math.max(0, Math.min(top - 8, Math.max(bottom, scrollY.current))), animated: true });
  };
  const onToolsLayout = (y: number, h: number) => {
    toolsBox.current = { y, h };
    if (!reveal.current || !tool || h < 200) return;
    reveal.current = false;
    // Bring the bottom (the Close button) into view; never past the top of the two buttons.
    const bottom = y + h - viewH.current + 12;
    const to = Math.max(scrollY.current, Math.min(y - 8, bottom));
    scroller.current?.scrollTo({ y: Math.max(0, to), animated: true });
  };

  return (
    <PageBg>
      <MapScrollLock value={lock.setLocked}>
        <ScrollView
          ref={scroller}
          scrollEnabled={lock.scrollEnabled}
          onLayout={(e) => (viewH.current = e.nativeEvent.layout.height)}
          onScroll={(e) => (scrollY.current = e.nativeEvent.contentOffset.y)}
          scrollEventThrottle={32}
          style={{ flex: 1 }}
          contentContainerStyle={[styles.page, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }]}
          refreshControl={<RefreshControl refreshing={loading && !!forecast} onRefresh={refresh} tintColor={t.muted} />}
        >
          <Header name={place?.name ?? (kind === 'here' ? 'Finding you…' : 'Loading…')} kind={kind} place={place} />

          {note && (
            <View style={[styles.card, styles.note, glass(t)]}>
              <T style={{ fontSize: 13, lineHeight: 18 }}>{note}</T>
            </View>
          )}

          {!forecast && loading && <ActivityIndicator color={t.accent} style={{ marginTop: 40 }} />}

          {day && (
            <>
              <DayStrip
                days={days}
                selected={days.indexOf(day)}
                tz={tz}
                onPick={(i) => {
                  setDayIndex(i);
                  setOpen(null);
                  reveal.current = false;
                  hourBefore.current = null;
                  hourReveal.current = null;
                }}
              />
              {/* Web: Sun tracker + Cloud map stacked to the right of the day card (Neil, 2026-12-10). */}
              <View
                style={[styles.section, WEB && { flexDirection: 'row', gap: 8, alignItems: 'stretch' }]}
              >
                <View style={WEB ? { flex: 1 } : undefined}>
                  <DayCard day={day} tz={tz} today={days.indexOf(day) === 0} />
                </View>
                {WEB && (
                  <View style={{ width: 220, gap: 8 }}>
                    {toolButtons}
                  </View>
                )}
              </View>
              <View style={styles.section} onLayout={(e) => onToolsLayout(e.nativeEvent.layout.y, e.nativeEvent.layout.height)}>
                {!WEB && <View style={{ flexDirection: 'row', gap: 8 }}>{toolButtons}</View>}
                {/* Opens in place, pushing the hours down; tap the button again to close (Neil, 2026-12-09). */}
                {forecast && tool === 'sun' && (
                  <SunTrackerPanel key={`sun-${day.key}`} lat={forecast.latitude} lon={forecast.longitude} dayKey={day.key} tz={tz} />
                )}
                {forecast && tool === 'cloud' && (
                  <CloudMapView key={`cloud-${day.key}`} lat={forecast.latitude} lon={forecast.longitude} dayKey={day.key} tz={tz} />
                )}
                {tool && (
                  <Pressable
                    onPress={closeTool}
                    accessibilityRole="button"
                    accessibilityLabel={`Close the ${tool === 'sun' ? 'Sun tracker' : 'Cloud map'}`}
                    style={styles.close}
                  >
                    <View style={{ transform: [{ rotate: '-90deg' }] }}>
                      <ChevronIcon size={16} color={t.onBg} />
                    </View>
                    <T w="semibold" style={{ fontSize: 13, color: t.onBg }}>
                      Close {tool === 'sun' ? 'Sun tracker' : 'Cloud map'}
                    </T>
                  </Pressable>
                )}
              </View>
              <View style={[styles.section, { gap: 6 }]} onLayout={(e) => (hoursY.current = e.nativeEvent.layout.y)}>
                {day.hours.length === 0 && (
                  <View style={[styles.card, glass(t, { padding: 14 })]}>
                    <T muted style={{ fontSize: 14 }}>
                      No more hours today. Pick another day above.
                    </T>
                  </View>
                )}
                {day.hours.map((h) => (
                  <HourRow
                    key={h.time}
                    h={h}
                    day={day}
                    tz={tz}
                    open={open === h.time}
                    onToggle={() => toggleHour(h.time)}
                    onLayout={(y, ht) => onHourLayout(h.time, y, ht)}
                  />
                ))}
              </View>
            </>
          )}

          <Link href="/credits" style={{ color: t.muted, fontSize: 12, textAlign: 'center', paddingVertical: 16 }}>
            {activeProvider().attribution.text} (CC BY 4.0) · Data credits
          </Link>
        </ScrollView>
      </MapScrollLock>
    </PageBg>
  );
}

/**
 * Place name with "Your location", "Search again" or "My places" above it. The day/night button
 * now lives only in Settings (and the browser header), to free up space (Neil, 2026-12-09). In the
 * browser the place name is in the fixed header, so only the link line shows here.
 */
function Header({ name, kind, place }: { name: string; kind: ForecastViewProps['kind']; place: SavedLocation | null }) {
  const t = useTheme();
  return (
    <View style={[styles.header, WEB && { paddingBottom: 12 }]}>
      <View style={{ flex: 1, gap: 2, marginRight: 12 }}>
        {kind === 'saved' ? (
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/places'))}
            accessibilityRole="button"
            accessibilityLabel="Back to My locations"
            hitSlop={12}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', minHeight: 24 }}
          >
            <BackIcon size={16} color={t.onBg} />
            <T style={{ fontSize: 14, color: t.onBg }}>My locations</T>
          </Pressable>
        ) : (
          // Opens a search overlay instead of going back to the welcome page (Neil, 2026-12-10).
          <SearchNewLocation />
        )}
        {!WEB && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <T w="bold" style={{ fontSize: 24, lineHeight: 30, color: t.onBg, flexShrink: 1 }} numberOfLines={2}>
              {name}
            </T>
            {place && (
              <SavePlaceButton
                place={{ name: place.name, latitude: place.latitude, longitude: place.longitude, id: kind === 'saved' ? place.id : undefined }}
              />
            )}
          </View>
        )}
      </View>
      <NavMenuButton />
    </View>
  );
}

/** A traffic light with a sun (day photography) or moon (night photography) in it: no numbers (Neil, 2026-12-10). */
export function LightBadge({ band, mode, size }: { band: Band | null; mode: Mode; size: number }) {
  const c = band === null ? { bg: '#8a9099', fg: '#fff' } : bandColours(band);
  const what = mode === 'day' ? 'Day photography' : 'Night photography';
  const icon = Math.round(size * 0.62);
  return (
    <View
      accessibilityLabel={band === null ? `${what}: no forecast` : `${what}: ${word(band)}`}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}
    >
      {mode === 'day' ? <SunIcon size={icon} color={c.fg} /> : <MoonIcon size={icon} color={c.fg} />}
    </View>
  );
}

/** One thin segment per hour, midnight to midnight; hours already gone are faded. */
function HourBar({ bar, height, gap = 0 }: { bar: (Band | null)[]; height: number; gap?: number }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap, height, borderRadius: gap ? 0 : height / 2, overflow: 'hidden', alignSelf: 'stretch' }}>
      {bar.map((b, i) => (
        <View key={i} style={{ flex: 1, borderRadius: gap ? 3 : 0, backgroundColor: b ? bandColours(b).bg : t.pastBar }} />
      ))}
    </View>
  );
}

/**
 * The 15-day strip. Only whole days show: the space a cut-off day would take holds an arrow
 * instead (Neil, 2026-12-09), which scrolls on a page of days, and turns round at the end.
 */
function DayStrip({ days, selected, tz, onPick }: { days: ForecastDay[]; selected: number; tz: string; onPick: (i: number) => void }) {
  const t = useTheme();
  const scroller = useRef<ScrollViewInstance>(null);
  const [width, setWidth] = useState(0);
  const [x, setX] = useState(0);

  // Fit a whole number of days beside the arrow, stretching them slightly to fill the row.
  const avail = Math.max(0, width - STRIP_PAD * 2 - ARROW_W - GAP);
  const fit = Math.max(1, Math.floor((avail + GAP) / (DAY_MIN + GAP)));
  const all = fit >= days.length;
  const shown = all ? days.length : fit;
  const cellW = all ? DAY_MIN : (avail - (shown - 1) * GAP) / shown;
  const step = cellW + GAP;
  const maxX = Math.max(0, days.length * step - GAP - avail);
  const atEnd = x >= maxX - 2;

  const page = () => {
    const to = atEnd ? 0 : Math.min(maxX, Math.round((x + shown * step) / step) * step);
    scroller.current?.scrollTo({ x: to, animated: true });
  };

  return (
    <View style={styles.stripRow} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <ScrollView
        ref={scroller}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={all || !width ? undefined : { width: avail, flexGrow: 0 }}
        contentContainerStyle={{ gap: GAP }}
        snapToInterval={step}
        decelerationRate="fast"
        scrollEventThrottle={32}
        onScroll={(e) => setX(e.nativeEvent.contentOffset.x)}
      >
        {days.map((d, i) => {
          const l = dayLabel(d.start + 12 * HOUR, tz);
          return (
            <Pressable
              key={d.key}
              onPress={() => onPick(i)}
              accessibilityRole="button"
              accessibilityState={{ selected: i === selected }}
              accessibilityLabel={`${l.dow} ${l.num}: day photography ${d.dayBand ? word(d.dayBand) : 'none'}, night photography ${d.nightBand ? word(d.nightBand) : 'none'}`}
              style={[styles.dayCell, glass(t, { width: cellW }), i === selected && { borderWidth: 1, borderColor: t.text }]}
            >
              <T muted style={{ fontSize: 11 }}>
                {i === 0 ? 'Today' : `${l.dow} ${l.num}`}
              </T>
              <View style={{ gap: 4 }}>
                <LightBadge band={d.dayBand} mode="day" size={26} />
                <LightBadge band={d.nightBand} mode="night" size={26} />
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
      {!all && width > 0 && (
        <Pressable
          onPress={page}
          accessibilityRole="button"
          accessibilityLabel={atEnd ? 'Back to the first days' : 'Show later days'}
          style={[styles.stripArrow, glass(t)]}
        >
          <View style={atEnd ? { transform: [{ scaleX: -1 }] } : undefined}>
            <ChevronIcon size={22} color={t.text} />
          </View>
        </Pressable>
      )}
    </View>
  );
}

const STRIP_PAD = 20;
const GAP = 8;
const DAY_MIN = 54;
const ARROW_W = 36;

/**
 * Today hour by hour (all 24 hours, Neil 2026-12-10), the best daylight and best night, then
 * sunrise and sunset with the golden and blue hour times underneath (Neil kept those, 2026-12-10).
 */
function DayCard({ day, tz, today }: { day: ForecastDay; tz: string; today: boolean }) {
  const t = useTheme();
  const light = day.light;
  const time = (d: Date | null) => (d ? formatTime(d.getTime(), tz) : '–');
  const range = (r: [Date | null, Date | null]) => `${time(r[0])}–${time(r[1])}`;
  const spell = (b: BestSpell | null, what: string) => {
    if (!b) return `No ${what} hours left`;
    const n = `${b.hours} ${b.band} hour${b.hours === 1 ? '' : 's'}`;
    return `${formatTime(b.start, tz)}–${formatTime(b.end, tz)}, ${b.band === 'green' ? n : `best is ${n}`}`;
  };
  const best = (b: BestSpell | null, what: string) => (b && b.band === 'red' ? `No better than red` : spell(b, what));
  return (
    <View style={[styles.card, glass(t, { padding: 14, gap: 10 })]}>
      <View style={{ gap: 6 }} accessibilityLabel="Hour by hour light, midnight to midnight">
        <T muted style={{ fontSize: 11 }}>
          {today ? 'Today' : dayLabelText(day, tz)}, hour by hour
        </T>
        <HourBar bar={day.bar} height={12} gap={2} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {['00', '06', '12', '18', '24'].map((x) => (
            <T key={x} muted style={{ fontSize: 10 }}>
              {x}
            </T>
          ))}
        </View>
      </View>
      <View style={styles.row}>
        <SunIcon size={18} />
        <T style={{ fontSize: 13, flex: 1 }}>
          <T w="semibold" style={{ fontSize: 13 }}>
            Best daylight{' '}
          </T>
          <T muted style={{ fontSize: 13 }}>
            {best(day.bestDay, 'daylight')}
          </T>
        </T>
      </View>
      <View style={styles.row}>
        <MoonIcon size={18} color={t.text} />
        <T style={{ fontSize: 13, flex: 1 }}>
          <T w="semibold" style={{ fontSize: 13 }}>
            Best night{' '}
          </T>
          <T muted style={{ fontSize: 13 }}>
            {best(day.bestNight, 'night')}
          </T>
        </T>
      </View>
      <View style={{ flexDirection: 'row', gap: 12, borderTopWidth: 1, borderTopColor: t.border, paddingTop: 10 }}>
        <View style={{ flex: 1, gap: 6 }}>
          <View style={styles.row}>
            <SunriseIcon />
            <T w="semibold" style={{ fontSize: 15 }}>
              {time(light.sunrise)}
            </T>
          </View>
          <KeyLine colour={C.blue} label="Blue" value={range(light.morningBlue)} />
          <KeyLine colour={C.golden} label="Golden" value={range(light.morningGolden)} />
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <View style={styles.row}>
            <SunsetIcon />
            <T w="semibold" style={{ fontSize: 15 }}>
              {time(light.sunset)}
            </T>
          </View>
          <KeyLine colour={C.golden} label="Golden" value={range(light.eveningGolden)} />
          <KeyLine colour={C.blue} label="Blue" value={range(light.eveningBlue)} />
        </View>
      </View>
    </View>
  );
}

function dayLabelText(day: ForecastDay, tz: string): string {
  const l = dayLabel(day.start + 12 * HOUR, tz);
  return `${l.dow} ${l.num}`;
}

function KeyLine({ colour, label, value }: { colour: string; label: string; value: string }) {
  return (
    <View style={[styles.row, { gap: 6 }]}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colour }} />
      <T w="semibold" style={{ fontSize: 11 }}>
        {label}
      </T>
      <T muted style={{ fontSize: 11 }}>
        {value}
      </T>
    </View>
  );
}

function ToolButton({ label, icon, open, onPress }: { label: string; icon: React.ReactNode; open: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ expanded: open }}
      style={[styles.card, styles.tool, glass(t, open ? { borderWidth: 1, borderColor: t.accent } : undefined)]}
    >
      {icon}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <T w="semibold" style={{ fontSize: 14 }}>
          {label}
        </T>
        <View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}>
          <ChevronIcon size={14} color={t.muted} />
        </View>
      </View>
    </Pressable>
  );
}

function MainIcon({ main, t }: { main: MainFactor; t: Theme }) {
  const size = 22;
  switch (main) {
    case 'sun':
      return <SunIcon size={size} label="Sunny" />;
    case 'bright':
      return <BrightCloudIcon size={size} color={t.muted} label="Bright cloud" />;
    case 'cloud':
      return <CloudIcon size={size} color={t.muted} label="Cloud lowers the score" />;
    case 'dull':
      return <CloudIcon size={size} color={t.muted} fill="rgba(255,255,255,0.25)" label="Dull light lowers the score" />;
    case 'rain':
      return <RainIcon size={size} label="Rain lowers the score" />;
    case 'mist':
      return <EyeIcon size={size} color={t.muted} label="Mist or fog" />;
    case 'wind':
      return <WindIcon size={size} color={t.muted} label="Wind" />;
    case 'twilight':
      return <TwilightIcon size={size} label="Twilight" />;
    case 'night':
      return <MoonIcon size={size} color={t.muted} label="Clear night" />;
  }
}

function HourRow({
  h,
  day,
  tz,
  open,
  onToggle,
  onLayout,
}: {
  h: HourScore;
  day: ForecastDay;
  tz: string;
  open: boolean;
  onToggle: () => void;
  onLayout: (y: number, height: number) => void;
}) {
  const t = useTheme();
  const { units } = useUnits();
  return (
    <View
      style={[styles.card, glass(t, { overflow: 'hidden' })]}
      onLayout={(e) => onLayout(e.nativeEvent.layout.y, e.nativeEvent.layout.height)}>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.hourHeader}>
        <T w="semibold" style={{ fontSize: 15, width: 48 }}>
          {formatTime(h.time, tz)}
        </T>
        <LightBadge band={h.band} mode={h.mode} size={36} />
        <T muted style={{ flex: 1, fontSize: 13, textAlign: 'right' }} numberOfLines={1}>
          {hourSummary(h)}
        </T>
        <MainIcon main={h.main} t={t} />
        <T w="semibold" style={{ fontSize: 14, width: 34, textAlign: 'right' }}>
          {formatTemp(h.point.temperature, units.temp)}
        </T>
      </Pressable>
      {open && <HourDetail h={h} day={day} tz={tz} />}
    </View>
  );
}

/** How a factor tile shows its traffic light. Mock-up switch (EXPO_PUBLIC_TILE_STYLE) while Neil picks one. */
const TILE_STYLE = (process.env.EXPO_PUBLIC_TILE_STYLE ?? 'dot') as 'dot' | 'solid' | 'tint' | 'edge';

/** Solid traffic-light tiles don't need the glow halo behind their text. */
const NO_HALO = { textShadowColor: 'transparent' };

/** Band colour at a given opacity, for washes and edges. */
function alpha(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

/**
 * One tile of an open hour: icon, name, a plain line, and the factor's traffic light where it counts.
 * `icon` takes an optional colour so a tile filled with its light can draw the icon in the light's
 * text colour.
 */
function Tile({
  icon,
  title,
  text,
  band,
  wide,
}: {
  icon: (color?: string) => React.ReactNode;
  title: string;
  text: string;
  band?: Band;
  wide?: boolean;
}) {
  const t = useTheme();
  const bc = band ? bandColours(band) : null;
  const flexBasis = wide ? '100%' : WEB ? '30%' : '45%';
  let box: object = { backgroundColor: t.tile, borderColor: t.border };
  let fg: string | undefined;
  if (bc && TILE_STYLE === 'solid') {
    box = { backgroundColor: bc.bg, borderColor: 'transparent' };
    fg = bc.fg;
  } else if (bc && TILE_STYLE === 'tint') {
    box = { backgroundColor: alpha(bc.bg, 0.42), borderColor: bc.bg, borderWidth: 1.5 };
  } else if (bc && TILE_STYLE === 'edge') {
    box = { backgroundColor: alpha(bc.bg, 0.14), borderColor: t.border, borderLeftWidth: 6, borderLeftColor: bc.bg };
  }
  return (
    <View
      accessibilityLabel={band ? `${title}: ${word(band)}` : undefined}
      style={[styles.tile, box, { flexBasis }]}>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        {icon(fg)}
        {bc && TILE_STYLE === 'dot' && (
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: bc.bg }} />
        )}
      </View>
      <T muted={!fg} style={{ fontSize: 10, letterSpacing: 0.6, textTransform: 'uppercase', ...(fg ? { color: fg, opacity: 0.85, ...NO_HALO } : null) }}>
        {title}
      </T>
      <T style={{ fontSize: 13, lineHeight: 17, ...(fg ? { color: fg, ...NO_HALO } : null) }}>{text}</T>
    </View>
  );
}

function Pill({ text, bg, fg }: { text: string; bg: string; fg: string }) {
  return (
    <View style={{ backgroundColor: bg, borderRadius: 5, paddingHorizontal: 12, paddingVertical: 3 }}>
      <T w="semibold" style={{ fontSize: 13, color: fg }} numberOfLines={1}>
        {text}
      </T>
    </View>
  );
}

function SummaryTile({ icon, title, pill }: { icon: React.ReactNode; title: string; pill: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: t.tile, borderColor: t.border, flexBasis: '45%' }]}>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        {icon}
        {pill}
      </View>
      <T w="semibold" style={{ fontSize: 14 }}>
        {title}
      </T>
    </View>
  );
}

/**
 * The open hour as tiles (Neil, 2026-12-10), then the photography summary for that time of day
 * (day OR night, never both) and Drone. Also used by My bookings.
 */
export function HourDetail({ h, day, tz, title }: { h: HourScore; day: ForecastDay; tz: string; title?: string }) {
  const t = useTheme();
  const { units } = useUnits();
  const p = h.point;
  const rest = day.from.filter((x) => x.time >= h.time);
  const drone = droneVerdict(p);
  const dc = droneColours(drone.level);
  const pc = bandColours(h.band);
  const night = h.mode === 'night';
  const f = h.factors;
  const moon = night ? moonAt(h.time, day.latitude, day.longitude) : null;
  return (
    <View style={[styles.detail, { borderTopColor: t.border }]}>
      {title && (
        <T muted w="semibold" style={{ fontSize: 11 }}>
          {title}
        </T>
      )}
      <View style={styles.tiles}>
        <Tile icon={(c) => <CloudIcon size={22} color={c ?? t.text} />} title="Cloud" text={cloudLine(p)} band={f.cloud} />
        {night ? (
          <Tile icon={(c) => <MoonIcon size={22} color={c ?? t.text} />} title="Moon" text={moonLine(moon!, tz)} />
        ) : (
          <Tile icon={(c) => <SunIcon size={22} color={c} />} title="Sun" text={brightnessSunLine(h)} band={f.sun} />
        )}
        <Tile icon={(c) => <DropIcon size={22} color={c} />} title="Rain" text={rainLine(rest, tz, day.end)} band={f.rain} />
        <Tile icon={(c) => <WindIcon size={22} color={c ?? t.text} />} title="Wind" text={windLine(p, units)} band={f.wind} />
        <Tile icon={(c) => <EyeIcon size={22} color={c ?? t.text} />} title={night ? 'Mist and fog' : 'Visibility'} text={visibilityLine(p)} band={f.mist} />
        <Tile icon={(c) => <ThermometerIcon size={22} color={c ?? t.text} />} title="Temperature" text={temperatureLine(p, units)} />
      </View>
      <View style={styles.tiles}>
        <SummaryTile
          icon={night ? <StarsIcon size={24} color={t.text} /> : <CameraIcon size={24} color={t.text} />}
          title={night ? 'Night photography' : 'Day photography'}
          pill={<Pill text={word(h.band)} bg={pc.bg} fg={pc.fg} />}
        />
        <SummaryTile icon={<DroneIcon size={24} color={t.text} />} title="Drone" pill={<Pill text={drone.reason ?? 'OK'} bg={dc.bg} fg={dc.fg} />} />
      </View>
      <T muted style={{ fontSize: 11, lineHeight: 15 }}>
        {DRONE_DISCLAIMER}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: 24, maxWidth: PAGE_MAX_WIDTH, width: '100%', alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 20, paddingBottom: 20 },
  close: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    alignSelf: 'center',
    paddingHorizontal: 12,
  },
  note: { marginHorizontal: 16, marginBottom: 8, padding: 12 },
  stripRow: { flexDirection: 'row', gap: GAP, paddingHorizontal: STRIP_PAD, paddingBottom: 12 },
  stripArrow: { width: ARROW_W, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  dayCell: { paddingVertical: 8, borderRadius: 8, borderWidth: 2, alignItems: 'center', gap: 4 },
  section: { paddingHorizontal: 16, paddingVertical: 4, gap: 8 },
  card: { borderRadius: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tool: { flex: 1, paddingVertical: 16, paddingHorizontal: 14, alignItems: 'center', gap: 8, minHeight: 52, borderWidth: 2 },
  hourHeader: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, paddingHorizontal: 14, minHeight: 56 },
  detail: { borderTopWidth: 1, paddingTop: 12, paddingBottom: 12, paddingHorizontal: 12, gap: 8 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexGrow: 1, borderRadius: 6, borderWidth: StyleSheet.hairlineWidth, padding: 12, gap: 6 },
});
