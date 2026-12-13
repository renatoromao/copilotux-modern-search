import * as React from 'react';
import {
  FluentProvider,
  IdPrefixProvider,
  RendererProvider,
  createDOMRenderer,
  webDarkTheme,
  webLightTheme,
  type GriffelRenderer
} from '@fluentui/react-components';

import type { INormalizedSearchProps } from '../models/ISearchProps';
import type { IPromotedResult, ISearchResponse, ISearchResult } from '../models/ISearchResult';
import { describeQuery } from '../services/SearchService';
import { SEARCH_SETTINGS, type ISearchSettings } from '../settings/searchSettings';
import { format } from '../services/textUtils';
import { FULLSCREEN_PAGE_SIZE, FullScreenSearch, pageSizeFor } from './FullScreenSearch';
import type { IModernSearchProps, IStrings } from './IModernSearchProps';
import { INLINE_PAGE_SIZE, InlineResults } from './InlineResults';
import { useSearch } from './useSearch';
import { useAuthorMatches, usePromoted } from './useSearchExtras';

/**
 * Short text for Copilot describing what is on screen (well under the 10 KB
 * limit): the query that was run, any ambiguous author, and the results.
 */
export function describeResults(
  props: INormalizedSearchProps,
  data: ISearchResponse,
  strings: IStrings,
  authorMatches: ISearchResult[] = [],
  settings: ISearchSettings = SEARCH_SETTINGS
): string {
  const lines: string[] = data.results
    .slice(0, FULLSCREEN_PAGE_SIZE)
    .map((r, i) => {
      if (r.kind === 'person') {
        return `${i + 1}. ${r.name}${r.jobTitle ? `, ${r.jobTitle}` : ''}${r.email ? ` <${r.email}>` : ''}`;
      }
      if (r.kind === 'message') {
        return `${i + 1}. ${r.title}${r.author ? ` (from ${r.author})` : ''}${r.webUrl ? ` — ${r.webUrl}` : ''}`;
      }
      return `${i + 1}. ${r.name || r.title} — ${r.webUrl}`;
    });
  const header: string[] = [
    format(strings.ModelContextHeader, props.query || strings.AllDocuments, data.total),
    format(strings.ModelContextQuery, describeQuery(props, undefined, settings).queryString)
  ];
  if (data.suggestion) {
    header.push(format(strings.DidYouMean, data.suggestion));
  }
  if (authorMatches.length > 1) {
    const who: string = authorMatches.map((m) => `${m.name}${m.department ? ` (${m.department})` : ''} <${m.email}>`).join('; ');
    header.push(format(strings.ModelContextAmbiguous, props.author, authorMatches.length, who));
  }
  return [...header, ...lines].join('\n');
}

/**
 * Holds the refinement state. Keyed by the agent's props in ModernSearch, so a
 * new agent call starts fresh while host re-renders (theme, display mode) keep
 * whatever the user has refined.
 */
