import * as React from 'react';
import { Button, Tooltip, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { Checkmark20Regular, Eye20Regular, Link20Regular, Open20Regular, Sparkle20Regular } from '@fluentui/react-icons';

import type { ISearchResult } from '../models/ISearchResult';
import { format } from '../services/textUtils';
import { copyText } from './clipboard';
import { friendlyDate } from './dates';
import { FileTypeIcon } from './FileTypeIcon';
import type { IHostActions, IStrings } from './IModernSearchProps';

const useStyles = makeStyles({
  row: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalM,
    borderRadius: tokens.borderRadiusLarge,
    transitionProperty: 'background-color, border-color',
    transitionDuration: tokens.durationFaster,
    ':hover .ms-actions': { opacity: 1 },
    ':focus-within .ms-actions': { opacity: 1 }
  },
  compact: {
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalS}`,
    ':hover': { backgroundColor: tokens.colorSubtleBackgroundHover }
  },
  full: {
    alignItems: 'flex-start',
    padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalL}`,
    backgroundColor: tokens.colorNeutralBackground1,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`,
    ':hover': { border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke1Hover}`, backgroundColor: tokens.colorNeutralBackground1Hover }
  },
  body: { display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0, flexGrow: 1 },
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
    ':hover': { textDecorationLine: 'underline', color: tokens.colorBrandForeground1 },
    // Stretch the link over the whole row so the row is clickable.
    '::after': { content: '""', position: 'absolute', inset: 0, borderRadius: tokens.borderRadiusLarge },
    ':focus-visible::after': { outline: `${tokens.strokeWidthThick} solid ${tokens.colorStrokeFocus2}` }
  },
  titleFull: {
    fontSize: tokens.fontSizeBase400,
    lineHeight: tokens.lineHeightBase400,
    whiteSpace: 'normal',
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical'
  },
  meta: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: tokens.spacingHorizontalXS,
    color: tokens.colorNeutralForeground3,
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase200,
    minWidth: 0
  },
  site: { color: tokens.colorNeutralForeground2, fontWeight: tokens.fontWeightSemibold },
  dot: { color: tokens.colorNeutralForeground4 },
  summary: {
    marginTop: tokens.spacingVerticalXS,
    color: tokens.colorNeutralForeground2,
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase300,
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
    '& mark': {
      backgroundColor: 'transparent',
      color: tokens.colorNeutralForeground1,
      fontWeight: tokens.fontWeightSemibold,
      boxShadow: `inset 0 -0.45em 0 ${tokens.colorBrandBackground2}`
    }
  },
  // Floating toolbar over the row's right edge: it takes no width from the text.
  actions: {
    position: 'absolute',
    zIndex: 1,
    right: tokens.spacingHorizontalS,
    top: '50%',
    transform: 'translateY(-50%)',
    display: 'flex',
    gap: '2px',
    padding: '2px',
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorNeutralBackground1,
    boxShadow: tokens.shadow4,
    opacity: 0,
    transitionProperty: 'opacity',
    transitionDuration: tokens.durationFaster,
    '@media (hover: none)': { opacity: 1 }
  },
  actionsTop: { top: tokens.spacingVerticalM, transform: 'none' },
  thumb: {
    flexShrink: 0,
    width: '88px',
    height: '64px',
    objectFit: 'cover',
    objectPosition: 'top',
    borderRadius: tokens.borderRadiusMedium,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: tokens.colorNeutralBackground3
  },
  actionsVisible: { opacity: 1 },
  srOnly: { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }
});

export interface IResultCardProps {
  result: ISearchResult;
  strings: IStrings;
  locale: string;
  host: IHostActions;
  variant: 'compact' | 'full';
  /** Document thumbnail (full variant only). */
  thumbnailUrl?: string;
  /** Shows the Preview action when set. */
  onPreview?: (result: ISearchResult) => void;
}

type CopyStatus = 'idle' | 'copied' | 'failed';

