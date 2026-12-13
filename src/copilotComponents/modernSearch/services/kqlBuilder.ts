import {
  DATE_RANGES,
  LAYOUTS,
  SORT_OPTIONS,
  VERTICALS,
  type DateRange,
  type INormalizedSearchProps,
  type Layout,
  type SortBy,
  type Vertical
} from '../models/ISearchProps';

const MAX_QUERY_LENGTH: number = 200;
const MAX_FILE_TYPES: number = 10;
const FILE_TYPE_PATTERN: RegExp = /^[a-z0-9]{1,10}$/;

/** Friendly names the agent might send instead of an extension. */
const FILE_TYPE_ALIASES: Record<string, string> = {
  word: 'docx',
  document: 'docx',
  excel: 'xlsx',
  spreadsheet: 'xlsx',
  powerpoint: 'pptx',
  presentation: 'pptx',
  deck: 'pptx',
  slides: 'pptx'
};

/** Days to go back for each relative range. "today" is 0 (from midnight UTC). */
const DATE_RANGE_DAYS: Record<Exclude<DateRange, 'any' | 'custom'>, number> = {
  today: 0,
  week: 7,
  month: 30,
  quarter: 90,
  year: 365
};

/**
 * Removes characters that could break out of a quoted KQL phrase or inject
 * operators: double quotes, control characters and repeated whitespace.
 */
export function sanitizeText(value: unknown, maxLength: number = MAX_QUERY_LENGTH): string {
  if (typeof value !== 'string') {
    return '';
  }
  return value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f"“”]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength)
    .trim();
}

export function normalizeFileTypes(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') {
      continue;
    }
    let type: string = item.trim().toLowerCase().replace(/^\.+/, '');
    type = FILE_TYPE_ALIASES[type] ?? type;
    if (FILE_TYPE_PATTERN.test(type) && result.indexOf(type) === -1) {
      result.push(type);
    }
    if (result.length >= MAX_FILE_TYPES) {
      break;
    }
  }
  return result;
}

function pickEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).indexOf(value) !== -1
    ? (value as T)
    : fallback;
}

const ISO_DATE: RegExp = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Returns the value when it is a real calendar date in yyyy-mm-dd form, else ''. */
export function normalizeDate(value: unknown): string {
  if (typeof value !== 'string') {
    return '';
  }
  const match: RegExpExecArray | null = ISO_DATE.exec(value.trim().slice(0, 10));
  if (!match) {
    return '';
  }
  const date: Date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.getUTCMonth() === Number(match[2]) - 1 && date.getUTCDate() === Number(match[3]) ? match[0] : '';
}

