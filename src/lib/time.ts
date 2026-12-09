/** Formatting in the location's own time zone, so an overseas spot shows its local times. */

function parts(time: number, timeZone: string) {
  const f = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hourCycle: 'h23',
  });
  const out: Record<string, string> = {};
  for (const p of f.formatToParts(new Date(time))) out[p.type] = p.value;
  return out;
}

export function dayKey(time: number, timeZone: string): string {
  const p = parts(time, timeZone);
  return `${p.year}-${p.month}-${p.day}`;
}

export function formatTime(time: number, timeZone: string): string {
  const p = parts(time, timeZone);
  return `${p.hour}:${p.minute}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDay(time: number, timeZone: string, now = Date.now()): string {
  const key = dayKey(time, timeZone);
  if (key === dayKey(now, timeZone)) return 'Today';
  if (key === dayKey(now + 86_400_000, timeZone)) return 'Tomorrow';
  const p = parts(time, timeZone);
  return `${p.weekday} ${Number(p.day)} ${MONTHS[Number(p.month) - 1]}`;
}

export function groupByDay<T extends { time: number }>(items: T[], timeZone: string): { key: string; items: T[] }[] {
  const groups: { key: string; items: T[] }[] = [];
  for (const item of items) {
    const key = dayKey(item.time, timeZone);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(item);
    else groups.push({ key, items: [item] });
  }
  return groups;
}

/** Friendly clock time for sentences, UK style: "11am", "11.30am", "3pm", "noon". */
export function formatClock(time: number, timeZone: string): string {
  const p = parts(time, timeZone);
  const h = Number(p.hour);
  const m = Number(p.minute);
  if (h === 12 && m === 0) return 'noon';
  if (h === 0 && m === 0) return 'midnight';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${m ? `.${p.minute}` : ''}${h < 12 ? 'am' : 'pm'}`;
}

/** Weekday and day of month for the day strip, e.g. { dow: 'Tue', num: 15 }. */
export function dayLabel(time: number, timeZone: string): { dow: string; num: number } {
  const p = parts(time, timeZone);
  return { dow: p.weekday, num: Number(p.day) };
}
