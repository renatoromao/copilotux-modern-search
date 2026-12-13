import type { Vertical } from './ISearchProps';

export type ResultKind = 'document' | 'person' | 'site';

export interface ISearchResult {
  id: string;
  kind: ResultKind;
  /** File name with extension; person or site display name. */
  name: string;
  /** Display title: file name without extension, person or site name. */
  title: string;
  /** Item URL. Empty for people without a profile URL. */
  webUrl: string;

  // Documents
  /** Lower-case extension, e.g. "pdf". Empty when unknown. */
  fileType: string;
  siteName?: string;
  author?: string;
  /** ISO date string. */
  modified?: string;
  /** Graph hit summary, already sanitized to HTML whose only tags are <mark>. */
  summaryHtml?: string;
  /** Needed for thumbnails and preview. */
  driveId?: string;
  itemId?: string;

  // People
  email?: string;
  jobTitle?: string;
  department?: string;
  officeLocation?: string;
  phone?: string;

  // Sites
  description?: string;
}

export type RefinerField = 'FileType' | 'SiteTitle' | 'DisplayAuthor';

export interface IRefinerBucket {
  key: string;
  count: number;
}

export interface IRefiner {
  field: RefinerField;
  buckets: IRefinerBucket[];
}

export interface ISearchResponse {
  results: ISearchResult[];
  total: number;
  moreResultsAvailable: boolean;
  refiners: IRefiner[];
}

export type VerticalCounts = Partial<Record<Vertical, number>>;

export type SearchErrorKind = 'forbidden' | 'throttled' | 'badRequest' | 'network' | 'unknown';

export interface ISearchError {
  kind: SearchErrorKind;
  status?: number;
  message: string;
}
