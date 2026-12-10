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
import { band, DRONE_DISCLAIMER, droneVerdict, word, type HourScore, type MainFactor } from '@/lib/score';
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
  ThermometerIcon,
  TwilightIcon,
  WindIcon,
} from '@/ui/icons';
import { T } from '@/ui/text';
import { bandColours, C, droneColours, useTheme, type Theme, PAGE_MAX_WIDTH } from '@/ui/theme';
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
            <View style={[styles.card, styles.note, { backgroundColor: t.card }]}>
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
              <View style={styles.section}>
                <LightTimes light={day.light} dayStart={day.start} dayEnd={day.end} tz={tz} />
              </View>
              <View style={styles.section} onLayout={(e) => onToolsLayout(e.nativeEvent.layout.y, e.nativeEvent.layout.height)}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <ToolButton label="Sun tracker" icon={<SunIcon size={44} />} open={tool === 'sun'} onPress={() => pick('sun')} />
                  <ToolButton
                    label="Cloud map"
                    icon={<CloudIcon size={44} color={t.text} />}
                    open={tool === 'cloud'}
                    onPress={() => pick('cloud')}
                  />
                </View>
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
                  <View style={[styles.card, { backgroundColor: t.card, padding: 14 }]}>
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

export function Badge({ score, size }: { score: number | null; size: number }) {
  const c = score === null ? { bg: '#8a9099', fg: '#fff' } : bandColours(band(score));
  return (
    <View
      accessibilityLabel={score === null ? 'No score' : `Score ${score} out of 10`}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}
    >
      <T w="bold" style={{ fontSize: 15, color: c.fg }}>
        {score ?? '–'}
      </T>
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
              accessibilityLabel={`${l.dow} ${l.num}, best score ${d.score ?? 'none'}`}
              style={[styles.dayCell, { width: cellW, backgroundColor: t.card, borderColor: i === selected ? t.text : 'transparent' }]}
            >
              <T muted style={{ fontSize: 11 }}>
                {i === 0 ? 'Today' : `${l.dow} ${l.num}`}
              </T>
              <Badge score={d.score} size={34} />
            </Pressable>
          );
        })}
      </ScrollView>
      {!all && width > 0 && (
        <Pressable
          onPress={page}
          accessibilityRole="button"
          accessibilityLabel={atEnd ? 'Back to the first days' : 'Show later days'}
          style={[styles.stripArrow, { backgroundColor: t.card }]}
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

/** Colour-coded bar of the whole day plus sunrise/sunset with golden and blue hour times. */
function LightTimes({ light, dayStart, dayEnd, tz }: { light: DayLight; dayStart: number; dayEnd: number; tz: string }) {
  const t = useTheme();
  const ms = (d: Date | null) => (d ? d.getTime() : null);
  const marks = [
    ms(light.morningBlue[0]),
    ms(light.morningBlue[1]),
    ms(light.morningGolden[1]),
    ms(light.eveningGolden[0]),
    ms(light.eveningBlue[0]),
    ms(light.eveningBlue[1]),
  ];
  const colours = [t.nightBar, C.blue, C.golden, t.dayBar, C.golden, C.blue, t.nightBar];
  const segments: { flex: number; colour: string }[] = [];
  if (marks.every((m) => m !== null)) {
    const edges = [dayStart, ...(marks as number[]), dayEnd];
    for (let i = 0; i < colours.length; i++) {
      const flex = Math.max(0, edges[i + 1] - edges[i]);
      if (flex > 0) segments.push({ flex, colour: colours[i] });
    }
  } else {
    segments.push({ flex: 1, colour: light.sunrise ? t.dayBar : t.nightBar });
  }
  const time = (d: Date | null) => (d ? formatTime(d.getTime(), tz) : '–');
  const range = (r: [Date | null, Date | null]) => `${time(r[0])}–${time(r[1])}`;
  return (
    <View style={[styles.card, { backgroundColor: t.card, padding: 14, gap: 12 }]}>
      <View style={styles.bar} accessibilityLabel="Light through the day">
        {segments.map((s, i) => (
          <View key={i} style={{ flex: s.flex, backgroundColor: s.colour }} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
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
      style={[styles.card, styles.tool, { backgroundColor: t.card, borderColor: open ? t.accent : 'transparent' }]}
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
      return <CloudIcon size={size} color={t.muted} fill={t.dark ? '#5b636e' : '#9aa3ad'} label="Dull light lowers the score" />;
    case 'rain':
      return <RainIcon size={size} label="Rain lowers the score" />;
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
      style={[styles.card, { backgroundColor: t.card, overflow: 'hidden' }]}
      onLayout={(e) => onLayout(e.nativeEvent.layout.y, e.nativeEvent.layout.height)}>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.hourHeader}>
        <T w="semibold" style={{ fontSize: 15, width: 48 }}>
          {formatTime(h.time, tz)}
        </T>
        <Badge score={h.score} size={36} />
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

function DetailLine({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <View style={[styles.row, { gap: 8 }]}>
      <View style={{ width: 26, alignItems: 'center' }}>{icon}</View>
      <T style={{ flex: 1, fontSize: 13, lineHeight: 17 }}>{text}</T>
    </View>
  );
}

function Pill({ text, bg, fg }: { text: string; bg: string; fg: string }) {
  return (
    <View style={{ backgroundColor: bg, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 2 }}>
      <T w="bold" style={{ fontSize: 13, color: fg }}>
        {text}
      </T>
    </View>
  );
}

/** The open hour: every weather line, then Photography and Drone overall. Also used by My bookings. */
export function HourDetail({ h, day, tz, title }: { h: HourScore; day: ForecastDay; tz: string; title?: string }) {
  const t = useTheme();
  const { units } = useUnits();
  const p = h.point;
  const rest = day.from.filter((x) => x.time >= h.time);
  const drone = droneVerdict(p);
  const dc = droneColours(drone.level);
  const pc = bandColours(band(h.score));
  return (
    <View style={[styles.detail, { borderTopColor: t.border }]}>
      {title && (
        <T muted w="semibold" style={{ fontSize: 11 }}>
          {title}
        </T>
      )}
      <DetailLine icon={<CloudIcon size={24} color={t.text} label="Cloud" />} text={cloudLine(p)} />
      <DetailLine icon={<SunIcon size={24} label="Brightness and sun" />} text={brightnessSunLine(h)} />
      <DetailLine icon={<DropIcon size={24} label="Rain" />} text={rainLine(rest, tz, day.end)} />
      <DetailLine icon={<WindIcon size={24} color={t.text} label="Wind" />} text={windLine(p, units)} />
      <DetailLine icon={<EyeIcon size={24} color={t.text} label="Visibility" />} text={visibilityLine(p)} />
      <DetailLine icon={<ThermometerIcon size={24} color={t.text} label="Temperature" />} text={temperatureLine(p, units)} />
      <View style={[styles.row, styles.overall, { borderTopColor: t.border }]}>
        <CameraIcon size={24} color={t.text} />
        <T w="semibold" style={{ flex: 1, fontSize: 13 }}>
          Photography overall:
        </T>
        <Pill text={word(h.score)} bg={pc.bg} fg={pc.fg} />
      </View>
      <View style={[styles.row, { gap: 8 }]}>
        <DroneIcon size={24} color={t.text} />
        <T w="semibold" style={{ flex: 1, fontSize: 13 }}>
          Drone overall:
        </T>
        <Pill text={drone.reason ?? 'OK'} bg={dc.bg} fg={dc.fg} />
      </View>
      <T muted style={{ fontSize: 11 }}>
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
  stripArrow: { width: ARROW_W, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  dayCell: { paddingVertical: 8, borderRadius: 12, borderWidth: 2, alignItems: 'center', gap: 4 },
  section: { paddingHorizontal: 16, paddingVertical: 4, gap: 8 },
  card: { borderRadius: 14 },
  bar: { flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tool: { flex: 1, paddingVertical: 16, paddingHorizontal: 14, alignItems: 'center', gap: 8, minHeight: 52, borderWidth: 2 },
  hourHeader: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, paddingHorizontal: 14, minHeight: 56 },
  detail: { borderTopWidth: 1, paddingTop: 8, paddingBottom: 12, paddingHorizontal: 14, gap: 8 },
  overall: { borderTopWidth: 1, paddingTop: 8 },
});
