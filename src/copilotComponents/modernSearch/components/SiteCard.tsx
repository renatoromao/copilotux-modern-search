import * as React from 'react';
import { Button, Tooltip, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { Checkmark20Regular, Link20Regular, Open20Regular } from '@fluentui/react-icons';

import type { ISearchResult } from '../models/ISearchResult';
import { copyText } from './clipboard';
import { friendlyDate } from './dates';
import type { IHostActions, IStrings } from './IModernSearchProps';
import { rowActions, rowCompact, rowFull, rowMeta, rowSummary, rowTitle } from './sharedStyles';

const useStyles = makeStyles({
  row: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalM,
    ':hover .ms-site-actions': { opacity: 1 },
    ':focus-within .ms-site-actions': { opacity: 1 }
  },
  compact: rowCompact,
  full: { ...rowFull, gap: tokens.spacingHorizontalL },
  // Site logos in SharePoint are solid initials tiles; keep that convention.
  tile: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: '36px',
    height: '36px',
    borderRadius: tokens.borderRadiusMedium,
    color: tokens.colorNeutralForegroundOnBrand,
    fontWeight: tokens.fontWeightSemibold,
    fontSize: tokens.fontSizeBase300
  },
  tileFull: { width: '40px', height: '40px', borderRadius: tokens.borderRadiusLarge, fontSize: tokens.fontSizeBase400 },
  c0: { backgroundColor: tokens.colorPaletteBlueBorderActive },
  c1: { backgroundColor: tokens.colorPaletteTealForeground2 },
  c2: { backgroundColor: tokens.colorPalettePurpleForeground2 },
  c3: { backgroundColor: tokens.colorPaletteDarkOrangeForeground1 },
  c4: { backgroundColor: tokens.colorPaletteGreenForeground1 },
  c5: { backgroundColor: tokens.colorPaletteBerryForeground2 },
  body: { display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0, flexGrow: 1 },
  title: rowTitle,
  titleFull: { fontSize: tokens.fontSizeBase400, lineHeight: tokens.lineHeightBase400 },
  meta: rowMeta,
  description: rowSummary,
  actions: { ...rowActions, top: '50%', transform: 'translateY(-50%)' },
  visible: { opacity: 1 }
});

const TILE_COLORS: Array<'c0' | 'c1' | 'c2' | 'c3' | 'c4' | 'c5'> = ['c0', 'c1', 'c2', 'c3', 'c4', 'c5'];

function initials(name: string): string {
  const words: string[] = name.split(/[\s\-_]+/).filter((w) => /[a-z0-9]/i.test(w));
  return ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')).toUpperCase() || '#';
}

function hostAndPath(url: string): string {
  return url.replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

export interface ISiteCardProps {
  result: ISearchResult;
  strings: IStrings;
  locale: string;
  host: IHostActions;
  variant: 'compact' | 'full';
}

export function SiteCard(p: ISiteCardProps): React.ReactElement {
  const { result, strings, host } = p;
  const styles = useStyles();
  const isFull: boolean = p.variant === 'full';
  const rootRef = React.useRef<HTMLDivElement>(null);
  const [copied, setCopied] = React.useState<boolean>(false);

  React.useEffect(() => {
    if (!copied) {
      return undefined;
    }
    const timer: number = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const color: string = styles[TILE_COLORS[Array.from(result.name).reduce((n, c) => n + c.charCodeAt(0), 0) % TILE_COLORS.length]];
  const date: string | undefined = friendlyDate(result.modified, p.locale);
  const open = (event?: React.MouseEvent): void => {
    event?.preventDefault();
    host.openLink(result.webUrl).catch(() => undefined);
  };

  return (
    <div ref={rootRef} className={mergeClasses(styles.row, isFull ? styles.full : styles.compact)} role="listitem" aria-label={result.name}>
      <span className={mergeClasses(styles.tile, isFull && styles.tileFull, color)} aria-hidden="true">
        {initials(result.name)}
      </span>
      <div className={styles.body}>
        <a href={result.webUrl} onClick={open} className={mergeClasses(styles.title, isFull && styles.titleFull)} title={result.name}>
          {result.title}
        </a>
        <span className={styles.meta}>{[hostAndPath(result.webUrl), date].filter(Boolean).join(' · ')}</span>
        {isFull && result.description && <span className={styles.description}>{result.description}</span>}
      </div>
      <div className={mergeClasses('ms-site-actions', styles.actions, copied && styles.visible)}>
        <Tooltip content={strings.OpenSite} relationship="label" withArrow>
          <Button appearance="subtle" size="small" icon={<Open20Regular />} onClick={() => open()} />
        </Tooltip>
        <Tooltip content={copied ? strings.LinkCopied : strings.CopyLink} relationship="label" withArrow>
          <Button
            appearance="subtle"
            size="small"
            icon={copied ? <Checkmark20Regular /> : <Link20Regular />}
            onClick={async () => setCopied(await copyText(result.webUrl, rootRef.current?.ownerDocument))}
          />
        </Tooltip>
      </div>
    </div>
  );
}
