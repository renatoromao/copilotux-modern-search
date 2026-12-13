import * as React from 'react';
import { Tab, TabList, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import {
  Chat20Regular,
  DatabaseSearch20Regular,
  DocumentMultiple20Regular,
  DocumentOnePage20Regular,
  Globe20Regular,
  Mail20Regular,
  News20Regular,
  People20Regular
} from '@fluentui/react-icons';

import type { BuiltInVertical, Vertical } from '../models/ISearchProps';
import type { VerticalCounts } from '../models/ISearchResult';
import { availableVerticals } from '../services/verticals';
import { isBuiltIn, type ISearchSettings } from '../settings/searchSettings';
import { verticalLabel } from './filterLabels';
import type { IStrings } from './IModernSearchProps';

const useStyles = makeStyles({
  count: {
    marginLeft: tokens.spacingHorizontalXS,
    padding: '0 6px',
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: tokens.colorNeutralBackground3,
    color: tokens.colorNeutralForeground3,
    fontSize: tokens.fontSizeBase100,
    lineHeight: '18px',
    fontWeight: tokens.fontWeightRegular
  },
  countSelected: { backgroundColor: tokens.colorBrandBackground2, color: tokens.colorBrandForeground2 }
});

const ICONS: Record<BuiltInVertical, React.ReactElement> = {
  documents: <DocumentMultiple20Regular />,
  news: <News20Regular />,
  pages: <DocumentOnePage20Regular />,
  people: <People20Regular />,
  sites: <Globe20Regular />,
  messages: <Mail20Regular />,
  chat: <Chat20Regular />
};

export interface IVerticalTabsProps {
  value: Vertical;
  counts: VerticalCounts;
  onChange: (vertical: Vertical) => void;
  strings: IStrings;
  settings: ISearchSettings;
}

/** The verticals from the settings, with result counts, in the style of PnP Modern Search verticals. */
export function VerticalTabs(p: IVerticalTabsProps): React.ReactElement {
  const styles = useStyles();
  return (
    <TabList
      selectedValue={p.value}
      onTabSelect={(_e, data) => p.onChange(data.value as Vertical)}
      aria-label={p.strings.VerticalsLabel}
    >
      {availableVerticals(p.settings).map((v) => {
        const count: number | undefined = p.counts[v];
        return (
          <Tab key={v} value={v} icon={isBuiltIn(v) ? ICONS[v] : <DatabaseSearch20Regular />}>
            {verticalLabel(v, p.strings, p.settings)}
            {count !== undefined && (
              <span className={mergeClasses(styles.count, v === p.value && styles.countSelected)}>{count.toLocaleString()}</span>
            )}
          </Tab>
        );
      })}
    </TabList>
  );
}
