import * as React from 'react';
import { Caption1, Subtitle2, Title3, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { Search20Regular, Search24Regular } from '@fluentui/react-icons';

import { format } from '../services/textUtils';
import type { IStrings } from './IModernSearchProps';

const useStyles = makeStyles({
  root: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalM, minWidth: 0 },
  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: tokens.colorBrandBackground2,
    color: tokens.colorBrandForeground2
  },
  badgeMedium: { width: '32px', height: '32px', fontSize: '18px' },
  badgeLarge: { width: '44px', height: '44px', fontSize: '24px' },
  text: { display: 'flex', flexDirection: 'column', minWidth: 0 },
  title: { margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  count: { color: tokens.colorNeutralForeground3 }
});

export interface IResultsHeaderProps {
  query: string;
  /** Undefined while the first page is loading. */
  total: number | undefined;
  strings: IStrings;
  size: 'medium' | 'large';
}

/** Search icon, the query as the title, and the result count underneath. */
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
  const TitleText = size === 'large' ? Title3 : Subtitle2;
  return (
    <div className={styles.root}>
      <span className={mergeClasses(styles.badge, size === 'large' ? styles.badgeLarge : styles.badgeMedium)} aria-hidden="true">
        {size === 'large' ? <Search24Regular /> : <Search20Regular />}
      </span>
      <div className={styles.text}>
        <TitleText as="h2" className={styles.title} title={title}>
          {title}
        </TitleText>
        <Caption1 className={styles.count} role="status">
          {count}
        </Caption1>
      </div>
    </div>
  );
}
