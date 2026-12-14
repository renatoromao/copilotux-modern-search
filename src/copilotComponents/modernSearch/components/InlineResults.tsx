import * as React from 'react';
import { Button, makeStyles, tokens } from '@fluentui/react-components';
import { ArrowMaximize20Regular } from '@fluentui/react-icons';

import type { INormalizedSearchProps } from '../models/ISearchProps';
import type { IPromotedResult, ISearchResponse, ISearchResult } from '../models/ISearchResult';
import type { ISearchSettings } from '../settings/searchSettings';
import { ActiveFilters } from './ActiveFilters';
import { AuthorMatches } from './AuthorMatches';
import { QueryDetails } from './QueryDetails';
import { format } from '../services/textUtils';
import { emptyTitle, hasFilters, verticalLabel } from './filterLabels';
import type { IHostActions, IStrings } from './IModernSearchProps';
import { ItemCard } from './ItemCard';
import { PersonCard } from './PersonCard';
import { ResultCard } from './ResultCard';
import { PromotedResults, SpellingSuggestion } from './SearchAssist';
import { SiteCard } from './SiteCard';
import { ResultsHeader } from './ResultsHeader';
import { EmptyView, ErrorView, LoadingView } from './StatusViews';
import type { SearchState } from './useSearch';

export const INLINE_PAGE_SIZE: number = 5;

const useStyles = makeStyles({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
    padding: `${tokens.spacingVerticalL} ${tokens.spacingHorizontalL} ${tokens.spacingVerticalM}`,
    backgroundColor: tokens.colorNeutralBackground1,
    containerType: 'inline-size'
  },
  header: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS },
  list: { display: 'flex', flexDirection: 'column', gap: '1px', margin: `0 calc(${tokens.spacingHorizontalS} * -1)` },
  footer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spacingHorizontalM,
    paddingTop: tokens.spacingVerticalM,
    borderTop: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke3}`
  },
  more: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200, fontVariantNumeric: 'tabular-nums' }
});

export interface IInlineResultsProps {
  props: INormalizedSearchProps;
  state: SearchState;
  onRetry: () => void;
  authorMatches: ISearchResult[];
  onPickAuthor: (person: ISearchResult) => void;
  promoted: IPromotedResult[];
  onApplySuggestion: (query: string) => void;
  settings: ISearchSettings;
  canGoFullScreen: boolean;
  onSeeAll: () => void;
  host: IHostActions;
  strings: IStrings;
  locale: string;
}

export function InlineResults(p: IInlineResultsProps): React.ReactElement {
  const styles = useStyles();
  const { props, state, strings } = p;
  const data: ISearchResponse | undefined = state.status === 'error' ? undefined : state.data;

  let body: React.ReactNode;
  if (state.status === 'error') {
    body = <ErrorView strings={strings} error={state.error} onRetry={p.onRetry} />;
  } else if (!data) {
    body = <LoadingView strings={strings} rows={3} variant="compact" />;
  } else if (data.results.length === 0) {
    body = <EmptyView strings={{ ...strings, EmptyTitle: emptyTitle(props.vertical, strings) }} filtered={hasFilters(props)} />;
  } else {
    body = (
      <div className={styles.list} role="list" aria-label={strings.ResultListLabel} aria-busy={state.status === 'loading'}>
        {data.results.slice(0, INLINE_PAGE_SIZE).map((r) =>
          r.kind === 'person' ? (
            <PersonCard key={r.id} result={r} strings={strings} host={p.host} variant="compact" />
          ) : r.kind === 'message' || r.kind === 'external' ? (
            <ItemCard key={r.id} result={r} strings={strings} locale={p.locale} host={p.host} variant="compact" />
          ) : r.kind === 'site' ? (
            <SiteCard key={r.id} result={r} strings={strings} locale={p.locale} host={p.host} variant="compact" />
          ) : (
            <ResultCard key={r.id} result={r} strings={strings} locale={p.locale} host={p.host} variant="compact" />
          )
        )}
      </div>
    );
  }

  const showFooter: boolean = p.canGoFullScreen && state.status !== 'error' && (data?.results.length ?? 0) > 0;
  const hidden: number = data ? Math.max(0, data.total - Math.min(INLINE_PAGE_SIZE, data.results.length)) : 0;

  return (
    <div className={styles.root}>
      <div className={styles.header}>
        <ResultsHeader query={props.query || (props.vertical === 'documents' ? '' : verticalLabel(props.vertical, strings, p.settings))} total={data?.total} strings={strings} size="medium" />
        <ActiveFilters props={props} strings={strings} locale={p.locale} settings={p.settings} />
        <QueryDetails props={props} strings={strings} settings={p.settings} />
      </div>
      <AuthorMatches author={props.author} matches={p.authorMatches} onPick={p.onPickAuthor} strings={strings} />
      <SpellingSuggestion suggestion={data?.suggestion} onApply={p.onApplySuggestion} strings={strings} />
      <PromotedResults results={p.promoted} host={p.host} strings={strings} />
      {body}
      {showFooter && (
        <div className={styles.footer}>
          <span className={styles.more}>{hidden > 0 ? format(strings.MoreResults, hidden.toLocaleString()) : ''}</span>
          <Button appearance="primary" icon={<ArrowMaximize20Regular />} onClick={p.onSeeAll}>
            {strings.SeeAllAndFilter}
          </Button>
        </div>
      )}
    </div>
  );
}
