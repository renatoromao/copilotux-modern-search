import * as React from 'react';
import { Avatar, Button, Tooltip, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { Chat20Regular, Checkmark20Regular, Copy20Regular, Mail20Regular } from '@fluentui/react-icons';

import type { ISearchResult } from '../models/ISearchResult';
import { copyText } from './clipboard';
import type { IHostActions, IStrings } from './IModernSearchProps';

const useStyles = makeStyles({
  card: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalM,
    borderRadius: tokens.borderRadiusLarge,
    minWidth: 0
  },
  compact: {
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalS}`,
    ':hover': { backgroundColor: tokens.colorSubtleBackgroundHover }
  },
  full: {
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    gap: tokens.spacingVerticalS,
    padding: `${tokens.spacingVerticalXL} ${tokens.spacingHorizontalL} ${tokens.spacingVerticalL}`,
    backgroundColor: tokens.colorNeutralBackground1,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`,
    ':hover': { border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke1Hover}`, backgroundColor: tokens.colorNeutralBackground1Hover }
  },
  body: { display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0, flexGrow: 1 },
  bodyFull: { alignItems: 'center', width: '100%' },
  name: {
    color: tokens.colorNeutralForeground1,
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase300,
    fontWeight: tokens.fontWeightSemibold,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    maxWidth: '100%'
  },
  line: {
    color: tokens.colorNeutralForeground3,
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase200,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    maxWidth: '100%'
  },
  actions: { display: 'flex', gap: '2px', flexShrink: 0 },
  actionsFull: { marginTop: tokens.spacingVerticalXS }
});

export interface IPersonCardProps {
  result: ISearchResult;
  strings: IStrings;
  host: IHostActions;
  variant: 'compact' | 'full';
}

export function PersonCard(p: IPersonCardProps): React.ReactElement {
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

  const role: string = [result.jobTitle, result.department].filter(Boolean).join(' · ');
  const email: string | undefined = result.email;

  const actions: React.ReactElement | undefined = email ? (
    <div className={mergeClasses(styles.actions, isFull && styles.actionsFull)}>
      <Tooltip content={strings.SendEmail} relationship="label" withArrow>
        <Button appearance="subtle" size="small" icon={<Mail20Regular />} onClick={() => host.openLink(`mailto:${email}`)} />
      </Tooltip>
      <Tooltip content={strings.ChatInTeams} relationship="label" withArrow>
        <Button
          appearance="subtle"
          size="small"
          icon={<Chat20Regular />}
          onClick={() => host.openLink(`https://teams.microsoft.com/l/chat/0/0?users=${encodeURIComponent(email)}`)}
        />
      </Tooltip>
      <Tooltip content={copied ? strings.EmailCopied : strings.CopyEmail} relationship="label" withArrow>
        <Button
          appearance="subtle"
          size="small"
          icon={copied ? <Checkmark20Regular /> : <Copy20Regular />}
          onClick={async () => setCopied(await copyText(email, rootRef.current?.ownerDocument))}
        />
      </Tooltip>
    </div>
  ) : undefined;

  return (
    <div
      ref={rootRef}
      className={mergeClasses(styles.card, isFull ? styles.full : styles.compact)}
      role="listitem"
      aria-label={[result.name, role].filter(Boolean).join(', ')}
    >
      <Avatar name={result.name} color="colorful" size={isFull ? 64 : 36} />
      <div className={mergeClasses(styles.body, isFull && styles.bodyFull)}>
        <span className={styles.name} title={result.name}>{result.name}</span>
        {role && <span className={styles.line} title={role}>{role}</span>}
        {isFull && result.officeLocation && <span className={styles.line}>{result.officeLocation}</span>}
        {!isFull && email && <span className={styles.line}>{email}</span>}
      </div>
      {actions}
    </div>
  );
}
