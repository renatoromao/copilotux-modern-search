import type { INormalizedSearchProps } from '../models/ISearchProps';
import { normalizeSettings } from '../settings/searchSettings';
import { activeFilters, clearFilters, emptyTitle, hasFilters, removeFilter, verticalLabel } from './filterLabels';
import type { IStrings } from './IModernSearchProps';

const strings = { DateMonth: 'Past month', DateAny: 'Any time', ByAuthor: 'By {0}', DateBetween: '{0} – {1}', DateSince: 'Since {0}', DateUntil: 'Until {0}', DateCustom: 'Custom range', SizeLarge: '1 – 10 MB', VerticalNews: 'News', EmptyTitleNews: 'No news found', EmptyTitleItems: 'No items found', EmptyTitleMessages: 'No messages found' } as IStrings;
const PROPS: INormalizedSearchProps = {
  query: 'q', vertical: 'documents', fileTypes: ['pdf', 'docx'], site: 'Finance', author: '', authorEmail: '', dateRange: 'month',
  modifiedFrom: '', modifiedTo: '', size: 'any', refinements: {}, sortBy: 'modified', layout: 'list'
};

describe('filterLabels', () => {
  it('lists active filters as chips', () => {
    expect(activeFilters(PROPS, strings)).toEqual([
      { key: 'type:pdf', label: 'PDF' },
      { key: 'type:docx', label: 'DOCX' },
      { key: 'site', label: 'Finance' },
      { key: 'date', label: 'Past month' }
    ]);
  });

  it('removes one filter at a time', () => {
    expect(removeFilter(PROPS, 'type:pdf').fileTypes).toEqual(['docx']);
    expect(removeFilter(PROPS, 'site').site).toBe('');
    expect(removeFilter(PROPS, 'date').dateRange).toBe('any');
    const pinned: INormalizedSearchProps = removeFilter({ ...PROPS, author: 'John Doe', authorEmail: 'john.doe@contoso.com' }, 'author');
    expect([pinned.author, pinned.authorEmail]).toEqual(['', '']);
  });

  it('clears filters but keeps query and sort', () => {
    const cleared = clearFilters(PROPS);
    expect(cleared).toEqual({ ...PROPS, fileTypes: [], site: '', author: '', authorEmail: '', dateRange: 'any', modifiedFrom: '', modifiedTo: '', size: 'any', refinements: {} });
    expect(hasFilters(cleared)).toBe(false);
    expect(hasFilters(PROPS)).toBe(true);
  });

  it('labels author and custom ranges', () => {
    const custom: INormalizedSearchProps = { ...PROPS, fileTypes: [], site: '', author: 'Ana Silva', dateRange: 'custom', modifiedFrom: '2026-03-01', modifiedTo: '2026-05-31' };
    expect(activeFilters(custom, strings, 'en-US')).toEqual([
      { key: 'author', label: 'By Ana Silva' },
      { key: 'date', label: 'Mar 1, 2026 – May 31, 2026' }
    ]);
    expect(activeFilters({ ...custom, author: '', modifiedTo: '' }, strings, 'en-US')).toEqual([{ key: 'date', label: 'Since Mar 1, 2026' }]);
    expect(removeFilter(custom, 'date')).toMatchObject({ dateRange: 'any', modifiedFrom: '', modifiedTo: '' });
    expect(removeFilter(custom, 'author').author).toBe('');
  });

  it('shows no filters for people and sites', () => {
    expect(activeFilters({ ...PROPS, vertical: 'people' }, strings)).toEqual([]);
    expect(hasFilters({ ...PROPS, vertical: 'sites' })).toBe(false);
  });
});

describe('filterLabels: PnP parity', () => {
  const settings = normalizeSettings({
    verticals: ['documents', 'news', 'external:kb'],
    externalSources: [{ key: 'kb', label: 'Knowledge base', connectionId: 'contosokb', fields: { title: 't', url: 'u' } }],
    refiners: [{ kind: 'text', field: 'RefinableString00', label: 'Department' }]
  });
  const props: INormalizedSearchProps = { ...PROPS, fileTypes: [], site: '', dateRange: 'any', size: 'large', refinements: { RefinableString00: 'Finance' } };

  it('shows size and custom refiner chips', () => {
    expect(activeFilters(props, strings, 'en-US', settings)).toEqual([
      { key: 'size', label: '1 – 10 MB' },
      { key: 'ref:RefinableString00', label: 'Department: Finance' }
    ]);
  });

  it('applies filters to news and pages too', () => {
    expect(activeFilters({ ...props, vertical: 'news' }, strings, 'en-US', settings)).toHaveLength(2);
    expect(hasFilters({ ...props, vertical: 'news' })).toBe(true);
    expect(hasFilters({ ...props, vertical: 'messages' })).toBe(false);
  });

  it('hides file type chips outside documents', () => {
    expect(activeFilters({ ...props, fileTypes: ['pdf'], vertical: 'pages' }, strings, 'en-US', settings).map((f) => f.key)).toEqual(['size', 'ref:RefinableString00']);
  });

  it('removes size and custom refiners', () => {
    expect(removeFilter(props, 'size').size).toBe('any');
    expect(removeFilter(props, 'ref:RefinableString00').refinements).toEqual({});
    expect(clearFilters(props)).toMatchObject({ size: 'any', refinements: {} });
  });

  it('labels connector verticals with the configured name', () => {
    expect(verticalLabel('external:kb', strings, settings)).toBe('Knowledge base');
    expect(verticalLabel('news', strings, settings)).toBe('News');
  });

  it('picks an empty title per vertical', () => {
    expect(emptyTitle('news', strings)).toBe('No news found');
    expect(emptyTitle('chat', strings)).toBe('No messages found');
    expect(emptyTitle('external:kb', strings)).toBe('No items found');
  });
});
