import * as React from 'react';
import {
  Button,
  DrawerBody,
  DrawerHeader,
  DrawerHeaderTitle,
  OverlayDrawer,
  Spinner,
  makeStyles,
  tokens
} from '@fluentui/react-components';
import { Dismiss24Regular, Open20Regular, Sparkle20Regular } from '@fluentui/react-icons';

import type { ISearchResult } from '../models/ISearchResult';
import type { SearchService } from '../services/SearchService';
import { format } from '../services/textUtils';
import { friendlyDate } from './dates';
import { FileTypeIcon } from './FileTypeIcon';
import type { IHostActions, IStrings } from './IModernSearchProps';

const useStyles = makeStyles({
  drawer: { width: 'min(720px, 92vw)' },
  titleRow: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalM, minWidth: 0 },
  titleText: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  meta: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200, marginTop: tokens.spacingVerticalXXS },
  toolbar: { display: 'flex', gap: tokens.spacingHorizontalS, marginTop: tokens.spacingVerticalM },
  body: { display: 'flex', flexDirection: 'column', paddingBottom: tokens.spacingVerticalL },
  frameBox: {
    position: 'relative',
    flexGrow: 1,
    minHeight: '420px',
    borderRadius: tokens.borderRadiusLarge,
    overflow: 'hidden',
    backgroundColor: tokens.colorNeutralBackground3,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`
  },
  // Office's viewer always renders on white; matching it avoids a dark flash before the page paints.
  frame: { position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none', backgroundColor: '#fff' },
  center: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.spacingVerticalM,
    padding: tokens.spacingHorizontalXL,
    textAlign: 'center',
    color: tokens.colorNeutralForeground3
  },
  thumb: { maxWidth: '100%', maxHeight: '320px', borderRadius: tokens.borderRadiusMedium, border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}` }
});

export interface IPreviewDrawerProps {
  result: ISearchResult | undefined;
  thumbnailUrl?: string;
  onClose: () => void;
  service: SearchService;
  host: IHostActions;
  strings: IStrings;
  locale: string;
}

type PreviewState = { status: 'loading' } | { status: 'ready'; url: string } | { status: 'unavailable' };

/** Side panel with an embedded Office/PDF preview (Graph driveItem preview), PnP-style. */
export function PreviewDrawer(p: IPreviewDrawerProps): React.ReactElement {
  const styles = useStyles();
  const { result, strings } = p;
  const [state, setState] = React.useState<PreviewState>({ status: 'loading' });

  React.useEffect(() => {
    if (!result) {
      return undefined;
    }
    let cancelled: boolean = false;
    setState({ status: 'loading' });
    p.service
      .getPreviewUrl(result)
      .then((url) => !cancelled && setState(url ? { status: 'ready', url } : { status: 'unavailable' }))
      .catch(() => !cancelled && setState({ status: 'unavailable' }));
    return () => {
      cancelled = true;
    };
  }, [result?.id]);

  const meta: string = result
    ? [result.siteName, result.author, friendlyDate(result.modified, p.locale)].filter(Boolean).join(' · ')
    : '';

  return (
    <OverlayDrawer
      open={!!result}
      position="end"
      size="large"
      className={styles.drawer}
      onOpenChange={(_e, data) => !data.open && p.onClose()}
    >
      {result && (
        <>
          <DrawerHeader>
            <DrawerHeaderTitle
              action={
                <Button appearance="subtle" aria-label={strings.Close} icon={<Dismiss24Regular />} onClick={p.onClose} />
              }
            >
              <span className={styles.titleRow}>
                <FileTypeIcon fileType={result.fileType} />
                <span className={styles.titleText} title={result.name}>{result.title}</span>
              </span>
            </DrawerHeaderTitle>
            {meta && <div className={styles.meta}>{meta}</div>}
            <div className={styles.toolbar}>
              <Button appearance="primary" icon={<Open20Regular />} onClick={() => p.host.openLink(result.webUrl)}>
                {strings.Open}
              </Button>
              <Button
               
                icon={<Sparkle20Regular />}
                onClick={() => p.host.sendFollowUp(format(strings.SummarizePrompt, result.name || result.title, result.webUrl))}
              >
                {strings.Summarize}
              </Button>
            </div>
          </DrawerHeader>
          <DrawerBody className={styles.body}>
            <div className={styles.frameBox}>
              {state.status === 'ready' && (
                <iframe className={styles.frame} src={state.url} title={format(strings.ResultAriaLabel, strings.Preview, result.title)} />
              )}
              {state.status === 'loading' && (
                <div className={styles.center}>
                  <Spinner label={strings.PreviewLoading} />
                </div>
              )}
              {state.status === 'unavailable' && (
                <div className={styles.center}>
                  {p.thumbnailUrl && <img className={styles.thumb} src={p.thumbnailUrl} alt="" />}
                  <span>{strings.PreviewUnavailable}</span>
                </div>
              )}
            </div>
          </DrawerBody>
        </>
      )}
    </OverlayDrawer>
  );
}
