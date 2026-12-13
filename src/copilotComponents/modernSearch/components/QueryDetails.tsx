import * as React from 'react';
import { Button, Tooltip, makeStyles, tokens, useId } from '@fluentui/react-components';
import { Checkmark16Regular, ChevronDown16Regular, ChevronUp16Regular, Code16Regular, Copy16Regular } from '@fluentui/react-icons';

import type { INormalizedSearchProps } from '../models/ISearchProps';
import { describeQuery, type IQueryDescription } from '../services/SearchService';
import { copyText } from './clipboard';
import type { IStrings } from './IModernSearchProps';
import type { ISearchSettings } from '../settings/searchSettings';

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: tokens.spacingVerticalXS },
  toggle: { color: tokens.colorNeutralForeground3, paddingLeft: 0, minWidth: 0 },
  panel: {
    position: 'relative',
    boxSizing: 'border-box',
    width: '100%',
    padding: `${tokens.spacingVerticalS} 40px ${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`,
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorNeutralBackground3,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`,
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr)',
    columnGap: tokens.spacingHorizontalM,
    rowGap: '2px',
    margin: 0
  },
  term: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase300 },
  value: {
    margin: 0,
    fontFamily: tokens.fontFamilyMonospace,
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase300,
    color: tokens.colorNeutralForeground1,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere'
  },
  copy: { position: 'absolute', top: tokens.spacingVerticalXS, right: tokens.spacingHorizontalXS }
});

export interface IQueryDetailsProps {
  props: INormalizedSearchProps;
  strings: IStrings;
  settings: ISearchSettings;
}

/**
 * "Show query": the Graph entity type, KQL and sort the component built from
 * the agent's arguments, so the user can check what was actually searched.
 */
export function QueryDetails(p: IQueryDetailsProps): React.ReactElement {
  const styles = useStyles();
  const { strings } = p;
  const [open, setOpen] = React.useState<boolean>(false);
  const [copied, setCopied] = React.useState<boolean>(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const panelId: string = useId('query-details');
  const query: IQueryDescription = describeQuery(p.props, undefined, p.settings);

  const onCopy = async (): Promise<void> => {
    setCopied(await copyText(query.queryString, rootRef.current?.ownerDocument));
  };

  return (
    <div className={styles.root} ref={rootRef}>
      <Button
        className={styles.toggle}
        appearance="transparent"
        size="small"
        icon={<Code16Regular />}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpen((v) => !v);
          setCopied(false);
        }}
      >
        {open ? strings.HideQuery : strings.ShowQuery}
        {open ? <ChevronUp16Regular /> : <ChevronDown16Regular />}
      </Button>
      {open && (
        <dl className={styles.panel} id={panelId} aria-label={strings.QueryLabel}>
          <dt className={styles.term}>{strings.QueryEntity}</dt>
          <dd className={styles.value}>{query.entityType}</dd>
          {query.contentSource && (
            <>
              <dt className={styles.term}>{strings.QuerySource}</dt>
              <dd className={styles.value}>{query.contentSource}</dd>
            </>
          )}
          <dt className={styles.term}>{strings.QueryKql}</dt>
          <dd className={styles.value}>{query.queryString}</dd>
          {query.queryTemplate && (
            <>
              <dt className={styles.term}>{strings.QueryTemplate}</dt>
              <dd className={styles.value}>{query.queryTemplate}</dd>
            </>
          )}
          {query.sort && (
            <>
              <dt className={styles.term}>{strings.QuerySort}</dt>
              <dd className={styles.value}>{query.sort}</dd>
            </>
          )}
          <Tooltip content={copied ? strings.QueryCopied : strings.CopyQuery} relationship="label">
            <Button
              className={styles.copy}
              appearance="subtle"
              size="small"
              icon={copied ? <Checkmark16Regular /> : <Copy16Regular />}
              onClick={onCopy}
            />
          </Tooltip>
        </dl>
      )}
    </div>
  );
}
