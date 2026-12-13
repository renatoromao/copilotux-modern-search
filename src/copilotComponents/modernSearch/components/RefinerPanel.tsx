import * as React from 'react';
import { Button, Divider, Input, Label, ToggleButton, makeStyles, mergeClasses, tokens, useId } from '@fluentui/react-components';

import { DATE_RANGES, SIZE_RANGES, type INormalizedSearchProps } from '../models/ISearchProps';
import type { IRefinerSetting, ISearchSettings } from '../settings/searchSettings';
import type { IRefiner, IRefinerBucket, RefinerField } from '../models/ISearchResult';
import { FileTypeIcon } from './FileTypeIcon';
import { dateRangeLabel, sizeLabel } from './filterLabels';
import type { IStrings } from './IModernSearchProps';

const useStyles = makeStyles({
  panel: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
    padding: tokens.spacingHorizontalL,
    borderRadius: tokens.borderRadiusXLarge,
    backgroundColor: tokens.colorNeutralBackground1,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`
  },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: '24px' },
  heading: { margin: 0, fontSize: tokens.fontSizeBase400, lineHeight: tokens.lineHeightBase400, fontWeight: tokens.fontWeightSemibold },
  section: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS },
  sectionTitle: {
    margin: 0,
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase300,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground2
  },
  pills: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalXS },
  pill: { minWidth: 0, fontWeight: tokens.fontWeightRegular },
  pillCount: { marginLeft: tokens.spacingHorizontalXXS, color: tokens.colorNeutralForeground3 },
  pillCountChecked: { color: 'inherit', opacity: 0.85 },
  list: { display: 'flex', flexDirection: 'column', gap: '2px' },
  option: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spacingHorizontalS,
    width: '100%',
    padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalS}`,
    border: 'none',
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: 'transparent',
    color: tokens.colorNeutralForeground1,
    fontFamily: tokens.fontFamilyBase,
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase300,
    textAlign: 'left',
    cursor: 'pointer',
    ':hover': { backgroundColor: tokens.colorSubtleBackgroundHover },
    ':focus-visible': { outline: `${tokens.strokeWidthThick} solid ${tokens.colorStrokeFocus2}` }
  },
  optionSelected: {
    backgroundColor: tokens.colorBrandBackground2,
    color: tokens.colorBrandForeground2,
    fontWeight: tokens.fontWeightSemibold,
    ':hover': { backgroundColor: tokens.colorBrandBackground2Hover }
  },
  optionLabel: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  count: {
    flexShrink: 0,
    minWidth: '20px',
    padding: '0 6px',
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: tokens.colorNeutralBackground3,
    color: tokens.colorNeutralForeground3,
    fontSize: tokens.fontSizeBase100,
    lineHeight: '18px',
    textAlign: 'center',
    fontWeight: tokens.fontWeightRegular
  },
  countSelected: { backgroundColor: tokens.colorNeutralBackground1, color: tokens.colorBrandForeground2 },
  custom: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: tokens.spacingHorizontalS,
    alignItems: 'end',
    marginTop: tokens.spacingVerticalXS
  },
  field: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalXXS, minWidth: 0 },
  dateInput: { minWidth: 0 },
  apply: { gridColumn: '1 / -1', justifySelf: 'start' }
});

/** Buckets from Graph, plus selected values Graph no longer returns (so they can be unselected). */
function mergeBuckets(refiners: IRefiner[], field: RefinerField, selected: string[]): IRefinerBucket[] {
  const buckets: IRefinerBucket[] = [...(refiners.find((r) => r.field === field)?.buckets ?? [])];
  for (const value of selected) {
    if (!buckets.some((b) => b.key.toLowerCase() === value.toLowerCase())) {
      buckets.unshift({ key: value, count: 0 });
    }
  }
  return buckets;
}

export interface IRefinerPanelProps {
  props: INormalizedSearchProps;
  refiners: IRefiner[];
  onChange: (next: INormalizedSearchProps) => void;
  strings: IStrings;
  settings: ISearchSettings;
  id?: string;
}

