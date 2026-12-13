import * as React from 'react';

import { VERTICALS, type INormalizedSearchProps } from '../models/ISearchProps';
import type { ISearchResult, VerticalCounts } from '../models/ISearchResult';
import type { SearchService } from '../services/SearchService';

/** Loads document thumbnails for the results on screen. Missing ones are simply absent. */
export function useThumbnails(service: SearchService, results: ISearchResult[] | undefined, enabled: boolean): Record<string, string> {
  const [thumbnails, setThumbnails] = React.useState<Record<string, string>>({});
  const key: string = enabled && results ? results.map((r) => r.id).join('|') : '';

  React.useEffect(() => {
    if (!key || !results) {
      return undefined;
    }
    let cancelled: boolean = false;
    const missing: ISearchResult[] = results.filter((r) => r.kind === 'document' && !thumbnails[r.id]);
    if (missing.length === 0) {
      return undefined;
    }
    service
      .getThumbnails(missing)
      .then((found) => {
        if (!cancelled && Object.keys(found).length > 0) {
          setThumbnails((previous) => ({ ...previous, ...found }));
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // thumbnails is read only to skip ids already loaded
  }, [service, key]);

  return thumbnails;
}

/**
 * Result totals per vertical for the tab badges. Only the query matters for
 * people and sites; documents also use the filters.
 */
export function useVerticalCounts(service: SearchService, props: INormalizedSearchProps, enabled: boolean): VerticalCounts {
  const [counts, setCounts] = React.useState<VerticalCounts>({});
  const key: string = enabled
    ? JSON.stringify([props.query, props.fileTypes, props.site, props.author, props.authorEmail, props.dateRange, props.modifiedFrom, props.modifiedTo])
    : '';

  React.useEffect(() => {
    if (!key) {
      return undefined;
    }
    let cancelled: boolean = false;
    service
      .countVerticals(props, VERTICALS)
      .then((found) => {
        if (!cancelled) {
          setCounts(found);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [service, key]);

  return counts;
}

/**
 * People sharing the author name, so the UI can say the filter is ambiguous.
 * Only looked up while the author is a bare name (no email pinned yet).
 */
export function useAuthorMatches(service: SearchService, props: INormalizedSearchProps): ISearchResult[] {
  const [matches, setMatches] = React.useState<ISearchResult[]>([]);
  const author: string = props.vertical === 'documents' && !props.authorEmail ? props.author : '';

  React.useEffect(() => {
    setMatches([]);
    if (!author) {
      return undefined;
    }
    let cancelled: boolean = false;
    service
      .findAuthors(author)
      .then((found) => {
        if (!cancelled) {
          setMatches(found);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [service, author]);

  return matches;
}
