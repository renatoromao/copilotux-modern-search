import { DEFAULT_SETTINGS, normalizeSettings, type ISearchSettings } from '../settings/searchSettings';
import { buildKql, buildQueryString, dateRangeStart, normalizeDate, normalizeEmail, normalizeFileTypes, normalizeProps, sanitizeText } from './kqlBuilder';

const NOW: Date = new Date('2026-12-13T15:30:00Z');
/** Production defaults (folders left out with IsDocument:true). */
const kqlDefault = (raw: unknown): string => buildKql(normalizeProps(raw, DEFAULT_SETTINGS), { now: NOW, settings: DEFAULT_SETTINGS });
/** Without the documents-only clause, to test each filter on its own. */
const PLAIN: ISearchSettings = normalizeSettings({ documentsOnly: false });
const kql = (raw: unknown): string => buildKql(normalizeProps(raw, PLAIN), { now: NOW, settings: PLAIN });

describe('kqlBuilder', () => {
  describe('test prompts (tests/prompts.md)', () => {
    it.each([
      [1, { query: 'annual report', fileTypes: ['pdf'], dateRange: 'month' }, '"annual report" AND (FileType:pdf) AND LastModifiedTime>=2026-11-13 AND IsDocument:true'],
      [2, { query: 'sales', fileTypes: ['pptx'], sortBy: 'modified' }, '"sales" AND (FileType:pptx) AND IsDocument:true'],
      [3, { query: 'budget', fileTypes: ['xlsx'], site: 'Finance' }, '"budget" AND (FileType:xlsx) AND SiteTitle:"Finance" AND IsDocument:true'],
      [4, { query: 'vacation policy' }, '"vacation policy" AND IsDocument:true'],
      [5, { query: 'onboarding', dateRange: 'today' }, '"onboarding" AND LastModifiedTime>=2026-12-13 AND IsDocument:true'],
      [6, { query: 'contracts', fileTypes: ['docx'], dateRange: 'year' }, '"contracts" AND (FileType:docx) AND LastModifiedTime>=2025-12-13 AND IsDocument:true'],
      [8, { query: 'board meeting minutes', dateRange: 'quarter' }, '"board meeting minutes" AND LastModifiedTime>=2026-09-14 AND IsDocument:true'],
      [9, { query: 'inventory', fileTypes: ['xlsx', 'pdf'] }, '"inventory" AND (FileType:xlsx OR FileType:pdf) AND IsDocument:true'],
      [10, { query: 'brand guidelines', site: 'Marketing' }, '"brand guidelines" AND SiteTitle:"Marketing" AND IsDocument:true'],
      [
        13,
        { query: 'contracts', author: 'Ana Silva', modifiedFrom: '2026-03-01', modifiedTo: '2026-05-31' },
        '"contracts" AND DisplayAuthor:"Ana Silva" AND LastModifiedTime>=2026-03-01 AND LastModifiedTime<=2026-05-31 AND IsDocument:true'
      ]
    ])('prompt %i', (_n, props, expected) => {
      expect(kqlDefault(props)).toBe(expected);
    });
  });

  it('uses Path for a site URL and drops the trailing slash', () => {
    expect(kql({ query: 'x', site: 'https://contoso.sharepoint.com/sites/Projects/' })).toBe(
      '"x" AND Path:"https://contoso.sharepoint.com/sites/Projects"'
    );
  });

  it('returns * when there is nothing to search for', () => {
    expect(kql({})).toBe('*');
    expect(kql({ query: '*' })).toBe('*');
    expect(kql(undefined)).toBe('*');
  });

  it('searches filters only when the query is empty', () => {
    expect(kql({ query: '', fileTypes: ['pdf'] })).toBe('(FileType:pdf)');
  });

  it('cannot break out of the quoted phrase', () => {
    expect(kql({ query: 'a" OR FileType:exe OR "b' })).toBe('"a OR FileType:exe OR b"');
    expect(kql({ query: 'x', site: 'Fin" OR Path:"http://evil' })).toBe('"x" AND SiteTitle:"Fin OR Path: http://evil"');
  });

  describe('normalizeFileTypes', () => {
    it('lower-cases, strips dots, maps aliases and dedupes', () => {
      expect(normalizeFileTypes(['.PDF', 'Word', 'excel', 'pdf', 'PowerPoint'])).toEqual(['pdf', 'docx', 'xlsx', 'pptx']);
    });

    it('drops invalid values', () => {
      expect(normalizeFileTypes(['pdf OR x', '', 42, null, 'toolongextension'])).toEqual([]);
      expect(normalizeFileTypes('pdf')).toEqual([]);
    });
  });

  describe('author email', () => {
    it('pins the author to one person by email', () => {
      expect(kql({ query: 'budget', author: 'John Doe', authorEmail: 'John.Doe@Contoso.com' })).toBe(
        '"budget" AND AuthorOWSUSER:"john.doe@contoso.com"'
      );
    });

    it('falls back to the display name when the email is invalid', () => {
      expect(kql({ query: 'budget', author: 'John Doe', authorEmail: 'john" OR x' })).toBe('"budget" AND DisplayAuthor:"John Doe"');
    });

    it('validates emails', () => {
      expect(normalizeEmail(' Ana.Silva@contoso.com ')).toBe('ana.silva@contoso.com');
      expect(normalizeEmail('ana silva@contoso.com')).toBe('');
      expect(normalizeEmail('a"b@contoso.com')).toBe('');
      expect(normalizeEmail(42)).toBe('');
    });
  });

  describe('normalizeProps', () => {
    it('falls back to defaults for unknown enum values', () => {
      expect(normalizeProps({ query: 'q', dateRange: 'decade', sortBy: 'size', vertical: 'emails', layout: 'grid' })).toEqual({
        query: 'q',
        vertical: 'documents',
        fileTypes: [],
        site: '',
        author: '',
        authorEmail: '',
        dateRange: 'any',
        modifiedFrom: '',
        modifiedTo: '',
        size: 'any',
        refinements: {},
        sortBy: 'relevance',
        layout: 'list'
      });
    });
  });

  describe('sanitizeText', () => {
    it('removes quotes and control characters and collapses spaces', () => {
      expect(sanitizeText('  “annual”\n\treport  ')).toBe('annual report');
    });

    it('caps the length', () => {
      expect(sanitizeText('a'.repeat(500)).length).toBe(200);
    });
  });

  describe('dateRangeStart', () => {
    it('counts days back from midnight UTC', () => {
      expect(dateRangeStart('week', NOW)).toBe('2026-12-06');
      expect(dateRangeStart('any', NOW)).toBeUndefined();
    });
  });

  describe('author and custom dates', () => {
    it('adds the author clause', () => {
      expect(kql({ query: 'budget', author: 'Ana Silva' })).toBe('"budget" AND DisplayAuthor:"Ana Silva"');
    });

    it('uses an explicit range instead of dateRange, swapping reversed dates', () => {
      expect(kql({ query: 'q', dateRange: 'month', modifiedFrom: '2026-05-31', modifiedTo: '2026-03-01' })).toBe(
        '"q" AND LastModifiedTime>=2026-03-01 AND LastModifiedTime<=2026-05-31'
      );
      expect(kql({ query: 'q', modifiedFrom: '2026-06-01' })).toBe('"q" AND LastModifiedTime>=2026-06-01');
      expect(normalizeProps({ modifiedTo: '2026-06-01' }).dateRange).toBe('custom');
    });

    it('rejects invalid dates', () => {
      expect(normalizeDate('2026-02-30')).toBe('');
      expect(normalizeDate('June 1')).toBe('');
      expect(normalizeDate('2026-06-01T10:00:00Z')).toBe('2026-06-01');
    });
  });

  describe('buildQueryString per vertical', () => {
    it('uses free text for people and a phrase for sites', () => {
      expect(buildQueryString(normalizeProps({ query: 'Ana Silva', vertical: 'people', fileTypes: ['pdf'] }))).toBe('Ana Silva');
      expect(buildQueryString(normalizeProps({ query: '', vertical: 'people' }))).toBe('*');
      expect(buildQueryString(normalizeProps({ query: 'finance', vertical: 'sites', author: 'x' }))).toBe('"finance"');
    });
  });
});