const EMAIL_PATTERN: RegExp = /^[^\s@"]+@[^\s@"]+\.[^\s@"]+$/;

/** Returns a lower-case email address, or '' when the value isn't one. */
export function normalizeEmail(value: unknown): string {
  if (typeof value !== 'string') {
    return '';
  }
  const email: string = value.trim().toLowerCase();
  return email.length <= 200 && EMAIL_PATTERN.test(email) ? email : '';
}

/**
 * Validates the raw tool arguments sent by the agent. Anything malformed is
 * dropped rather than rejected, so a partially wrong call still searches.
 */
export function normalizeProps(raw: unknown): INormalizedSearchProps {
  const input: Record<string, unknown> =
    raw !== null && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const query: string = sanitizeText(input.query);
  let modifiedFrom: string = normalizeDate(input.modifiedFrom);
  let modifiedTo: string = normalizeDate(input.modifiedTo);
  if (modifiedFrom && modifiedTo && modifiedFrom > modifiedTo) {
    [modifiedFrom, modifiedTo] = [modifiedTo, modifiedFrom];
  }
  const custom: boolean = !!(modifiedFrom || modifiedTo);
  return {
    query: query === '*' ? '' : query,
    vertical: pickEnum<Vertical>(input.vertical, VERTICALS, 'documents'),
    fileTypes: normalizeFileTypes(input.fileTypes),
    site: sanitizeText(input.site, 400),
    author: sanitizeText(input.author, 100),
    authorEmail: normalizeEmail(input.authorEmail),
    dateRange: custom ? 'custom' : pickEnum<DateRange>(input.dateRange, DATE_RANGES, 'any'),
    modifiedFrom,
    modifiedTo,
    sortBy: pickEnum<SortBy>(input.sortBy, SORT_OPTIONS, 'relevance'),
    layout: pickEnum<Layout>(input.layout, LAYOUTS, 'list')
  };
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** First day (UTC, yyyy-mm-dd) included by a relative range, or undefined for "any". */
export function dateRangeStart(range: DateRange, now: Date = new Date()): string | undefined {
  if (range === 'any' || range === 'custom') {
    return undefined;
  }
  const start: Date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  start.setUTCDate(start.getUTCDate() - DATE_RANGE_DAYS[range]);
  return toIsoDate(start);
}

export function isUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

/** KQL clause for a site given by title or by URL. */
export function siteClause(site: string): string {
  if (!site) {
    return '';
  }
  return isUrl(site) ? `Path:"${site.replace(/\/+$/, '')}"` : `SiteTitle:"${site}"`;
}

export function fileTypeClause(fileTypes: string[]): string {
  if (fileTypes.length === 0) {
    return '';
  }
  return `(${fileTypes.map((t) => `FileType:${t}`).join(' OR ')})`;
}

/** Matches the person who wrote or last changed the item (refinable in SharePoint Online). */
export const AUTHOR_PROPERTY: string = 'DisplayAuthor';

/**
 * Holds the author as "email | display name | claim". Matching the email pins
 * the filter to one person when several share a display name. Queryable in
 * SharePoint Online by default (PnP Modern Search uses it the same way).
 */
export const AUTHOR_ID_PROPERTY: string = 'AuthorOWSUSER';

export function authorClause(author: string, authorEmail: string = ''): string {
  if (authorEmail) {
    return `${AUTHOR_ID_PROPERTY}:"${authorEmail}"`;
  }
  return author ? `${AUTHOR_PROPERTY}:"${author}"` : '';
}

/** Date clauses for the props: a relative window, or an explicit custom range. */
export function dateClauses(props: INormalizedSearchProps, now?: Date): string[] {
  if (props.dateRange === 'custom') {
    const clauses: string[] = [];
    if (props.modifiedFrom) {
      clauses.push(`LastModifiedTime>=${props.modifiedFrom}`);
    }
    if (props.modifiedTo) {
      clauses.push(`LastModifiedTime<=${props.modifiedTo}`);
    }
    return clauses;
  }
  const start: string | undefined = dateRangeStart(props.dateRange, now);
  return start ? [`LastModifiedTime>=${start}`] : [];
}

export interface IKqlOptions {
  /** Reference date for relative ranges. Defaults to now. */
  now?: Date;
}

/**
 * Builds the query string for the props' vertical. People and sites only use
 * the free text: file, author and date filters apply to documents.
 */
export function buildQueryString(props: INormalizedSearchProps, options: IKqlOptions = {}): string {
  if (props.vertical === 'people') {
    return props.query || '*';
  }
  if (props.vertical === 'sites') {
    return props.query ? `"${props.query}"` : '*';
  }
  return buildKql(props, options);
}

/**
 * Builds the final document KQL from normalized props.
 * Example: "annual report" AND (FileType:pdf) AND LastModifiedTime>=2026-11-13
 */
export function buildKql(props: INormalizedSearchProps, options: IKqlOptions = {}): string {
  const parts: string[] = [];
  if (props.query) {
    parts.push(`"${props.query}"`);
  }
  const types: string = fileTypeClause(props.fileTypes);
  if (types) {
    parts.push(types);
  }
  const site: string = siteClause(props.site);
  if (site) {
    parts.push(site);
  }
  const author: string = authorClause(props.author, props.authorEmail);
  if (author) {
    parts.push(author);
  }
  parts.push(...dateClauses(props, options.now));
  return parts.length > 0 ? parts.join(' AND ') : '*';
}
