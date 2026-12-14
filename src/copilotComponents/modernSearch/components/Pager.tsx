import * as React from 'react';
import { Button, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { ChevronLeft20Regular, ChevronRight20Regular } from '@fluentui/react-icons';

import { format } from '../services/textUtils';
import type { IStrings } from './IModernSearchProps';

const useStyles = makeStyles({
  pager: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.spacingHorizontalXS,
    paddingTop: tokens.spacingVerticalS
  },
  page: { minWidth: '32px', fontVariantNumeric: 'tabular-nums', fontWeight: tokens.fontWeightRegular, color: tokens.colorNeutralForeground2 },
  current: {
    pointerEvents: 'none',
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
    backgroundColor: tokens.colorSubtleBackgroundSelected
  },
  gap: { color: tokens.colorNeutralForeground3, padding: `0 ${tokens.spacingHorizontalXS}` }
});

export interface IPagerProps {
  /** Zero-based page index. */
  page: number;
  pageSize: number;
  total: number;
  moreResultsAvailable: boolean;
  onChange: (page: number) => void;
  strings: IStrings;
}

/** Page numbers to show: first, last, and neighbours of the current page. */
export function visiblePages(current: number, count: number): Array<number | 'gap'> {
  const pages: Set<number> = new Set([0, count - 1, current - 1, current, current + 1]);
  const sorted: number[] = Array.from(pages).filter((n) => n >= 0 && n < count).sort((a, b) => a - b);
  const out: Array<number | 'gap'> = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) {
      out.push('gap');
    }
    out.push(n);
  });
  return out;
}

export function Pager(p: IPagerProps): React.ReactElement {
  const styles = useStyles();
  const pageCount: number = Math.max(p.page + 1, Math.ceil(p.total / p.pageSize));
  const hasNext: boolean = p.moreResultsAvailable || p.page + 1 < pageCount;
  if (p.page === 0 && !hasNext) {
    return <></>;
  }
  return (
    <nav className={styles.pager} aria-label={p.strings.PagerLabel}>
      <Button
        appearance="subtle"
        icon={<ChevronLeft20Regular />}
        disabled={p.page === 0}
        aria-label={p.strings.PagerPrevious}
        onClick={() => p.onChange(p.page - 1)}
      />
      {visiblePages(p.page, pageCount).map((n, i) =>
        n === 'gap' ? (
          <span key={`gap-${i}`} className={styles.gap} aria-hidden="true">…</span>
        ) : (
          <Button
            key={n}
            className={mergeClasses(styles.page, n === p.page && styles.current)}
            appearance="subtle"
            aria-current={n === p.page ? 'page' : undefined}
            aria-label={format(p.strings.PagerStatus, n + 1, pageCount)}
            onClick={() => p.onChange(n)}
          >
            {n + 1}
          </Button>
        )
      )}
      <Button
        appearance="subtle"
        icon={<ChevronRight20Regular />}
        disabled={!hasNext}
        aria-label={p.strings.PagerNext}
        onClick={() => p.onChange(p.page + 1)}
      />
    </nav>
  );
}
