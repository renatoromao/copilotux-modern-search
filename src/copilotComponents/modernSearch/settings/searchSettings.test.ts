import { DEFAULT_SETTINGS, externalSourceFor, isBuiltIn, normalizeSettings, textRefiners, type ISearchSettings } from './searchSettings';

const KB = { key: 'kb', label: 'Knowledge base', connectionId: 'contosokb', fields: { title: 'title', url: 'url', description: 'summary' } };

describe('normalizeSettings', () => {
  it('returns the defaults when nothing is overridden', () => {
    expect(normalizeSettings()).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings({})).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps valid overrides', () => {
    const s: ISearchSettings = normalizeSettings({
      queryTemplate: '{searchTerms} Path:"https://contoso.sharepoint.com/sites/hr"',
      documentsOnly: false,
      promotedResults: true,
      verticals: ['documents', 'messages', 'external:kb'],
      externalSources: [KB],
      refiners: [{ kind: 'date' }, { kind: 'text', field: 'RefinableString00', label: 'Department' }]
    });
    expect(s.queryTemplate).toBe('{searchTerms} Path:"https://contoso.sharepoint.com/sites/hr"');
    expect(s.documentsOnly).toBe(false);
    expect(s.promotedResults).toBe(true);
    expect(s.verticals).toEqual(['documents', 'messages', 'external:kb']);
    expect(s.externalSources).toEqual([{ ...KB, fields: { ...KB.fields, modified: undefined } }]);
    expect(s.refiners).toEqual([{ kind: 'date' }, { kind: 'text', field: 'RefinableString00', label: 'Department' }]);
  });

  it('rejects a query template without {searchTerms}', () => {
    expect(normalizeSettings({ queryTemplate: 'Path:"x"' }).queryTemplate).toBe('{searchTerms}');
  });

  it('drops unknown, duplicate and unconfigured verticals and always keeps documents', () => {
    const s: ISearchSettings = normalizeSettings({
      verticals: ['people', 'people', 'videos', 'external:missing'] as unknown as ISearchSettings['verticals']
    });
    expect(s.verticals).toEqual(['documents', 'people']);
  });

  it('drops invalid connectors', () => {
    const bad = [
      { ...KB, key: 'has space' },
      { ...KB, connectionId: 'x' },
      { ...KB, fields: { title: 'title' } },
      { ...KB, fields: { title: 'bad field', url: 'url' } },
      'nope'
    ];
    expect(normalizeSettings({ externalSources: bad as unknown as ISearchSettings['externalSources'] }).externalSources).toEqual([]);
  });

  it('drops invalid and duplicate refiners', () => {
    const s: ISearchSettings = normalizeSettings({
      refiners: [
        { kind: 'size' },
        { kind: 'size' },
        { kind: 'text', field: 'RefinableString00' },
        { kind: 'text', field: 'RefinableString00', label: 'Dup' },
        { kind: 'text', field: 'drop table' },
        { kind: 'colour' }
      ] as unknown as ISearchSettings['refiners']
    });
    expect(s.refiners).toEqual([{ kind: 'size' }, { kind: 'text', field: 'RefinableString00', label: 'RefinableString00' }]);
  });

  it('ignores values of the wrong type', () => {
    const s: ISearchSettings = normalizeSettings({ documentsOnly: 'yes', verticals: 'people' } as unknown as Partial<ISearchSettings>);
    expect(s.documentsOnly).toBe(true);
    expect(s.verticals).toEqual(DEFAULT_SETTINGS.verticals);
  });
});

describe('settings helpers', () => {
  const s: ISearchSettings = normalizeSettings({
    verticals: ['documents', 'external:kb'],
    externalSources: [KB],
    refiners: [{ kind: 'fileType' }, { kind: 'text', field: 'RefinableString01', label: 'Region' }]
  });

  it('finds connectors by vertical', () => {
    expect(externalSourceFor('external:kb', s)?.connectionId).toBe('contosokb');
    expect(externalSourceFor('documents', s)).toBeUndefined();
  });

  it('tells built-in verticals apart', () => {
    expect(isBuiltIn('news')).toBe(true);
    expect(isBuiltIn('external:kb')).toBe(false);
  });

  it('lists custom refiners', () => {
    expect(textRefiners(s)).toEqual([{ field: 'RefinableString01', label: 'Region' }]);
  });
});
