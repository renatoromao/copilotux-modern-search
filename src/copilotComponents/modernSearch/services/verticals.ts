import type { Vertical } from '../models/ISearchProps';
import type { ResultKind } from '../models/ISearchResult';
import { externalSourceFor, type IExternalSource, type ISearchSettings } from '../settings/searchSettings';

/**
 * What Microsoft Graph supports for each vertical (v1.0 /search/query):
 * https://learn.microsoft.com/graph/api/resources/search-api-overview
 */
export interface IVerticalSpec {
  vertical: Vertical;
  entityType: 'driveItem' | 'person' | 'site' | 'message' | 'chatMessage' | 'externalItem';
  /** Card type used to render the results. */
  resultKind: ResultKind;
  /** Documents, news and pages: file type, site, author, date and size filters, refiners and sort. */
  documentLike: boolean;
  /** Graph accepts sortProperties (driveItem, listItem, list, site). */
  sortable: boolean;
  /** Graph accepts query.queryTemplate (site, drive, driveItem, list, listItem, externalItem). */
  templated: boolean;
  /** Graph speller (queryAlterationOptions) is supported. */
  spelling: boolean;
  /** Largest page Graph accepts (25 for message). */
  maxSize: number;
  /** Graph returns a real total (message returns the count on the page only). */
  hasTotal: boolean;
  /** person and chatMessage need "Prefer: include-unknown-enum-members". */
  preferUnknownEnums: boolean;
  /** Graph connector, for externalItem. */
  source?: IExternalSource;
}

const DOCUMENT: Omit<IVerticalSpec, 'vertical'> = {
  entityType: 'driveItem',
  resultKind: 'document',
  documentLike: true,
  sortable: true,
  templated: true,
  spelling: true,
  maxSize: 500,
  hasTotal: true,
  preferUnknownEnums: false
};

/** Spec for a vertical, or undefined for a connector missing from the settings. */
export function verticalSpec(vertical: Vertical, settings: ISearchSettings): IVerticalSpec | undefined {
  switch (vertical) {
    case 'documents':
    case 'news':
    case 'pages':
      return { ...DOCUMENT, vertical };
    case 'people':
      return { ...DOCUMENT, vertical, entityType: 'person', resultKind: 'person', documentLike: false, sortable: false, templated: false, spelling: false, preferUnknownEnums: true };
    case 'sites':
      return { ...DOCUMENT, vertical, entityType: 'site', resultKind: 'site', documentLike: false };
    case 'messages':
      return { ...DOCUMENT, vertical, entityType: 'message', resultKind: 'message', documentLike: false, sortable: false, templated: false, maxSize: 25, hasTotal: false };
    case 'chat':
      return { ...DOCUMENT, vertical, entityType: 'chatMessage', resultKind: 'message', documentLike: false, sortable: false, templated: false, spelling: false, maxSize: 25, hasTotal: false, preferUnknownEnums: true };
    default: {
      const source: IExternalSource | undefined = externalSourceFor(vertical, settings);
      return source
        ? { ...DOCUMENT, vertical, entityType: 'externalItem', resultKind: 'external', documentLike: false, sortable: false, source }
        : undefined;
    }
  }
}

/** The verticals shown as tabs, in order. */
export function availableVerticals(settings: ISearchSettings): Vertical[] {
  return settings.verticals.filter((v) => verticalSpec(v, settings) !== undefined);
}

export function isDocumentLike(vertical: Vertical): boolean {
  return vertical === 'documents' || vertical === 'news' || vertical === 'pages';
}