function SearchExperience(p: IModernSearchProps): React.ReactElement {
  const { searchProps, searchService, displayMode, host, strings, locale } = p;
  const isFullScreen: boolean = displayMode === 'fullscreen';

  const [refined, setRefined] = React.useState<INormalizedSearchProps>(searchProps);
  const [page, setPage] = React.useState<number>(0);
  // Inline keeps the agent's request, except for what the user changed there (an author they picked, a spelling fix).
  const [override, setOverride] = React.useState<Partial<INormalizedSearchProps>>({});

  // Inline shows the agent's request; full screen shows the user's refinements.
  const inline: INormalizedSearchProps = { ...searchProps, ...override };
  const active: INormalizedSearchProps = isFullScreen ? refined : inline;
  const authorMatches: ISearchResult[] = useAuthorMatches(searchService, active);
  const promoted: IPromotedResult[] = usePromoted(searchService, active);
  const pageSize: number = isFullScreen ? pageSizeFor(active.vertical) : INLINE_PAGE_SIZE;
  const { state, retry } = useSearch(searchService, active, {
    from: isFullScreen ? page * pageSize : 0,
    size: pageSize,
    includeRefiners: isFullScreen
  });

  React.useEffect(() => {
    if (state.status === 'success') {
      host.updateModelContext(describeResults(active, state.data, strings, authorMatches, searchService.settings)).catch(() => undefined);
    }
  }, [state, authorMatches]);

  const onRefine = React.useCallback((next: INormalizedSearchProps) => {
    setRefined(next);
    setPage(0);
  }, []);

  const onPickAuthor = React.useCallback((person: ISearchResult) => {
    const pin: Pick<INormalizedSearchProps, 'author' | 'authorEmail'> = {
      author: person.name,
      authorEmail: (person.email ?? '').toLowerCase()
    };
    setOverride((previous) => ({ ...previous, ...pin }));
    setRefined((previous) => ({ ...previous, ...pin }));
    setPage(0);
  }, []);

  const onApplySuggestion = React.useCallback((query: string) => {
    setOverride((previous) => ({ ...previous, query }));
    setRefined((previous) => ({ ...previous, query }));
    setPage(0);
  }, []);

  if (isFullScreen) {
    return (
      <FullScreenSearch
        props={refined}
        onChange={onRefine}
        page={page}
        onPageChange={setPage}
        state={state}
        onRetry={retry}
        authorMatches={authorMatches}
        onPickAuthor={onPickAuthor}
        promoted={promoted}
        service={searchService}
        settings={searchService.settings}
        host={host}
        strings={strings}
        locale={locale}
      />
    );
  }
  return (
    <InlineResults
      props={inline}
      state={state}
      authorMatches={authorMatches}
      onPickAuthor={onPickAuthor}
      promoted={promoted}
      onApplySuggestion={onApplySuggestion}
      settings={searchService.settings}
      onRetry={retry}
      canGoFullScreen={p.canGoFullScreen}
      onSeeAll={() => host.requestFullScreen().catch(() => undefined)}
      host={host}
      strings={strings}
      locale={locale}
    />
  );
}

const renderers: WeakMap<Document, GriffelRenderer> = new WeakMap();

function rendererFor(doc: Document): GriffelRenderer {
  let renderer: GriffelRenderer | undefined = renderers.get(doc);
  if (!renderer) {
    renderer = createDOMRenderer(doc);
    renderers.set(doc, renderer);
  }
  return renderer;
}

/** Reports the element's height through the callback whenever it changes. */
function useContentHeight(ref: React.RefObject<HTMLDivElement>, doc: Document, onChange: ((height: number) => void) | undefined): void {
  React.useEffect(() => {
    const element: HTMLDivElement | null = ref.current;
    const Observer: typeof ResizeObserver | undefined = (doc.defaultView as (Window & typeof globalThis) | null)?.ResizeObserver;
    if (!element || !onChange || !Observer) {
      return undefined;
    }
    const report = (): void => onChange(Math.ceil(element.getBoundingClientRect().height));
    const observer: ResizeObserver = new Observer(report);
    observer.observe(element);
    report();
    return () => observer.disconnect();
  }, [ref, doc, onChange]);
}

export default function ModernSearch(props: IModernSearchProps): React.ReactElement {
  const doc: Document = props.targetDocument ?? document;
  const key: string = JSON.stringify(props.searchProps);
  const contentRef = React.useRef<HTMLDivElement>(null);
  useContentHeight(contentRef, doc, props.onContentHeightChange);
  return (
    <RendererProvider renderer={rendererFor(doc)} targetDocument={doc}>
      <IdPrefixProvider value="modern-search-">
        <FluentProvider
          theme={props.theme === 'dark' ? webDarkTheme : webLightTheme}
          targetDocument={doc}
          style={{ minHeight: '100%', flexGrow: 1, display: 'flex', flexDirection: 'column', backgroundColor: 'transparent' }}
        >
          {/* Measured wrapper: no min-height, so its height is the content's real height. */}
          <div
            ref={contentRef}
            style={props.displayMode === 'fullscreen' ? { display: 'flex', flexDirection: 'column', flexGrow: 1 } : { display: 'flow-root' }}
          >
            <SearchExperience key={key} {...props} />
          </div>
        </FluentProvider>
      </IdPrefixProvider>
    </RendererProvider>
  );
}
