/** Moves one item to a new position (drag and drop in My places). Out-of-range moves change nothing. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const copy = list.slice();
  const [m] = copy.splice(from, 1);
  copy.splice(to, 0, m);
  return copy;
}
