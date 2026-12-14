import * as React from 'react';
import { makeStyles, mergeClasses, tokens } from '@fluentui/react-components';

import { format } from '../services/textUtils';
import type { IStrings } from './IModernSearchProps';

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 },
  title: {
    margin: 0,
    color: tokens.colorNeutralForeground1,
    fontFamily: tokens.fontFamilyBase,
    fontWeight: tokens.fontWeightSemibold,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap'
  },
  medium: { fontSize: tokens.fontSizeBase400, lineHeight: tokens.lineHeightBase400 },
  large: { fontSize: tokens.fontSizeHero700, lineHeight: tokens.lineHeightHero700, letterSpacing: '-0.01em' },
  count: {
    color: tokens.colorNeutralForeground3,
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase200,
    fontVariantNumeric: 'tabular-nums'
  }
});

export interface IResultsHeaderProps {
  query: string;
  /** Undefined while the first page is loading. */
  total: number | undefined;
  strings: IStrings;
  size: 'medium' | 'large';
}

/** The query as the title, with the result count underneath. */
export function ResultsHeader(props: IResultsHeaderProps): React.ReactElement {
  const { query, total, strings, size } = props;
  const styles = useStyles();
  const title: string = query || strings.AllDocuments;
  const count: string =
    total === undefined
      ? strings.Loading
      : total === 1
        ? strings.ResultsSingular
        : format(strings.ResultsPlural, total.toLocaleString());
  return (
    <div className={styles.root}>
      <h2 className={mergeClasses(styles.title, size === 'large' ? styles.large : styles.medium)} title={title}>
        {title}
      </h2>
      <span className={styles.count} role="status">
        {count}
      </span>
    </div>
  );
}