export function ResultCard(props: IResultCardProps): React.ReactElement {
  const { result, strings, locale, host, variant } = props;
  const styles = useStyles();
  const rootRef = React.useRef<HTMLDivElement>(null);
  const [copyStatus, setCopyStatus] = React.useState<CopyStatus>('idle');
  const isFull: boolean = variant === 'full';

  React.useEffect(() => {
    if (copyStatus === 'idle') {
      return undefined;
    }
    const timer: number = window.setTimeout(() => setCopyStatus('idle'), 2000);
    return () => window.clearTimeout(timer);
  }, [copyStatus]);

  const date: string | undefined = friendlyDate(result.modified, locale);
  const meta: string[] = [result.siteName, result.author, date].filter((v): v is string => !!v);

  const open = (event?: React.MouseEvent): void => {
    event?.preventDefault();
    host.openLink(result.webUrl).catch(() => undefined);
  };

  const copy = async (): Promise<void> => {
    const ok: boolean = await copyText(result.webUrl, rootRef.current?.ownerDocument);
    setCopyStatus(ok ? 'copied' : 'failed');
  };

  const summarize = (): void => {
    host.sendFollowUp(format(strings.SummarizePrompt, result.name || result.title, result.webUrl)).catch(() => false);
  };

  const copyLabel: string =
    copyStatus === 'copied' ? strings.LinkCopied : copyStatus === 'failed' ? strings.CopyFailed : strings.CopyLink;

  return (
    <div
      ref={rootRef}
      className={mergeClasses(styles.row, isFull ? styles.full : styles.compact)}
      role="listitem"
      aria-label={format(strings.ResultAriaLabel, result.title, meta.join(', '))}
    >
      {isFull && props.thumbnailUrl ? (
        <img className={styles.thumb} src={props.thumbnailUrl} alt="" loading="lazy" />
      ) : (
        <FileTypeIcon fileType={result.fileType} size={isFull ? 'large' : 'medium'} />
      )}
      <div className={styles.body}>
        <a
          href={result.webUrl}
          onClick={open}
          className={mergeClasses(styles.title, isFull && styles.titleFull)}
          title={result.name}
        >
          {result.title}
        </a>
        {meta.length > 0 && (
          <div className={styles.meta}>
            {meta.map((value, i) => (
              <React.Fragment key={i}>
                {i > 0 && <span className={styles.dot} aria-hidden="true">·</span>}
                <span className={i === 0 && result.siteName ? styles.site : undefined}>{value}</span>
              </React.Fragment>
            ))}
          </div>
        )}
        {isFull && result.summaryHtml && (
          // summaryHtml is fully escaped except <mark>; see summaryToHtml().
          <span className={styles.summary} dangerouslySetInnerHTML={{ __html: result.summaryHtml }} />
        )}
      </div>
      <div className={mergeClasses('ms-actions', styles.actions, isFull && styles.actionsTop, copyStatus !== 'idle' && styles.actionsVisible)}>
        {props.onPreview && result.driveId && result.itemId && (
          <Tooltip content={strings.Preview} relationship="label" withArrow>
            <Button appearance="subtle" size="small" icon={<Eye20Regular />} onClick={() => props.onPreview?.(result)} />
          </Tooltip>
        )}
        <Tooltip content={strings.Open} relationship="label" withArrow>
          <Button appearance="subtle" size="small" icon={<Open20Regular />} onClick={() => open()} />
        </Tooltip>
        <Tooltip content={copyLabel} relationship="label" withArrow>
          <Button
            appearance="subtle"
            size="small"
            icon={copyStatus === 'copied' ? <Checkmark20Regular /> : <Link20Regular />}
            onClick={copy}
          />
        </Tooltip>
        <Tooltip content={strings.Summarize} relationship="label" withArrow>
          <Button appearance="subtle" size="small" icon={<Sparkle20Regular />} onClick={summarize} />
        </Tooltip>
      </div>
      <span aria-live="polite" className={styles.srOnly}>
        {copyStatus === 'idle' ? '' : copyLabel}
      </span>
    </div>
  );
}
