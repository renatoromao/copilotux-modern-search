import * as React from 'react';

import type { INormalizedSearchProps } from '../models/ISearchProps';
import type { ISearchError, ISearchResponse } from '../models/ISearchResult';
import { isSearchError, toSearchError, type ISearchOptions, type SearchService } from '../services/SearchService';

export type SearchState =
  | { status: 'loading'; data?: ISearchResponse }
  | { status: 'success'; data: ISearchResponse }
  | { status: 'error'; error: ISearchError };

export interface IUseSearchResult {
  state: SearchState;
  retry: () => void;
}

/**
 * Runs a search whenever the props or paging change. Responses from older
 * requests are ignored, so fast clicks on refiners never show stale results.
 */
export function useSearch(
  service: SearchService,
  props: INormalizedSearchProps,
  options: Omit<ISearchOptions, 'now'>
): IUseSearchResult {
  const [state, setState] = React.useState<SearchState>({ status: 'loading' });
  const [attempt, setAttempt] = React.useState<number>(0);
  const requestId = React.useRef<number>(0);

  const key: string = JSON.stringify([props, options.from, options.size, options.includeRefiners]);

  React.useEffect(() => {
    const id: number = ++requestId.current;
    // Keep the previous data while loading, so the refiners don't flicker.
    setState((previous) => ({
      status: 'loading',
      data: previous.status === 'success' ? previous.data : previous.status === 'loading' ? previous.data : undefined
    }));
    service
      .search(props, options)
      .then((data) => {
        if (id === requestId.current) {
          setState({ status: 'success', data });
        }
      })
      .catch((error: unknown) => {
        if (id === requestId.current) {
          setState({ status: 'error', error: isSearchError(error) ? error : toSearchError(error) });
        }
      });
  }, [service, key, attempt]);

  const retry = React.useCallback(() => setAttempt((n) => n + 1), []);
  return { state, retry };
}
