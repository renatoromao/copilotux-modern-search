import * as React from 'react';
import {
  Avatar,
  Button,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  makeStyles,
  tokens
} from '@fluentui/react-components';

import type { ISearchResult } from '../models/ISearchResult';
import { format } from '../services/textUtils';
import type { IStrings } from './IModernSearchProps';

const useStyles = makeStyles({
  body: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS },
  people: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalS, paddingBottom: tokens.spacingVerticalXS },
  person: {
    height: 'auto',
    padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalS}`,
    gap: tokens.spacingHorizontalS,
    justifyContent: 'flex-start',
    textAlign: 'left',
    fontWeight: tokens.fontWeightRegular
  },
  text: { display: 'flex', flexDirection: 'column', minWidth: 0 },
  name: { fontWeight: tokens.fontWeightSemibold },
  meta: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200 }
});

export interface IAuthorMatchesProps {
  author: string;
  /** People sharing the author name; nothing renders unless there are two or more. */
  matches: ISearchResult[];
  onPick: (person: ISearchResult) => void;
  strings: IStrings;
}

/** "3 people are named John Doe": shows who, and lets the user keep one. */
export function AuthorMatches(p: IAuthorMatchesProps): React.ReactElement {
  const styles = useStyles();
  const { strings, matches } = p;
  if (matches.length < 2) {
    return <></>;
  }
  return (
    <MessageBar intent="warning" layout="multiline" shape="rounded">
      <MessageBarBody className={styles.body}>
        <span>
          <MessageBarTitle>{format(strings.AuthorAmbiguousTitle, matches.length, p.author)}</MessageBarTitle>
          {strings.AuthorAmbiguousBody}
        </span>
        <div className={styles.people} role="group" aria-label={strings.AuthorPickLabel}>
          {matches.map((person) => {
            const meta: string = [person.jobTitle, person.department, person.officeLocation].filter(Boolean).join(' · ') || person.email || '';
            return (
              <Button
                key={person.email}
                className={styles.person}
                appearance="outline"
                shape="rounded"
                size="small"
                title={person.email}
                aria-label={format(strings.AuthorPick, person.name, meta)}
                onClick={() => p.onPick(person)}
              >
                <Avatar name={person.name} color="colorful" size={28} />
                <span className={styles.text}>
                  <span className={styles.name}>{person.name}</span>
                  {meta && <span className={styles.meta}>{meta}</span>}
                </span>
              </Button>
            );
          })}
        </div>
      </MessageBarBody>
    </MessageBar>
  );
}
