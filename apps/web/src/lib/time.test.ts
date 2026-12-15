import { describe, expect, it } from 'vitest';

import { parseDay, tryParseDay } from './time';

/**
 * `?date=` on the dashboard and `from`/`to` on the availability API are typed
 * by hand. A string that has the right shape is not necessarily a day.
 */
describe('tryParseDay', () => {
  it('accepts real days, including a leap day', () => {
    expect(tryParseDay('2026-12-14')).toEqual({ year: 2026, month: 12, day: 14 });
    expect(tryParseDay('2028-02-29')).toEqual({ year: 2028, month: 2, day: 29 });
  });

  it.each([
    ['garbage', 'garbage'],
    ['the wrong shape', '2026-1-5'],
    ['month 13', '2026-13-01'],
    ['month 0', '2026-00-10'],
    ['day 45', '2026-12-45'],
    ['day 0', '2026-12-00'],
    ['Feb 31, which would roll into March', '2026-02-31'],
    ['a leap day in a common year', '2026-02-29'],
    ['an empty string', ''],
  ])('rejects %s', (_label, input) => {
    expect(tryParseDay(input)).toBeNull();
  });
});

describe('parseDay', () => {
  it('returns the day for valid input', () => {
    expect(parseDay('2026-06-01')).toEqual({ year: 2026, month: 6, day: 1 });
  });

  it('throws for an impossible day rather than returning one the engine cannot use', () => {
    expect(() => parseDay('2026-13-45')).toThrow(/real YYYY-MM-DD/);
  });
});
