import * as React from 'react';
import {
  Body1,
  Button,
  MessageBar,
  MessageBarActions,
  MessageBarBody,
  MessageBarTitle,
  Skeleton,
  SkeletonItem,
  Subtitle2,
  makeStyles,
  mergeClasses,
  tokens
} from '@fluentui/react-components';
import { ArrowClockwise20Regular, DocumentSearch24Regular } from '@fluentui/react-icons';

import type { ISearchError } from '../models/ISearchResult';
import type { IStrings } from './IModernSearchProps';

const useStyles = makeStyles({
  skeletonList: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS },
  skeletonRow: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalM, padding: tokens.spacingVerticalS },
  skeletonCard: {
    padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalL}`,
    borderRadius: tokens.borderRadiusLarge,
    backgroundColor: tokens.colorNeutralBackground1,
    boxShadow: tokens.shadow2
  },
  skeletonText: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalXS, flexGrow: 1 },
  w60: { width: '60%' },
  w40: { width: '40%' },
  w90: { width: '90%' },
  centered: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    gap: tokens.spacingVerticalS,
    padding: `${tokens.spacingVerticalXXL} ${tokens.spacingHorizontalL}`
  },
  emptyIcon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '56px',
    height: '56px',
    marginBottom: tokens.spacingVerticalS,
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: tokens.colorNeutralBackground3,
    color: tokens.colorNeutralForeground3,
    fontSize: '28px'
  },
  hint: { color: tokens.colorNeutralForeground3, maxWidth: '320px' }
});

export function LoadingView(props: { strings: IStrings; rows: number; variant: 'compact' | 'full' }): React.ReactElement {
  const styles = useStyles();
  const isFull: boolean = props.variant === 'full';
  return (
    <Skeleton className={styles.skeletonList} aria-label={props.strings.Loading} aria-busy="true">
      {Array.from({ length: props.rows }, (_, i) => (
        <div key={i} className={mergeClasses(styles.skeletonRow, isFull && styles.skeletonCard)}>
          <SkeletonItem shape="square" size={isFull ? 40 : 36} />
          <div className={styles.skeletonText}>
            <SkeletonItem size={16} className={styles.w60} />
            <SkeletonItem size={12} className={styles.w40} />
            {isFull && <SkeletonItem size={12} className={styles.w90} />}
          </div>
        </div>
      ))}
    </Skeleton>
  );
}

export function EmptyView(props: { strings: IStrings; filtered: boolean; onClearFilters?: () => void }): React.ReactElement {
  const styles = useStyles();
  const { strings, filtered, onClearFilters } = props;
  return (
    <div className={styles.centered} role="status">
      <span className={styles.emptyIcon} aria-hidden="true">
        <DocumentSearch24Regular />
      </span>
      <Subtitle2>{strings.EmptyTitle}</Subtitle2>
      <Body1 className={styles.hint}>{filtered ? strings.EmptyWithFilters : strings.EmptyNoFilters}</Body1>
      {filtered && onClearFilters && (
        <Button appearance="secondary" shape="circular" onClick={onClearFilters} style={{ marginTop: tokens.spacingVerticalS }}>
          {strings.ClearFilters}
        </Button>
      )}
    </div>
  );
}

function errorMessage(error: ISearchError, strings: IStrings): string {
  switch (error.kind) {
    case 'forbidden': return strings.ErrorForbidden;
    case 'throttled': return strings.ErrorThrottled;
    default: return strings.ErrorGeneric;
  }
}

export function ErrorView(props: { strings: IStrings; error: ISearchError; onRetry: () => void }): React.ReactElement {
  const { strings, error, onRetry } = props;
  return (
    <MessageBar intent={error.kind === 'throttled' ? 'warning' : 'error'} layout="multiline" shape="rounded">
      <MessageBarBody>
        <MessageBarTitle>{strings.ErrorTitle}</MessageBarTitle>
        {errorMessage(error, strings)}
      </MessageBarBody>
      <MessageBarActions>
        <Button size="small" icon={<ArrowClockwise20Regular />} onClick={onRetry}>
          {strings.TryAgain}
        </Button>
      </MessageBarActions>
    </MessageBar>
  );
}
