import { friendlyDate } from './dates';
import { visiblePages } from './Pager';

describe('friendlyDate', () => {
  const now: Date = new Date(2026, 11, 13, 15, 0, 0);

  it('uses relative wording for the last 30 days', () => {
    expect(friendlyDate(new Date(2026, 11, 13, 9).toISOString(), 'en-US', now)).toBe('today');
    expect(friendlyDate(new Date(2026, 11, 12, 9).toISOString(), 'en-US', now)).toBe('yesterday');
    expect(friendlyDate(new Date(2026, 11, 10).toISOString(), 'en-US', now)).toBe('3 days ago');
    expect(friendlyDate(new Date(2026, 10, 29).toISOString(), 'en-US', now)).toBe('2 weeks ago');
  });

  it('uses an absolute date after 30 days and ignores bad input', () => {
    expect(friendlyDate(new Date(2026, 9, 4).toISOString(), 'en-US', now)).toBe('Oct 4, 2026');
    expect(friendlyDate('not a date', 'en-US', now)).toBeUndefined();
    expect(friendlyDate(undefined, 'en-US', now)).toBeUndefined();
  });
});

describe('visiblePages', () => {
  it('shows all pages when there are few', () => {
    expect(visiblePages(0, 3)).toEqual([0, 1, 2]);
  });

  it('collapses distant pages into gaps', () => {
    expect(visiblePages(5, 10)).toEqual([0, 'gap', 4, 5, 6, 'gap', 9]);
    expect(visiblePages(0, 10)).toEqual([0, 1, 'gap', 9]);
  });
});
