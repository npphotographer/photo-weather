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
