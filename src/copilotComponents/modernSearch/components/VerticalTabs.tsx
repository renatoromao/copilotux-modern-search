import * as React from 'react';
import { Tab, TabList, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { DocumentMultiple20Regular, Globe20Regular, People20Regular } from '@fluentui/react-icons';

import { VERTICALS, type Vertical } from '../models/ISearchProps';
import type { VerticalCounts } from '../models/ISearchResult';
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

const ICONS: Record<Vertical, React.ReactElement> = {
  documents: <DocumentMultiple20Regular />,
  people: <People20Regular />,
  sites: <Globe20Regular />
};

export interface IVerticalTabsProps {
  value: Vertical;
  counts: VerticalCounts;
  onChange: (vertical: Vertical) => void;
  strings: IStrings;
}

/** Documents · People · Sites, with result counts, in the style of PnP Modern Search verticals. */
export function VerticalTabs(p: IVerticalTabsProps): React.ReactElement {
  const styles = useStyles();
  return (
    <TabList
      selectedValue={p.value}
      onTabSelect={(_e, data) => p.onChange(data.value as Vertical)}
      aria-label={p.strings.VerticalsLabel}
    >
      {VERTICALS.map((v) => {
        const count: number | undefined = p.counts[v];
        return (
          <Tab key={v} value={v} icon={ICONS[v]}>
            {verticalLabel(v, p.strings)}
            {count !== undefined && (
              <span className={mergeClasses(styles.count, v === p.value && styles.countSelected)}>{count.toLocaleString()}</span>
            )}
          </Tab>
        );
      })}
    </TabList>
  );
}
