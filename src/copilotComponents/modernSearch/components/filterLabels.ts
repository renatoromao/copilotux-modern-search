import type { DateRange, INormalizedSearchProps, SizeRange, SortBy, Vertical } from '../models/ISearchProps';
import { format } from '../services/textUtils';
import { isDocumentLike } from '../services/verticals';
import { SEARCH_SETTINGS, externalSourceFor, textRefiners, type ISearchSettings } from '../settings/searchSettings';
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

export function sizeLabel(size: SizeRange, strings: IStrings): string {
  switch (size) {
    case 'small': return strings.SizeSmall;
    case 'medium': return strings.SizeMedium;
    case 'large': return strings.SizeLarge;
    case 'huge': return strings.SizeHuge;
    default: return strings.SizeAny;
  }
}

export function verticalLabel(vertical: Vertical, strings: IStrings, settings: ISearchSettings = SEARCH_SETTINGS): string {
  switch (vertical) {
    case 'documents': return strings.VerticalDocuments;
    case 'people': return strings.VerticalPeople;
    case 'sites': return strings.VerticalSites;
    case 'news': return strings.VerticalNews;
    case 'pages': return strings.VerticalPages;
    case 'messages': return strings.VerticalMessages;
    case 'chat': return strings.VerticalChat;
    default: return externalSourceFor(vertical, settings)?.label ?? vertical.replace(/^external:/, '');
  }
}

export type FilterKey = `type:${string}` | 'site' | 'author' | 'date' | 'size' | `ref:${string}`;

export interface IActiveFilter {
  key: FilterKey;
  label: string;
}

/** The filters currently narrowing the search, as chips. Filters apply to documents, news and pages. */
export function activeFilters(
  props: INormalizedSearchProps,
  strings: IStrings,
  locale: string = 'en-US',
  settings: ISearchSettings = SEARCH_SETTINGS
): IActiveFilter[] {
  if (!isDocumentLike(props.vertical)) {
    return [];
  }
  const types: string[] = props.vertical === 'documents' ? props.fileTypes : [];
  const filters: IActiveFilter[] = types.map((t) => ({ key: `type:${t}` as FilterKey, label: t.toUpperCase() }));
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
  if (props.size !== 'any') {
    filters.push({ key: 'size', label: sizeLabel(props.size, strings) });
  }
  for (const { field, label } of textRefiners(settings)) {
    if (props.refinements[field]) {
      filters.push({ key: `ref:${field}`, label: `${label}: ${props.refinements[field]}` });
    }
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
  if (key === 'size') {
    return { ...props, size: 'any' };
  }
  if (key.indexOf('ref:') === 0) {
    const refinements: Record<string, string> = { ...props.refinements };
    delete refinements[key.slice(4)];
    return { ...props, refinements };
  }
  if (key.indexOf('type:') === 0) {
    const type: string = key.slice(5);
    return { ...props, fileTypes: props.fileTypes.filter((t) => t !== type) };
  }
  return props;
}

export function hasFilters(props: INormalizedSearchProps): boolean {
  return (
    isDocumentLike(props.vertical) &&
    (props.fileTypes.length > 0 ||
      !!props.site ||
      !!props.author ||
      props.dateRange !== 'any' ||
      props.size !== 'any' ||
      Object.keys(props.refinements).length > 0)
  );
}

export function clearFilters(props: INormalizedSearchProps): INormalizedSearchProps {
  return { ...props, fileTypes: [], site: '', author: '', authorEmail: '', dateRange: 'any', modifiedFrom: '', modifiedTo: '', size: 'any', refinements: {} };
}

/** Empty state title for a vertical. */
export function emptyTitle(vertical: Vertical, strings: IStrings): string {
  switch (vertical) {
    case 'documents': return strings.EmptyTitle;
    case 'people': return strings.EmptyTitlePeople;
    case 'sites': return strings.EmptyTitleSites;
    case 'news': return strings.EmptyTitleNews;
    case 'pages': return strings.EmptyTitlePages;
    case 'messages':
    case 'chat': return strings.EmptyTitleMessages;
    default: return strings.EmptyTitleItems;
  }
}
