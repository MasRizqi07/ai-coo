const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_NAMES_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

/**
 * Formats any Date into a YYYY-MM-DD calendar date in Asia/Jakarta (WIB, UTC+7).
 */
export function toWibDateString(date: Date = new Date()): string {
  const shifted = new Date(date.getTime() + WIB_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns the exact UTC Date corresponding to 00:00:00.000 WIB for the given day.
 */
export function getWibStartOfDay(date: Date = new Date()): Date {
  const shifted = new Date(date.getTime() + WIB_OFFSET_MS);
  shifted.setUTCHours(0, 0, 0, 0);
  return new Date(shifted.getTime() - WIB_OFFSET_MS);
}

/**
 * Generates an ordered list of YYYY-MM-DD WIB date strings ending today (inclusive).
 */
export function getRecentWibDates(days: number, now: Date = new Date()): string[] {
  const count = Math.max(1, Math.min(days, 90));
  const result: string[] = [];
  const todayStartWib = getWibStartOfDay(now);

  for (let i = count - 1; i >= 0; i--) {
    const target = new Date(todayStartWib.getTime() - i * 24 * 60 * 60 * 1000);
    result.push(toWibDateString(target));
  }
  return result;
}

/**
 * Formats YYYY-MM-DD into a compact Indonesian axis label like "Sen, 19".
 */
export function formatWibAxisLabel(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return `${DAY_NAMES_ID[utcDate.getUTCDay()]}, ${d}`;
}
