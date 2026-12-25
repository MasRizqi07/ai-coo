import { describe, it, expect } from 'vitest';
import { escapeCsvCell, formatPhoneNumberIndonesian, getWibDateString } from './utils';

describe('utils helpers', () => {
  it('neutralizes CSV spreadsheet formula triggers and quotes special characters', () => {
    expect(escapeCsvCell('=SUM(A1:A5)')).toBe("'=SUM(A1:A5)");
    expect(escapeCsvCell('+cmd|calc')).toBe("'+cmd|calc");
    expect(escapeCsvCell('Kopi, Susu')).toBe('"Kopi, Susu"');
    expect(escapeCsvCell('Teh "Hangat"')).toBe('"Teh ""Hangat"""');
  });

  it('normalizes Indonesian phone numbers to 62 format', () => {
    expect(formatPhoneNumberIndonesian('0812-3456-7890')).toBe('6281234567890');
    expect(formatPhoneNumberIndonesian('+62 813 1111 2222')).toBe('6281311112222');
  });

  it('formats WIB calendar date consistently across UTC midnight', () => {
    // 2026-12-25 18:00 UTC is 2026-12-26 01:00 WIB
    expect(getWibDateString('2026-12-25T18:00:00Z')).toBe('2026-12-26');
  });
});