describe('PnP parity: KQL', () => {
  const NOW_: Date = new Date('2026-12-13T15:30:00Z');
  const CUSTOM: ISearchSettings = normalizeSettings({
    verticals: ['documents', 'news', 'pages', 'messages', 'external:kb'],
    externalSources: [{ key: 'kb', label: 'Knowledge base', connectionId: 'contosokb', fields: { title: 'title', url: 'url' } }],
    refiners: [{ kind: 'fileType' }, { kind: 'text', field: 'RefinableString00', label: 'Department' }]
  });
  const build = (raw: unknown, settings: ISearchSettings = CUSTOM): string =>
    buildQueryString(normalizeProps(raw, settings), { now: NOW_, settings });

  it('leaves folders out of documents by default', () => {
    expect(build({ query: 'budget' })).toBe('"budget" AND IsDocument:true');
    expect(build({ query: '' })).toBe('IsDocument:true');
  });

  it('ignores file types for news and pages (always .aspx)', () => {
    expect(build({ query: 'budget', vertical: 'news', fileTypes: ['xlsx'] })).toBe('"budget" AND FileType:aspx AND PromotedState:2');
  });

  it('filters news posts and pages, without the documents-only clause', () => {
    expect(build({ query: 'merger', vertical: 'news' })).toBe('"merger" AND FileType:aspx AND PromotedState:2');
    expect(build({ query: 'onboarding', vertical: 'pages', site: 'HR' })).toBe(
      '"onboarding" AND SiteTitle:"HR" AND FileType:aspx AND NOT PromotedState:2'
    );
  });

  it.each([
    ['small', 'Size<102400'],
    ['medium', 'Size>=102400 AND Size<1048576'],
    ['large', 'Size>=1048576 AND Size<10485760'],
    ['huge', 'Size>=10485760']
  ])('adds the %s size range', (size, clause) => {
    expect(build({ query: 'x', size })).toBe(`"x" AND ${clause} AND IsDocument:true`);
  });

  it('ignores an unknown size', () => {
    expect(normalizeProps({ query: 'x', size: 'giant' }, CUSTOM).size).toBe('any');
  });

  it('keeps refinements only for configured custom refiners, sanitized', () => {
    const props = normalizeProps({ query: 'x', refinements: { RefinableString00: 'Fin"ance', RefinableString99: 'x', 'bad field': 'y' } }, CUSTOM);
    expect(props.refinements).toEqual({ RefinableString00: 'Fin ance' });
    expect(build({ query: 'x', refinements: { RefinableString00: 'Finance' } })).toBe('"x" AND RefinableString00:"Finance" AND IsDocument:true');
  });

  it('accepts only verticals enabled in the settings', () => {
    expect(normalizeProps({ query: 'x', vertical: 'messages' }, CUSTOM).vertical).toBe('messages');
    expect(normalizeProps({ query: 'x', vertical: 'external:kb' }, CUSTOM).vertical).toBe('external:kb');
    expect(normalizeProps({ query: 'x', vertical: 'chat' }, CUSTOM).vertical).toBe('documents');
    expect(normalizeProps({ query: 'x', vertical: 'external:other' }, CUSTOM).vertical).toBe('documents');
  });

  it('sends plain text to messages, chat and connectors', () => {
    expect(build({ query: 'Q3 budget', vertical: 'messages', fileTypes: ['pdf'] })).toBe('Q3 budget');
    expect(build({ query: '', vertical: 'external:kb' })).toBe('*');
  });

  it('accepts the cards layout', () => {
    expect(normalizeProps({ query: 'x', layout: 'cards' }, CUSTOM).layout).toBe('cards');
  });
});
