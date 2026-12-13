const DAY_MS: number = 24 * 60 * 60 * 1000;

interface IRelativeTimeFormat {
  format(value: number, unit: 'day' | 'week'): string;
}

/**
 * Friendly modified date: "today", "yesterday", "3 days ago", "2 weeks ago",
 * then an absolute date ("Oct 4, 2026") after 30 days.
 */
export function friendlyDate(iso: string | undefined, locale: string, now: Date = new Date()): string | undefined {
  if (!iso) {
    return undefined;
  }
  const date: Date = new Date(iso);
  if (isNaN(date.getTime())) {
    return undefined;
  }
  const startOf = (d: Date): number => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const days: number = Math.round((startOf(now) - startOf(date)) / DAY_MS);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const RelativeTimeFormat: (new (l: string, o: object) => IRelativeTimeFormat) | undefined = (Intl as any).RelativeTimeFormat;
  if (RelativeTimeFormat && days >= 0 && days < 30) {
    try {
      const rtf: IRelativeTimeFormat = new RelativeTimeFormat(locale, { numeric: 'auto' });
      return days < 7 ? rtf.format(-days, 'day') : rtf.format(-Math.floor(days / 7), 'week');
    } catch {
      // fall through to the absolute date
    }
  }
  try {
    return new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
  } catch {
    return date.toLocaleDateString();
  }
}
