export interface DateRange {
  start: string;
  end: string;
}

export const BLOCKING_BOOKING_STATUSES = [
  'requested',
  'pending_payment',
  'payment_under_review',
  'confirmed',
  'in_progress',
  'disputed',
] as const;

/**
 * Parsea un daterange de Postgres (`[YYYY-MM-DD,YYYY-MM-DD)` o `[YYYY-MM-DD,YYYY-MM-DD]`).
 */
export function parsePgDateRange(raw: string | null | undefined): DateRange | null {
  if (!raw || typeof raw !== 'string') return null;
  const match = raw.match(/^[\[|\(](\d{4}-\d{2}-\d{2}),(\d{4}-\d{2}-\d{2})[\]|\)]$/);
  if (!match) return null;
  const [, start, end] = match;
  if (!start || !end || end <= start) return null;
  return { start, end };
}

/**
 * Retorna true si el día YYYY-MM-DD cae dentro de algún rango ocupado `[start, end)`.
 */
export function isDateBlocked(dayIso: string, blockedRanges: DateRange[]): boolean {
  return blockedRanges.some((r) => dayIso >= r.start && dayIso < r.end);
}

/**
 * Retorna true si el rango seleccionado `[start, end)` se solapa con algún rango ocupado.
 */
export function doesRangeOverlapBlocked(
  start: string,
  end: string,
  blockedRanges: DateRange[]
): boolean {
  if (!start || !end || end <= start) return false;
  return blockedRanges.some((r) => start < r.end && end > r.start);
}
