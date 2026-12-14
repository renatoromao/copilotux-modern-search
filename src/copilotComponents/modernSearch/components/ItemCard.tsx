import * as React from 'react';
import { Button, Tooltip, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { Chat20Regular, DatabaseSearch20Regular, Mail20Regular, Open20Regular } from '@fluentui/react-icons';

import type { ISearchResult } from '../models/ISearchResult';
import { friendlyDate } from './dates';
import type { IHostActions, IStrings } from './IModernSearchProps';
import { rowActions, rowCompact, rowFull, rowMeta, rowSummary, rowTitle } from './sharedStyles';

const useStyles = makeStyles({
  row: {
    position: 'relative',
    display: 'flex',
    alignItems: 'flex-start',
    gap: tokens.spacingHorizontalM,
    ':hover .ms-item-actions': { opacity: 1 },
    ':focus-within .ms-item-actions': { opacity: 1 }
  },
  compact: rowCompact,
  full: { ...rowFull, gap: tokens.spacingHorizontalL },
  tile: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    boxSizing: 'border-box',
    width: '36px',
    height: '36px',
    borderRadius: tokens.borderRadiusMedium,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`,
    fontSize: '20px'
  },
  mail: { color: tokens.colorPaletteBlueForeground2 },
  teams: { color: tokens.colorPaletteLavenderForeground2 },
  external: { color: tokens.colorPaletteTealForeground2 },
  body: { display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0, flexGrow: 1 },
  title: rowTitle,
  plainTitle: { ':hover': { textDecorationLine: 'none' } },
  titleFull: { fontSize: tokens.fontSizeBase400, lineHeight: tokens.lineHeightBase400 },
  meta: rowMeta,
  summary: { ...rowSummary, '& mark': { backgroundColor: 'transparent', color: 'inherit', fontWeight: tokens.fontWeightSemibold } },
  actions: { ...rowActions, top: tokens.spacingVerticalS }
});

export interface IItemCardProps {
  result: ISearchResult;
  strings: IStrings;
  locale: string;
  host: IHostActions;
  variant: 'compact' | 'full';
}

/** An Outlook message, a Teams message or a Graph connector item. */
export function ItemCard(p: IItemCardProps): React.ReactElement {
  const { result, strings, host } = p;
  const styles = useStyles();
  const isFull: boolean = p.variant === 'full';
  const kindClass: string =
    result.kind === 'external' ? styles.external : result.messageSource === 'teams' ? styles.teams : styles.mail;
  const icon: React.ReactElement =
    result.kind === 'external' ? <DatabaseSearch20Regular /> : result.messageSource === 'teams' ? <Chat20Regular /> : <Mail20Regular />;
  const source: string | undefined =
    result.kind === 'external' ? result.sourceLabel : result.messageSource === 'teams' ? strings.VerticalChat : undefined;
  const meta: string = [source, result.author, friendlyDate(result.modified, p.locale)].filter(Boolean).join(' · ');
  const canOpen: boolean = !!result.webUrl;
  const open = (event?: React.MouseEvent): void => {
    event?.preventDefault();
    host.openLink(result.webUrl).catch(() => undefined);
  };

  return (
    <div className={mergeClasses(styles.row, isFull ? styles.full : styles.compact)} role="listitem" aria-label={result.title}>
      <span className={mergeClasses(styles.tile, kindClass)} aria-hidden="true">
        {icon}
      </span>
      <div className={styles.body}>
        {canOpen ? (
          <a href={result.webUrl} onClick={open} className={mergeClasses(styles.title, isFull && styles.titleFull)} title={result.title}>
            {result.title || strings.NoSubject}
          </a>
        ) : (
          <span className={mergeClasses(styles.title, styles.plainTitle, isFull && styles.titleFull)}>{result.title || strings.NoSubject}</span>
        )}
        {meta && <span className={styles.meta}>{meta}</span>}
        {result.summaryHtml ? (
          // summaryHtml is escaped; its only tags are <mark> (textUtils.summaryToHtml)
          <span className={styles.summary} dangerouslySetInnerHTML={{ __html: result.summaryHtml }} />
        ) : (
          result.description && <span className={styles.summary}>{result.description}</span>
        )}
      </div>
      {canOpen && (
        <div className={mergeClasses('ms-item-actions', styles.actions)}>
          <Tooltip content={strings.Open} relationship="label" withArrow>
            <Button appearance="subtle" size="small" icon={<Open20Regular />} onClick={() => open()} />
          </Tooltip>
        </div>
      )}
    </div>
  );
}
