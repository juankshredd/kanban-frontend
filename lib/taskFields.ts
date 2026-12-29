// Upper bound of the Postgres integer column behind tasks.points.
const MAX_POINTS = 2147483647;

// Returns null for an empty input (clears the points) and undefined when the
// text isn't something the backend would accept.
export function parsePoints(input: string): number | null | undefined {
  const text = input.trim();
  if (!text) return null;
  if (!/^\d+$/.test(text)) return undefined;

  const points = Number(text);
  return points <= MAX_POINTS ? points : undefined;
}

// Returns the same array when there is nothing to add (blank or duplicate).
export function addLabel(labels: string[], input: string): string[] {
  const label = input.trim();
  const isDuplicate = labels.some((l) => l.toLowerCase() === label.toLowerCase());
  return !label || isDuplicate ? labels : [...labels, label];
}
