import * as React from 'react';
import {
  Dropdown,
  Option,
  ProgressBar,
  ToggleButton,
  Tooltip,
  makeStyles,
  mergeClasses,
  tokens,
  useId
} from '@fluentui/react-components';
import { ArrowSort20Regular, Filter20Regular, Grid20Regular, Table20Regular, TextBulletListLtr20Regular } from '@fluentui/react-icons';

import { SORT_OPTIONS, type INormalizedSearchProps, type Layout, type SortBy, type Vertical } from '../models/ISearchProps';
import type { IPromotedResult, ISearchResponse, ISearchResult } from '../models/ISearchResult';
import type { SearchService } from '../services/SearchService';
import { isDocumentLike, verticalSpec } from '../services/verticals';
import type { ISearchSettings } from '../settings/searchSettings';
import { ActiveFilters } from './ActiveFilters';
import { AuthorMatches } from './AuthorMatches';
import { QueryDetails } from './QueryDetails';
import { clearFilters, emptyTitle, hasFilters, removeFilter, sortLabel, verticalLabel } from './filterLabels';
import type { IHostActions, IStrings } from './IModernSearchProps';
import { ItemCard } from './ItemCard';
import { Pager } from './Pager';
import { PersonCard } from './PersonCard';
import { PreviewDrawer } from './PreviewDrawer';
import { RefinerPanel } from './RefinerPanel';
import { ResultCard } from './ResultCard';
import { ResultsHeader } from './ResultsHeader';
import { ResultsTable } from './ResultsTable';
import { ResultTile } from './ResultTile';
import { PromotedResults, SpellingSuggestion } from './SearchAssist';
import { SiteCard } from './SiteCard';
import { EmptyView, ErrorView, LoadingView } from './StatusViews';
import type { SearchState } from './useSearch';
import { useThumbnails, useVerticalCounts } from './useSearchExtras';
import { VerticalTabs } from './VerticalTabs';
import { dividedList } from './sharedStyles';

export const FULLSCREEN_PAGE_SIZE: number = 10;
export const PEOPLE_PAGE_SIZE: number = 12;

