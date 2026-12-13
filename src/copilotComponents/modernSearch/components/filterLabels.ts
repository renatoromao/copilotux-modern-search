import type { DateRange, INormalizedSearchProps, SortBy, Vertical } from '../models/ISearchProps';
import { format } from '../services/textUtils';
import type { IStrings } from './IModernSearchProps';

/** "Dec 1, 2026" from "2026-12-01", read as a calendar date (no time zone shift). */
export function formatIsoDate(iso: string, locale: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  try {
    return new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(
      new Date(Date.UTC(y, m - 1, d))
    );
  } catch {
    return iso;
  }
}

export function customRangeLabel(props: INormalizedSearchProps, strings: IStrings, locale: string): string {
  const from: string = props.modifiedFrom ? formatIsoDate(props.modifiedFrom, locale) : '';
  const to: string = props.modifiedTo ? formatIsoDate(props.modifiedTo, locale) : '';
  if (from && to) {
    return format(strings.DateBetween, from, to);
  }
  return from ? format(strings.DateSince, from) : to ? format(strings.DateUntil, to) : strings.DateCustom;
}

export function dateRangeLabel(range: DateRange, strings: IStrings): string {
  switch (range) {
    case 'today': return strings.DateToday;
    case 'week': return strings.DateWeek;
    case 'month': return strings.DateMonth;
    case 'quarter': return strings.DateQuarter;
    case 'year': return strings.DateYear;
    case 'custom': return strings.DateCustom;
    default: return strings.DateAny;
  }
}

export function sortLabel(sort: SortBy, strings: IStrings): string {
  return sort === 'modified' ? strings.SortModified : strings.SortRelevance;
}

export function verticalLabel(vertical: Vertical, strings: IStrings): string {
  return vertical === 'people' ? strings.VerticalPeople : vertical === 'sites' ? strings.VerticalSites : strings.VerticalDocuments;
}

export type FilterKey = `type:${string}` | 'site' | 'author' | 'date';

export interface IActiveFilter {
  key: FilterKey;
  label: string;
}

/** The filters currently narrowing the search, as chips. Filters apply to documents only. */
export function activeFilters(props: INormalizedSearchProps, strings: IStrings, locale: string = 'en-US'): IActiveFilter[] {
  if (props.vertical !== 'documents') {
    return [];
  }
  const filters: IActiveFilter[] = props.fileTypes.map((t) => ({ key: `type:${t}` as FilterKey, label: t.toUpperCase() }));
  if (props.site) {
    filters.push({ key: 'site', label: props.site });
  }
  if (props.author) {
    filters.push({ key: 'author', label: format(strings.ByAuthor, props.authorEmail ? `${props.author} (${props.authorEmail})` : props.author) });
  }
  if (props.dateRange === 'custom') {
    filters.push({ key: 'date', label: customRangeLabel(props, strings, locale) });
  } else if (props.dateRange !== 'any') {
    filters.push({ key: 'date', label: dateRangeLabel(props.dateRange, strings) });
  }
  return filters;
}

export function removeFilter(props: INormalizedSearchProps, key: string): INormalizedSearchProps {
  if (key === 'site') {
    return { ...props, site: '' };
  }
  if (key === 'author') {
    return { ...props, author: '', authorEmail: '' };
  }
  if (key === 'date') {
    return { ...props, dateRange: 'any', modifiedFrom: '', modifiedTo: '' };
  }
  if (key.indexOf('type:') === 0) {
    const type: string = key.slice(5);
    return { ...props, fileTypes: props.fileTypes.filter((t) => t !== type) };
  }
  return props;
}

export function hasFilters(props: INormalizedSearchProps): boolean {
  return (
    props.vertical === 'documents' &&
    (props.fileTypes.length > 0 || !!props.site || !!props.author || props.dateRange !== 'any')
  );
}

export function clearFilters(props: INormalizedSearchProps): INormalizedSearchProps {
  return { ...props, fileTypes: [], site: '', author: '', authorEmail: '', dateRange: 'any', modifiedFrom: '', modifiedTo: '' };
}
