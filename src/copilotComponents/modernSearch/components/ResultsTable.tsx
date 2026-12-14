import * as React from 'react';
import {
  Button,
  Table,
  TableBody,
  TableCell,
  TableCellLayout,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Tooltip,
  makeStyles,
  tokens
} from '@fluentui/react-components';
import { Eye20Regular, Link20Regular, Open20Regular, Sparkle20Regular } from '@fluentui/react-icons';

import type { SortBy } from '../models/ISearchProps';
import type { ISearchResult } from '../models/ISearchResult';
import { format } from '../services/textUtils';
import { copyText } from './clipboard';
import { friendlyDate } from './dates';
import { FileTypeIcon } from './FileTypeIcon';
import type { IHostActions, IStrings } from './IModernSearchProps';

const useStyles = makeStyles({
  wrapper: {
    borderRadius: tokens.borderRadiusLarge,
    backgroundColor: tokens.colorNeutralBackground1,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`,
    overflowX: 'auto'
  },
  table: { minWidth: '640px' },
  headerCell: { fontWeight: tokens.fontWeightSemibold, color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200 },
  nameCol: { width: '42%' },
  siteCol: { width: '17%' },
  byCol: { width: '15%' },
  dateCol: { width: '16%' },
  actionsCol: { width: '112px' },
  row: { ':hover .ms-row-actions': { opacity: 1 }, ':focus-within .ms-row-actions': { opacity: 1 } },
  name: {
    color: tokens.colorNeutralForeground1,
    fontWeight: tokens.fontWeightSemibold,
    textDecorationLine: 'none',
    ':hover': { textDecorationLine: 'underline', textUnderlineOffset: '2px' }
  },
  ellipsis: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' },
  muted: { color: tokens.colorNeutralForeground3, fontVariantNumeric: 'tabular-nums' },
  actions: {
    display: 'flex',
    gap: '2px',
    justifyContent: 'flex-end',
    opacity: 0,
    transitionProperty: 'opacity',
    transitionDuration: tokens.durationFaster,
    '@media (hover: none)': { opacity: 1 }
  }
});

export interface IResultsTableProps {
  results: ISearchResult[];
  sortBy: SortBy;
  onSortChange: (sortBy: SortBy) => void;
  onPreview: (result: ISearchResult) => void;
  host: IHostActions;
  strings: IStrings;
  locale: string;
}

/** Details-list layout for documents: name, site, modified by, modified, actions. */
export function ResultsTable(p: IResultsTableProps): React.ReactElement {
  const styles = useStyles();
  const { strings, host } = p;
  const rootRef = React.useRef<HTMLDivElement>(null);
  const [copiedId, setCopiedId] = React.useState<string>('');

  const open = (result: ISearchResult, event?: React.MouseEvent): void => {
    event?.preventDefault();
    host.openLink(result.webUrl).catch(() => undefined);
  };

  const copy = async (result: ISearchResult): Promise<void> => {
    if (await copyText(result.webUrl, rootRef.current?.ownerDocument)) {
      setCopiedId(result.id);
      window.setTimeout(() => setCopiedId(''), 2000);
    }
  };

  const modifiedSort: 'descending' | undefined = p.sortBy === 'modified' ? 'descending' : undefined;

  return (
    <div className={styles.wrapper} ref={rootRef}>
      <Table className={styles.table} size="medium" aria-label={strings.ResultListLabel} sortable>
        <TableHeader>
          <TableRow>
            <TableHeaderCell className={`${styles.nameCol} ${styles.headerCell}`}>{strings.ColumnName}</TableHeaderCell>
            <TableHeaderCell className={`${styles.siteCol} ${styles.headerCell}`}>{strings.ColumnSite}</TableHeaderCell>
            <TableHeaderCell className={`${styles.byCol} ${styles.headerCell}`}>{strings.ColumnModifiedBy}</TableHeaderCell>
            <TableHeaderCell
              className={`${styles.dateCol} ${styles.headerCell}`}
              sortDirection={modifiedSort}
              onClick={() => p.onSortChange(p.sortBy === 'modified' ? 'relevance' : 'modified')}
            >
              {strings.ColumnModified}
            </TableHeaderCell>
            <TableHeaderCell className={styles.actionsCol} aria-label={strings.ColumnActions} />
          </TableRow>
        </TableHeader>
        <TableBody>
          {p.results.map((r) => (
            <TableRow key={r.id} className={styles.row}>
              <TableCell>
                <TableCellLayout truncate media={<FileTypeIcon fileType={r.fileType} variant="bare" />}>
                  <a href={r.webUrl} onClick={(e) => open(r, e)} className={`${styles.name} ${styles.ellipsis}`} title={r.name}>
                    {r.title}
                  </a>
                </TableCellLayout>
              </TableCell>
              <TableCell>
                <span className={styles.ellipsis} title={r.siteName}>{r.siteName}</span>
              </TableCell>
              <TableCell>
                <span className={`${styles.ellipsis} ${styles.muted}`} title={r.author}>{r.author}</span>
              </TableCell>
              <TableCell>
                <span className={`${styles.ellipsis} ${styles.muted}`}>{friendlyDate(r.modified, p.locale)}</span>
              </TableCell>
              <TableCell>
                <div className={`ms-row-actions ${styles.actions}`}>
                  {r.driveId && r.itemId && (
                    <Tooltip content={strings.Preview} relationship="label" withArrow>
                      <Button appearance="subtle" size="small" icon={<Eye20Regular />} onClick={() => p.onPreview(r)} />
                    </Tooltip>
                  )}
                  <Tooltip content={strings.Open} relationship="label" withArrow>
                    <Button appearance="subtle" size="small" icon={<Open20Regular />} onClick={() => open(r)} />
                  </Tooltip>
                  <Tooltip content={copiedId === r.id ? strings.LinkCopied : strings.CopyLink} relationship="label" withArrow>
                    <Button appearance="subtle" size="small" icon={<Link20Regular />} onClick={() => copy(r)} />
                  </Tooltip>
                  <Tooltip content={strings.Summarize} relationship="label" withArrow>
                    <Button
                      appearance="subtle"
                      size="small"
                      icon={<Sparkle20Regular />}
                      onClick={() => host.sendFollowUp(format(strings.SummarizePrompt, r.name || r.title, r.webUrl)).catch(() => false)}
                    />
                  </Tooltip>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
