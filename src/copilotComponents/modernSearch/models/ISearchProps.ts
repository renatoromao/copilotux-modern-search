/** What is being searched: maps to a Graph entity type. */
export type Vertical = 'documents' | 'people' | 'sites';

/**
 * Relative time window for the "modified date" refiner. "custom" means an
 * explicit range given by modifiedFrom / modifiedTo.
 */
export type DateRange = 'today' | 'week' | 'month' | 'quarter' | 'year' | 'any' | 'custom';

/** Result ordering. */
export type SortBy = 'relevance' | 'modified';

/** How document results are shown in full screen. */
export type Layout = 'list' | 'table';

export const VERTICALS: readonly Vertical[] = ['documents', 'people', 'sites'];
/** Relative ranges offered as presets (custom is offered separately). */
export const DATE_RANGES: readonly DateRange[] = ['any', 'today', 'week', 'month', 'quarter', 'year'];
export const SORT_OPTIONS: readonly SortBy[] = ['relevance', 'modified'];
export const LAYOUTS: readonly Layout[] = ['list', 'table'];

/**
 * Input props sent by the declarative agent (tool arguments).
 * The agent never sends KQL: the component builds it in kqlBuilder.ts.
 */
export interface ISearchProps {
  /** Free-text terms extracted from the request. E.g. "annual report" */
  query: string;
  /** documents (default), people or sites. */
  vertical?: Vertical;
  /** File type filter. E.g. ["pdf", "docx"] */
  fileTypes?: string[];
  /** Site name or URL, when the user mentions one. */
  site?: string;
  /** Person who wrote or changed the document. E.g. "Ana Silva" */
  author?: string;
  /** Email of that person, when known: pins the author filter to one person. */
  authorEmail?: string;
  /** Relative time range. */
  dateRange?: Exclude<DateRange, 'custom'>;
  /** Explicit range start, yyyy-mm-dd. Takes precedence over dateRange. */
  modifiedFrom?: string;
  /** Explicit range end, yyyy-mm-dd (inclusive). */
  modifiedTo?: string;
  /** Sort order. */
  sortBy?: SortBy;
  /** Result layout for documents. */
  layout?: Layout;
}

/** Props after validation: every field present and safe to put in KQL. */
export interface INormalizedSearchProps {
  query: string;
  vertical: Vertical;
  fileTypes: string[];
  site: string;
  author: string;
  /** Lower-case email or ''. When set, the author filter matches this person only. */
  authorEmail: string;
  dateRange: DateRange;
  /** yyyy-mm-dd or '' (only meaningful when dateRange is "custom"). */
  modifiedFrom: string;
  modifiedTo: string;
  sortBy: SortBy;
  layout: Layout;
}
