import * as React from 'react';
import { Link, makeStyles, tokens } from '@fluentui/react-components';
import { Bookmark20Regular, TextQuote20Regular } from '@fluentui/react-icons';

import type { IPromotedResult } from '../models/ISearchResult';
import { format } from '../services/textUtils';
import type { IHostActions, IStrings } from './IModernSearchProps';

const useStyles = makeStyles({
  suggestion: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase300 },
  term: { fontWeight: tokens.fontWeightSemibold, fontStyle: 'italic' },
  promoted: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    padding: tokens.spacingHorizontalM,
    borderRadius: tokens.borderRadiusXLarge,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: tokens.colorNeutralBackground1
  },
  heading: {
    margin: 0,
    color: tokens.colorNeutralForeground2,
    fontSize: tokens.fontSizeBase300,
    fontWeight: tokens.fontWeightSemibold
  },
  item: { display: 'flex', alignItems: 'flex-start', gap: tokens.spacingHorizontalS, minWidth: 0 },
  icon: { flexShrink: 0, marginTop: '2px', color: tokens.colorBrandForeground2, fontSize: '20px' },
  text: { display: 'flex', flexDirection: 'column', minWidth: 0 },
  title: { fontWeight: tokens.fontWeightSemibold, color: tokens.colorNeutralForeground1 },
  description: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase300 }
});

export interface ISpellingSuggestionProps {
  suggestion: string | undefined;
  onApply: (terms: string) => void;
  strings: IStrings;
}

/** "Did you mean budget?" from the Graph speller. Clicking searches again with the suggested terms. */
export function SpellingSuggestion(p: ISpellingSuggestionProps): React.ReactElement {
  const styles = useStyles();
  if (!p.suggestion) {
    return <></>;
  }
  const [before, after] = p.strings.DidYouMean.split('{0}');
  const terms: string = p.suggestion;
  return (
    <div className={styles.suggestion} role="status">
      {before}
      <Link className={styles.term} onClick={() => p.onApply(terms)}>
        {terms}
      </Link>
      {after}
    </div>
  );
}

export interface IPromotedResultsProps {
  results: IPromotedResult[];
  host: IHostActions;
  strings: IStrings;
}

/** Bookmarks and acronyms (Microsoft Search answers) above the documents. */
export function PromotedResults(p: IPromotedResultsProps): React.ReactElement {
  const styles = useStyles();
  if (p.results.length === 0) {
    return <></>;
  }
  return (
    <section className={styles.promoted} aria-label={p.strings.PromotedTitle}>
      <h3 className={styles.heading}>{p.strings.PromotedTitle}</h3>
      {p.results.map((r) => {
        const description: string | undefined =
          r.kind === 'acronym' && r.standsFor ? format(p.strings.AcronymStandsFor, r.title, r.standsFor) : r.description;
        const url: string | undefined = r.webUrl;
        return (
          <div key={r.id} className={styles.item}>
            <span className={styles.icon} aria-hidden="true">
              {r.kind === 'acronym' ? <TextQuote20Regular /> : <Bookmark20Regular />}
            </span>
            <span className={styles.text}>
              {url ? (
                <Link
                  className={styles.title}
                  href={url}
                  onClick={(e) => {
                    e.preventDefault();
                    p.host.openLink(url).catch(() => undefined);
                  }}
                >
                  {r.title}
                </Link>
              ) : (
                <span className={styles.title}>{r.title}</span>
              )}
              {description && <span className={styles.description}>{description}</span>}
            </span>
          </div>
        );
      })}
    </section>
  );
}
