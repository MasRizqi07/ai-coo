import { toWibDateString, getRecentWibDates, getWibStartOfDay } from './wib-date.util';

describe('WIB Date Utilities (Asia/Jakarta)', () => {
  it('converts UTC late-night timestamps into the next WIB calendar day', () => {
    // 2026-09-08 18:30:00 UTC = 2026-09-09 01:30:00 WIB
    const utcDate = new Date('2026-09-08T18:30:00.000Z');
    expect(toWibDateString(utcDate)).toBe('2026-09-09');
  });

  it('computes exact UTC timestamp for 00:00 WIB', () => {
    const utcDate = new Date('2026-09-09T03:00:00.000Z'); // 10:00 WIB
    const startOfDay = getWibStartOfDay(utcDate);
    expect(startOfDay.toISOString()).toBe('2026-09-08T17:00:00.000Z');
  });

  it('generates exact number of ordered WIB dates', () => {
    const dates = getRecentWibDates(14, new Date('2026-09-15T05:00:00.000Z'));
    expect(dates).toHaveLength(14);
    expect(dates[13]).toBe('2026-09-15');
    expect(dates[0]).toBe('2026-09-02');
  });
});