const useStyles = makeStyles({
  root: {
    flexGrow: 1,
    minHeight: '100%',
    boxSizing: 'border-box',
    backgroundColor: tokens.colorNeutralBackground1,
    // The host frame, not the browser window, decides the width: lay out by container.
    containerType: 'inline-size',
    containerName: 'ms-fullscreen'
  },
  inner: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXL,
    maxWidth: '1180px',
    margin: '0 auto',
    padding: `${tokens.spacingVerticalXXL} ${tokens.spacingHorizontalXXL}`,
    '@container ms-fullscreen (max-width: 640px)': { padding: tokens.spacingHorizontalM }
  },
  top: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM },
  toolbar: {
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: tokens.spacingHorizontalM
  },
  controls: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: tokens.spacingHorizontalS },
  segmented: {
    display: 'inline-flex',
    padding: '2px',
    gap: '2px',
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorNeutralBackground3
  },
  segment: { minWidth: '28px', color: tokens.colorNeutralForeground3 },
  segmentOn: {
    color: tokens.colorNeutralForeground1,
    backgroundColor: tokens.colorNeutralBackground1,
    boxShadow: tokens.shadow2,
    ':hover': { backgroundColor: tokens.colorNeutralBackground1, color: tokens.colorNeutralForeground1 }
  },
  sort: { minWidth: '160px' },
  tabsRow: {
    // Many verticals: scroll sideways instead of overflowing the frame.
    overflowX: 'auto',
    scrollbarWidth: 'thin',
    borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`,
    marginLeft: `calc(${tokens.spacingHorizontalS} * -1)`
  },
  layout: {
    display: 'grid',
    gridTemplateColumns: '232px minmax(0, 1fr)',
    columnGap: tokens.spacingHorizontalXXXL,
    rowGap: tokens.spacingVerticalXL,
    alignItems: 'start',
    '@container ms-fullscreen (max-width: 760px)': { gridTemplateColumns: 'minmax(0, 1fr)' }
  },
  layoutNoPanel: { gridTemplateColumns: 'minmax(0, 1fr)' },
  panelSticky: {
    position: 'sticky',
    top: tokens.spacingVerticalL,
    '@container ms-fullscreen (max-width: 760px)': { position: 'static' }
  },
  results: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM, minWidth: 0 },
  progress: { height: '2px', marginBottom: '-2px' },
  progressHidden: { visibility: 'hidden' },
  list: {
    ...dividedList,
    // Pull the hover background out to the column edge while the text stays aligned.
    margin: `0 calc(${tokens.spacingHorizontalS} * -1)`,
    transitionProperty: 'opacity',
    transitionDuration: tokens.durationNormal
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(208px, 1fr))',
    gap: tokens.spacingHorizontalL,
    transitionProperty: 'opacity',
    transitionDuration: tokens.durationNormal
  },
  loading: { opacity: 0.5 },
  emptyCard: {
    borderRadius: tokens.borderRadiusLarge,
    border: `${tokens.strokeWidthThin} dashed ${tokens.colorNeutralStroke2}`
  }
});

export interface IFullScreenSearchProps {
  props: INormalizedSearchProps;
  onChange: (next: INormalizedSearchProps) => void;
  page: number;
  onPageChange: (page: number) => void;
  state: SearchState;
  onRetry: () => void;
  authorMatches: ISearchResult[];
  onPickAuthor: (person: ISearchResult) => void;
  promoted: IPromotedResult[];
  service: SearchService;
  settings: ISearchSettings;
  host: IHostActions;
  strings: IStrings;
  locale: string;
}

export function pageSizeFor(vertical: Vertical): number {
  return vertical === 'people' ? PEOPLE_PAGE_SIZE : FULLSCREEN_PAGE_SIZE;
}

export function FullScreenSearch(p: IFullScreenSearchProps): React.ReactElement {
  const styles = useStyles();
  const { props, state, strings, service } = p;
  const [showFilters, setShowFilters] = React.useState<boolean>(true);
  const [previewing, setPreviewing] = React.useState<ISearchResult | undefined>(undefined);
  const resultsRef = React.useRef<HTMLDivElement>(null);
  const sortId: string = useId('sort');
  const panelId: string = useId('refiners');

  const { settings } = p;
  const isDocuments: boolean = isDocumentLike(props.vertical);
  const isTable: boolean = isDocuments && props.layout === 'table';
  const isCards: boolean = isDocuments && props.layout === 'cards';
  const resultKind: ISearchResult['kind'] = verticalSpec(props.vertical, settings)?.resultKind ?? 'document';

  // Keep the last good response while loading, so refiners and counts stay put.
  const lastData = React.useRef<ISearchResponse | undefined>(undefined);
  if (state.status === 'success') {
    lastData.current = state.data;
  }
  const data: ISearchResponse | undefined =
    state.status === 'success' ? state.data : state.status === 'loading' ? state.data ?? lastData.current : undefined;
  const isLoading: boolean = state.status === 'loading';
  // Results from another vertical (kept while switching tabs) must not be rendered with this vertical's cards.
  const results: ISearchResult[] = (data?.results ?? []).filter((r) => r.kind === resultKind);

  const counts = useVerticalCounts(service, props, true);
  const thumbnails: Record<string, string> = useThumbnails(service, isDocuments && !isTable ? results : undefined, isDocuments && !isTable);

  const changePage = (page: number): void => {
    p.onPageChange(page);
    resultsRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };

  const setLayout = (layout: Layout): void => p.onChange({ ...props, layout });

  let content: React.ReactNode;
  if (state.status === 'error') {
    content = <ErrorView strings={strings} error={state.error} onRetry={p.onRetry} />;
  } else if (!data || (isLoading && results.length === 0)) {
    content = <LoadingView strings={strings} rows={5} variant="full" />;
  } else if (results.length === 0 && !isLoading) {
    const title: string = emptyTitle(props.vertical, strings);
    content = (
      <div className={styles.emptyCard}>
        <EmptyView strings={{ ...strings, EmptyTitle: title }} filtered={hasFilters(props)} onClearFilters={() => p.onChange(clearFilters(props))} />
      </div>
    );
  } else {
    let items: React.ReactNode;
    if (props.vertical === 'people') {
      items = (
        <div className={mergeClasses(styles.grid, isLoading && styles.loading)} role="list" aria-label={strings.ResultListLabel} aria-busy={isLoading}>
          {results.map((r) => (
            <PersonCard key={r.id} result={r} strings={strings} host={p.host} variant="full" />
          ))}
        </div>
      );
    } else if (props.vertical === 'sites') {
      items = (
        <div className={mergeClasses(styles.list, isLoading && styles.loading)} role="list" aria-label={strings.ResultListLabel} aria-busy={isLoading}>
          {results.map((r) => (
            <SiteCard key={r.id} result={r} strings={strings} locale={p.locale} host={p.host} variant="full" />
          ))}
        </div>
      );
    } else if (resultKind === 'message' || resultKind === 'external') {
      items = (
        <div className={mergeClasses(styles.list, isLoading && styles.loading)} role="list" aria-label={strings.ResultListLabel} aria-busy={isLoading}>
          {results.map((r) => (
            <ItemCard key={r.id} result={r} strings={strings} locale={p.locale} host={p.host} variant="full" />
          ))}
        </div>
      );
    } else if (isCards) {
      items = (
        <div className={mergeClasses(styles.grid, isLoading && styles.loading)} role="list" aria-label={strings.ResultListLabel} aria-busy={isLoading}>
          {results.map((r) => (
            <ResultTile
              key={r.id}
              result={r}
              thumbnailUrl={thumbnails[r.id]}
              strings={strings}
              locale={p.locale}
              host={p.host}
              onPreview={setPreviewing}
            />
          ))}
        </div>
      );
    } else if (isTable) {
      items = (
        <div className={isLoading ? styles.loading : undefined}>
          <ResultsTable
            results={results}
            sortBy={props.sortBy}
            onSortChange={(sortBy) => p.onChange({ ...props, sortBy })}
            onPreview={setPreviewing}
            host={p.host}
            strings={strings}
            locale={p.locale}
          />
        </div>
      );
    } else {
      items = (
        <div className={mergeClasses(styles.list, isLoading && styles.loading)} role="list" aria-label={strings.ResultListLabel} aria-busy={isLoading}>
          {results.map((r) => (
            <ResultCard
              key={r.id}
              result={r}
              strings={strings}
              locale={p.locale}
              host={p.host}
              variant="full"
              thumbnailUrl={thumbnails[r.id]}
              onPreview={setPreviewing}
            />
          ))}
        </div>
      );
    }
    content = (
      <>
        {items}
        <Pager
          page={p.page}
          pageSize={pageSizeFor(props.vertical)}
          total={data.total}
          moreResultsAvailable={data.moreResultsAvailable}
          onChange={changePage}
          strings={strings}
        />
      </>
    );
  }

  const panelVisible: boolean = isDocuments && showFilters;

  return (
    <div className={styles.root}>
      <div className={styles.inner}>
        <div className={styles.top}>
          <div className={styles.toolbar}>
            <ResultsHeader query={props.query || (props.vertical === 'documents' ? '' : verticalLabel(props.vertical, strings, settings))} total={state.status === 'success' || results.length > 0 ? data?.total : undefined} strings={strings} size="large" />
            {isDocuments && (
              <div className={styles.controls}>
                <div className={styles.segmented} role="radiogroup" aria-label={strings.LayoutLabel}>
                  <Tooltip content={strings.LayoutList} relationship="label" withArrow>
                    <ToggleButton
                      className={mergeClasses(styles.segment, props.layout === 'list' && styles.segmentOn)}
                      appearance="subtle"
                      size="small"
                      role="radio"
                      aria-checked={props.layout === 'list'}
                      checked={props.layout === 'list'}
                      icon={<TextBulletListLtr20Regular />}
                      onClick={() => setLayout('list')}
                    />
                  </Tooltip>
                  <Tooltip content={strings.LayoutCards} relationship="label" withArrow>
                    <ToggleButton
                      className={mergeClasses(styles.segment, props.layout === 'cards' && styles.segmentOn)}
                      appearance="subtle"
                      size="small"
                      role="radio"
                      aria-checked={props.layout === 'cards'}
                      checked={props.layout === 'cards'}
                      icon={<Grid20Regular />}
                      onClick={() => setLayout('cards')}
                    />
                  </Tooltip>
                  <Tooltip content={strings.LayoutTable} relationship="label" withArrow>
                    <ToggleButton
                      className={mergeClasses(styles.segment, props.layout === 'table' && styles.segmentOn)}
                      appearance="subtle"
                      size="small"
                      role="radio"
                      aria-checked={props.layout === 'table'}
                      checked={props.layout === 'table'}
                      icon={<Table20Regular />}
                      onClick={() => setLayout('table')}
                    />
                  </Tooltip>
                </div>
                <ToggleButton
                  appearance="subtle"
                  icon={<Filter20Regular />}
                  checked={showFilters}
                  aria-expanded={showFilters}
                  aria-controls={panelId}
                  onClick={() => setShowFilters((v) => !v)}
                >
                  {showFilters ? strings.HideFilters : strings.ShowFilters}
                </ToggleButton>
                <Dropdown
                  id={sortId}
                  className={styles.sort}
                  appearance="outline"
                  aria-label={strings.SortLabel}
                  expandIcon={<ArrowSort20Regular />}
                  value={sortLabel(props.sortBy, strings)}
                  selectedOptions={[props.sortBy]}
                  onOptionSelect={(_e, d) => d.optionValue && p.onChange({ ...props, sortBy: d.optionValue as SortBy })}
                >
                  {SORT_OPTIONS.map((s) => (
                    <Option key={s} value={s}>
                      {sortLabel(s, strings)}
                    </Option>
                  ))}
                </Dropdown>
              </div>
            )}
          </div>
          <div className={styles.tabsRow}>
            <VerticalTabs value={props.vertical} counts={counts} onChange={(vertical) => p.onChange({ ...props, vertical })} strings={strings} settings={settings} />
          </div>
          <ActiveFilters
            props={props}
            strings={strings}
            locale={p.locale}
            settings={settings}
            onRemove={(key) => p.onChange(removeFilter(props, key))}
            onClearAll={() => p.onChange(clearFilters(props))}
          />
          <QueryDetails props={props} strings={strings} settings={settings} />
          <AuthorMatches author={props.author} matches={p.authorMatches} onPick={p.onPickAuthor} strings={strings} />
        </div>

        <div className={mergeClasses(styles.layout, !panelVisible && styles.layoutNoPanel)}>
          {panelVisible && (
            <div className={styles.panelSticky}>
              <RefinerPanel id={panelId} props={props} refiners={data?.refiners ?? []} onChange={p.onChange} strings={strings} settings={settings} />
            </div>
          )}
          <div className={styles.results} ref={resultsRef}>
            <ProgressBar
              className={mergeClasses(styles.progress, !(isLoading && data) && styles.progressHidden)}
              thickness="medium"
              shape="square"
              aria-hidden="true"
            />
            <SpellingSuggestion suggestion={data?.suggestion} onApply={(query) => p.onChange({ ...props, query })} strings={strings} />
            {p.page === 0 && <PromotedResults results={p.promoted} host={p.host} strings={strings} />}
            {content}
          </div>
        </div>
      </div>

      <PreviewDrawer
        result={previewing}
        thumbnailUrl={previewing ? thumbnails[previewing.id] : undefined}
        onClose={() => setPreviewing(undefined)}
        service={service}
        host={p.host}
        strings={strings}
        locale={p.locale}
      />
    </div>
  );
}
