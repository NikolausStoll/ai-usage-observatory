function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Value from input[type=datetime-local] is a local wall time without seconds or timezone.
 * Zod's datetime check requires RFC 3339 with seconds and a Z suffix.
 */
export function datetimeLocalToIso(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString();
}

/** ISO-8601 instant → local wall time for input[type=datetime-local]. */
export function isoToDatetimeLocal(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
