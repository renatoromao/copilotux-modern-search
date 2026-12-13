import { normalizeSettings, type ISearchSettings } from '../settings/searchSettings';
import { availableVerticals, isDocumentLike, verticalSpec } from './verticals';

const SETTINGS: ISearchSettings = normalizeSettings({
  verticals: ['documents', 'news', 'pages', 'people', 'sites', 'messages', 'chat', 'external:kb'],
  externalSources: [{ key: 'kb', label: 'KB', connectionId: 'contosokb', fields: { title: 'title', url: 'url' } }]
});

describe('verticalSpec', () => {
  it('maps documents, news and pages to driveItem with filters and sort', () => {
    for (const v of ['documents', 'news', 'pages'] as const) {
      expect(verticalSpec(v, SETTINGS)).toMatchObject({ entityType: 'driveItem', documentLike: true, sortable: true, templated: true, spelling: true });
    }
  });

  it('follows the Graph limits for messages and chat', () => {
    expect(verticalSpec('messages', SETTINGS)).toMatchObject({ entityType: 'message', maxSize: 25, sortable: false, hasTotal: false, spelling: true });
    expect(verticalSpec('chat', SETTINGS)).toMatchObject({ entityType: 'chatMessage', maxSize: 25, sortable: false, spelling: false, preferUnknownEnums: true });
  });

  it('marks people as needing the Prefer header and without speller', () => {
    expect(verticalSpec('people', SETTINGS)).toMatchObject({ entityType: 'person', preferUnknownEnums: true, spelling: false, templated: false });
  });

  it('maps connectors to externalItem with their source', () => {
    expect(verticalSpec('external:kb', SETTINGS)).toMatchObject({ entityType: 'externalItem', resultKind: 'external', templated: true });
    expect(verticalSpec('external:kb', SETTINGS)?.source?.connectionId).toBe('contosokb');
    expect(verticalSpec('external:nope', SETTINGS)).toBeUndefined();
  });

  it('lists available verticals in the configured order', () => {
    expect(availableVerticals(SETTINGS)).toEqual(['documents', 'news', 'pages', 'people', 'sites', 'messages', 'chat', 'external:kb']);
    expect(availableVerticals(normalizeSettings())).toEqual(['documents', 'news', 'pages', 'people', 'sites']);
  });

  it('knows which verticals take document filters', () => {
    expect(['documents', 'news', 'pages', 'people', 'messages'].map((v) => isDocumentLike(v as never))).toEqual([true, true, true, false, false]);
  });
});
