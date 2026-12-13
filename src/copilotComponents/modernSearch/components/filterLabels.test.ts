import type { INormalizedSearchProps } from '../models/ISearchProps';
import { activeFilters, clearFilters, hasFilters, removeFilter } from './filterLabels';
import type { IStrings } from './IModernSearchProps';

const strings = { DateMonth: 'Past month', DateAny: 'Any time', ByAuthor: 'By {0}', DateBetween: '{0} – {1}', DateSince: 'Since {0}', DateUntil: 'Until {0}', DateCustom: 'Custom range' } as IStrings;
const PROPS: INormalizedSearchProps = {
  query: 'q', vertical: 'documents', fileTypes: ['pdf', 'docx'], site: 'Finance', author: '', authorEmail: '', dateRange: 'month',
  modifiedFrom: '', modifiedTo: '', sortBy: 'modified', layout: 'list'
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
    expect(cleared).toEqual({ ...PROPS, fileTypes: [], site: '', author: '', authorEmail: '', dateRange: 'any', modifiedFrom: '', modifiedTo: '' });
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
