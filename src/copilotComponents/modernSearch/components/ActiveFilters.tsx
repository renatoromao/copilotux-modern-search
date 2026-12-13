import * as React from 'react';
import { Button, Tag, TagGroup, makeStyles, tokens, type TagGroupProps } from '@fluentui/react-components';

import type { INormalizedSearchProps } from '../models/ISearchProps';
import { format } from '../services/textUtils';
import { activeFilters, type IActiveFilter } from './filterLabels';
import type { IStrings } from './IModernSearchProps';
import type { ISearchSettings } from '../settings/searchSettings';

const useStyles = makeStyles({
  root: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: tokens.spacingHorizontalS },
  group: { flexWrap: 'wrap', gap: tokens.spacingHorizontalXS }
});

export interface IActiveFiltersProps {
  props: INormalizedSearchProps;
  strings: IStrings;
  locale?: string;
  settings: ISearchSettings;
  /** When set, pills are dismissible. */
  onRemove?: (key: string) => void;
  onClearAll?: () => void;
}

export function ActiveFilters(p: IActiveFiltersProps): React.ReactElement {
  const styles = useStyles();
  const filters: IActiveFilter[] = activeFilters(p.props, p.strings, p.locale, p.settings);
  if (filters.length === 0) {
    return <></>;
  }
  const onDismiss: TagGroupProps['onDismiss'] = p.onRemove
    ? (_event, data) => p.onRemove?.(String(data.value))
    : undefined;
  return (
    <div className={styles.root}>
      <TagGroup className={styles.group} onDismiss={onDismiss} size="extra-small" aria-label={p.strings.FiltersTitle}>
        {filters.map((f) => (
          <Tag
            key={f.key}
            value={f.key}
            shape="circular"
            appearance="brand"
            dismissible={!!p.onRemove}
            dismissIcon={p.onRemove ? { 'aria-label': format(p.strings.RemoveFilter, f.label) } : undefined}
          >
            {f.label}
          </Tag>
        ))}
      </TagGroup>
      {p.onClearAll && (
        <Button appearance="transparent" size="small" onClick={p.onClearAll}>
          {p.strings.ClearFilters}
        </Button>
      )}
    </div>
  );
}
