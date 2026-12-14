import * as React from 'react';
import { Button, Tooltip, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { Eye20Regular, Open20Regular } from '@fluentui/react-icons';

import type { ISearchResult } from '../models/ISearchResult';
import { format } from '../services/textUtils';
import { friendlyDate } from './dates';
import { FileTypeIcon } from './FileTypeIcon';
import type { IHostActions, IStrings } from './IModernSearchProps';

const useStyles = makeStyles({
  tile: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    borderRadius: tokens.borderRadiusLarge,
    backgroundColor: tokens.colorNeutralBackground1,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`,
    transitionProperty: 'border-color',
    transitionDuration: tokens.durationFaster,
    ':hover': { border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke1Hover}` },
    ':hover .ms-tile-actions': { opacity: 1 },
    ':focus-within .ms-tile-actions': { opacity: 1 }
  },
  cover: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    aspectRatio: '16 / 10',
    backgroundColor: tokens.colorNeutralBackground2,
    borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`
  },
  image: { width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top' },
  body: { display: 'flex', flexDirection: 'column', gap: '2px', padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM} ${tokens.spacingVerticalM}`, minWidth: 0 },
  titleRow: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalS, minWidth: 0 },
  title: {
    color: tokens.colorNeutralForeground1,
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase300,
    fontWeight: tokens.fontWeightSemibold,
    textDecorationLine: 'none',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    outlineStyle: 'none',
    ':hover': { textDecorationLine: 'underline', textUnderlineOffset: '2px' },
    '::after': { content: '""', position: 'absolute', inset: 0, borderRadius: tokens.borderRadiusLarge },
    ':focus-visible::after': { outline: `${tokens.strokeWidthThick} solid ${tokens.colorStrokeFocus2}` }
  },
  meta: {
    color: tokens.colorNeutralForeground3,
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase200,
    fontVariantNumeric: 'tabular-nums',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap'
  },
  actions: {
    position: 'absolute',
    zIndex: 1,
    top: tokens.spacingVerticalS,
    right: tokens.spacingHorizontalS,
    display: 'flex',
    gap: '2px',
    padding: '2px',
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorNeutralBackground1,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`,
    boxShadow: tokens.shadow2,
    opacity: 0,
    transitionProperty: 'opacity',
    transitionDuration: tokens.durationFaster,
    '@media (hover: none)': { opacity: 1 }
  }
});

export interface IResultTileProps {
  result: ISearchResult;
  thumbnailUrl?: string;
  strings: IStrings;
  locale: string;
  host: IHostActions;
  onPreview?: (result: ISearchResult) => void;
}

/** A document as a card with a large thumbnail (the "cards" layout). */
export function ResultTile(p: IResultTileProps): React.ReactElement {
  const { result, strings, host } = p;
  const styles = useStyles();
  const meta: string[] = [result.siteName, friendlyDate(result.modified, p.locale)].filter((v): v is string => !!v);
  const open = (event?: React.MouseEvent): void => {
    event?.preventDefault();
    host.openLink(result.webUrl).catch(() => undefined);
  };

  return (
    <div className={styles.tile} role="listitem" aria-label={format(strings.ResultAriaLabel, result.title, meta.join(', '))}>
      <div className={styles.cover}>
        {p.thumbnailUrl ? (
          <img className={styles.image} src={p.thumbnailUrl} alt="" loading="lazy" />
        ) : (
          <FileTypeIcon fileType={result.fileType} size="large" />
        )}
      </div>
      <div className={styles.body}>
        <div className={styles.titleRow}>
          <FileTypeIcon fileType={result.fileType} variant="bare" />
          <a href={result.webUrl} onClick={open} className={styles.title} title={result.name}>
            {result.title}
          </a>
        </div>
        {meta.length > 0 && <span className={styles.meta}>{meta.join(' · ')}</span>}
        {result.author && <span className={styles.meta}>{result.author}</span>}
      </div>
      <div className={mergeClasses('ms-tile-actions', styles.actions)}>
        {p.onPreview && result.driveId && (
          <Tooltip content={strings.Preview} relationship="label" withArrow>
            <Button appearance="subtle" size="small" icon={<Eye20Regular />} onClick={() => p.onPreview?.(result)} />
          </Tooltip>
        )}
        <Tooltip content={strings.Open} relationship="label" withArrow>
          <Button appearance="subtle" size="small" icon={<Open20Regular />} onClick={() => open()} />
        </Tooltip>
      </div>
    </div>
  );
}