export function RefinerPanel(p: IRefinerPanelProps): React.ReactElement {
  const styles = useStyles();
  const { props, refiners, onChange, strings } = p;

  const typeBuckets: IRefinerBucket[] = mergeBuckets(refiners, 'FileType', props.fileTypes);
  const siteBuckets: IRefinerBucket[] = mergeBuckets(refiners, 'SiteTitle', props.site ? [props.site] : []);

  const toggleType = (type: string): void => {
    const fileTypes: string[] =
      props.fileTypes.indexOf(type) !== -1 ? props.fileTypes.filter((t) => t !== type) : [...props.fileTypes, type];
    onChange({ ...props, fileTypes });
  };

  const authorBuckets: IRefinerBucket[] = mergeBuckets(refiners, 'DisplayAuthor', props.author ? [props.author] : []);

  const [customOpen, setCustomOpen] = React.useState<boolean>(props.dateRange === 'custom');
  const [from, setFrom] = React.useState<string>(props.modifiedFrom);
  const [to, setTo] = React.useState<string>(props.modifiedTo);
  React.useEffect(() => {
    setFrom(props.modifiedFrom);
    setTo(props.modifiedTo);
    if (props.dateRange === 'custom') {
      setCustomOpen(true);
    }
  }, [props.modifiedFrom, props.modifiedTo, props.dateRange]);
  const fromId: string = useId('from');
  const toId: string = useId('to');

  const applyCustom = (): void => {
    let a: string = from;
    let b: string = to;
    if (a && b && a > b) {
      [a, b] = [b, a];
    }
    onChange(a || b ? { ...props, dateRange: 'custom', modifiedFrom: a, modifiedTo: b } : { ...props, dateRange: 'any', modifiedFrom: '', modifiedTo: '' });
  };

  const option = (
    current: string,
    value: string,
    label: string,
    apply: (value: string) => INormalizedSearchProps,
    count?: number
  ): React.ReactElement => {
    const selected: boolean = current.toLowerCase() === value.toLowerCase();
    return (
      <button
        key={value || '__all'}
        type="button"
        role="radio"
        aria-checked={selected}
        className={mergeClasses(styles.option, selected && styles.optionSelected)}
        onClick={() => onChange(apply(value))}
      >
        <span className={styles.optionLabel}>{label}</span>
        {count !== undefined && count > 0 && (
          <span className={mergeClasses(styles.count, selected && styles.countSelected)}>{count.toLocaleString()}</span>
        )}
      </button>
    );
  };

  const section = (r: IRefinerSetting): React.ReactNode => {
    switch (r.kind) {
      case 'fileType':
        // News and pages are always .aspx.
        if (props.vertical !== 'documents') {
          return null;
        }
        return (
          <>
            {typeBuckets.length > 0 && (
        <>
          <Divider />
          <section className={styles.section} aria-label={strings.FileTypeRefiner}>
            <h4 className={styles.sectionTitle}>{strings.FileTypeRefiner}</h4>
            <div className={styles.pills}>
              {typeBuckets.map((b) => {
                const type: string = b.key.toLowerCase();
                const checked: boolean = props.fileTypes.indexOf(type) !== -1;
                return (
                  <ToggleButton
                    key={type}
                    className={styles.pill}
                    shape="circular"
                    size="small"
                    appearance={checked ? 'primary' : 'outline'}
                    checked={checked}
                    icon={checked ? undefined : <FileTypeIcon fileType={type} variant="bare" />}
                    onClick={() => toggleType(type)}
                  >
                    {type.toUpperCase()}
                    {b.count > 0 && (
                      <span className={mergeClasses(styles.pillCount, checked && styles.pillCountChecked)}>
                        {b.count.toLocaleString()}
                      </span>
                    )}
                  </ToggleButton>
                );
              })}
            </div>
          </section>
        </>
      )}
          </>
        );
      case 'site':
        return (
          <>
      {siteBuckets.length > 0 && (
        <>
          <Divider />
          <section className={styles.section}>
            <h4 className={styles.sectionTitle} id={`${p.id}-site`}>{strings.SiteRefiner}</h4>
            <div className={styles.list} role="radiogroup" aria-labelledby={`${p.id}-site`}>
              {option(props.site, '', strings.AllSites, (v) => ({ ...props, site: v }))}
              {siteBuckets.map((b) => option(props.site, b.key, b.key, (v) => ({ ...props, site: v }), b.count))}
            </div>
          </section>
        </>
      )}
          </>
        );
      case 'author':
        return (
          <>
      {authorBuckets.length > 0 && (
        <>
          <Divider />
          <section className={styles.section}>
            <h4 className={styles.sectionTitle} id={`${p.id}-author`}>{strings.AuthorRefiner}</h4>
            <div className={styles.list} role="radiogroup" aria-labelledby={`${p.id}-author`}>
              {option(props.author, '', strings.AnyAuthor, (v) => ({ ...props, author: v, authorEmail: '' }))}
              {authorBuckets.map((b) => option(props.author, b.key, b.key, (v) => ({ ...props, author: v, authorEmail: '' }), b.count))}
            </div>
          </section>
        </>
      )}
          </>
        );
      case 'date':
        return (
          <>
      <Divider />
      <section className={styles.section} aria-label={strings.DateRefiner}>
        <h4 className={styles.sectionTitle}>{strings.DateRefiner}</h4>
        <div className={styles.pills} role="radiogroup" aria-label={strings.DateRefiner}>
          {DATE_RANGES.map((range) => {
            const checked: boolean = props.dateRange === range;
            return (
              <ToggleButton
                key={range}
                className={styles.pill}
                shape="circular"
                size="small"
                appearance={checked ? 'primary' : 'outline'}
                checked={checked}
                role="radio"
                aria-checked={checked}
                onClick={() => {
                  setCustomOpen(false);
                  onChange({ ...props, dateRange: range, modifiedFrom: '', modifiedTo: '' });
                }}
              >
                {dateRangeLabel(range, strings)}
              </ToggleButton>
            );
          })}
          <ToggleButton
            className={styles.pill}
            shape="circular"
            size="small"
            appearance={props.dateRange === 'custom' ? 'primary' : 'outline'}
            checked={props.dateRange === 'custom' || customOpen}
            aria-expanded={customOpen}
            onClick={() => setCustomOpen((v) => !v)}
          >
            {strings.DateCustom}
          </ToggleButton>
        </div>
        {customOpen && (
          <div className={styles.custom}>
            <div className={styles.field}>
              <Label htmlFor={fromId} size="small">{strings.DateFrom}</Label>
              <Input id={fromId} className={styles.dateInput} type="date" size="small" value={from} max={to || undefined} onChange={(_e, d) => setFrom(d.value)} />
            </div>
            <div className={styles.field}>
              <Label htmlFor={toId} size="small">{strings.DateTo}</Label>
              <Input id={toId} className={styles.dateInput} type="date" size="small" value={to} min={from || undefined} onChange={(_e, d) => setTo(d.value)} />
            </div>
            <Button className={styles.apply} size="small" appearance="primary" shape="circular" onClick={applyCustom}>
              {strings.Apply}
            </Button>
          </div>
        )}
      </section>
          </>
        );
      case 'size':
        return (
          <>
            <Divider />
            <section className={styles.section} aria-label={strings.SizeRefiner}>
              <h4 className={styles.sectionTitle}>{strings.SizeRefiner}</h4>
              <div className={styles.pills} role="radiogroup" aria-label={strings.SizeRefiner}>
                {SIZE_RANGES.map((size) => {
                  const checked: boolean = props.size === size;
                  return (
                    <ToggleButton
                      key={size}
                      className={styles.pill}
                      shape="circular"
                      size="small"
                      appearance={checked ? 'primary' : 'outline'}
                      checked={checked}
                      role="radio"
                      aria-checked={checked}
                      onClick={() => onChange({ ...props, size })}
                    >
                      {sizeLabel(size, strings)}
                    </ToggleButton>
                  );
                })}
              </div>
            </section>
          </>
        );
      default: {
        const field: string = r.field as string;
        const current: string = props.refinements[field] ?? '';
        const buckets: IRefinerBucket[] = mergeBuckets(refiners, field, current ? [current] : []);
        const set = (value: string): INormalizedSearchProps => {
          const refinements: Record<string, string> = { ...props.refinements };
          if (value) {
            refinements[field] = value;
          } else {
            delete refinements[field];
          }
          return { ...props, refinements };
        };
        const headingId: string = `${p.id}-ref-${field}`;
        return buckets.length === 0 ? null : (
          <>
            <Divider />
            <section className={styles.section}>
              <h4 className={styles.sectionTitle} id={headingId}>{r.label}</h4>
              <div className={styles.list} role="radiogroup" aria-labelledby={headingId}>
                {option(current, '', strings.AnyValue, set)}
                {buckets.map((b) => option(current, b.key, b.key, set, b.count))}
              </div>
            </section>
          </>
        );
      }
    }
  };

  return (
    <aside className={styles.panel} id={p.id} aria-label={strings.FiltersTitle}>
      <div className={styles.header}>
        <h3 className={styles.heading}>{strings.FiltersTitle}</h3>
      </div>
      {p.settings.refiners.map((r) => (
        <React.Fragment key={r.kind === 'text' ? `text:${r.field}` : r.kind}>{section(r)}</React.Fragment>
      ))}
    </aside>
  );
}
