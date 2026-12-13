import type { INormalizedSearchProps } from '../models/ISearchProps';
import type { ISearchResult } from '../models/ISearchResult';
import { normalizeSettings, type ISearchSettings } from '../settings/searchSettings';
import {
  buildSearchRequest,
  buildPromotedRequest,
  buildThumbnailBatch,
  describeQuery,
  mapPromotedResponse,
  mapSearchResponse,
  matchingPeople,
  refinerFields,
  requestHeaders,
  suggestedTerms,
  mapThumbnailBatch,
  SearchService,
  toSearchError,
  type GraphPost
} from './SearchService';

const PROPS: INormalizedSearchProps = {
  query: 'annual report', vertical: 'documents', fileTypes: ['pdf'], site: '', author: '', authorEmail: '', dateRange: 'any',
  modifiedFrom: '', modifiedTo: '', size: 'any', refinements: {}, sortBy: 'relevance', layout: 'list'
};

const GRAPH_RESPONSE = {
  value: [
    {
      hitsContainers: [
        {
          total: 12,
          moreResultsAvailable: true,
          hits: [
            {
              hitId: 'a1',
              summary: 'About <c0>annual</c0> <c0>report</c0> <script>x</script><ddd/>',
              resource: {
                name: 'Annual Report 2026.pdf',
                webUrl: 'https://contoso.sharepoint.com/sites/Corporate%20Communications/Shared%20Documents/Annual%20Report%202026.pdf',
                lastModifiedDateTime: '2026-12-01T10:00:00Z',
                lastModifiedBy: { user: { displayName: 'Ana Silva' } },
                id: 'item-1',
                parentReference: { driveId: 'drive-1' }
              }
            },
            {
              hitId: 'a2',
              resource: {
                name: 'Plan.docx',
                webUrl: 'https://contoso-my.sharepoint.com/personal/ana/Documents/Plan.docx',
                listItem: { fields: { siteTitle: 'Projects', fileType: 'DOCX' } }
              }
            },
            { hitId: 'no-url', resource: { name: 'broken' } }
          ],
          aggregations: [
            { field: 'FileType', buckets: [{ key: 'PDF', count: 10 }, { key: 'docx', count: 2 }] },
            { field: 'SiteTitle', buckets: [{ key: 'Corporate Communications', count: 12 }] },
            { field: 'Unknown', buckets: [] }
          ]
        }
      ]
    }
  ]
};

describe('buildSearchRequest', () => {
  it('builds a driveItem request with paging', () => {
    const body: any = buildSearchRequest(PROPS, { from: 10, size: 10, includeRefiners: false }); // eslint-disable-line @typescript-eslint/no-explicit-any
    const request = body.requests[0];
    expect(request.entityTypes).toEqual(['driveItem']);
    expect(request.query.queryString).toBe('"annual report" AND (FileType:pdf) AND IsDocument:true');
    expect(request.queryAlterationOptions).toEqual({ enableSuggestion: true, enableModification: false });
    expect(request.from).toBe(10);
    expect(request.size).toBe(10);
    expect(request.aggregations).toBeUndefined();
    expect(request.sortProperties).toBeUndefined();
  });

  it('adds refiners and date sorting when asked', () => {
    const body: any = buildSearchRequest({ ...PROPS, sortBy: 'modified' }, { from: 0, size: 10, includeRefiners: true }); // eslint-disable-line @typescript-eslint/no-explicit-any
    const request = body.requests[0];
    expect(request.aggregations.map((a: { field: string }) => a.field)).toEqual(['FileType', 'SiteTitle', 'DisplayAuthor']);
    expect(request.sortProperties).toEqual([{ name: 'LastModifiedTime', isDescending: true }]);
  });
});

describe('mapSearchResponse', () => {
  const mapped = mapSearchResponse(GRAPH_RESPONSE);

  it('maps hits and skips hits without a URL', () => {
    expect(mapped.total).toBe(12);
    expect(mapped.moreResultsAvailable).toBe(true);
    expect(mapped.results).toHaveLength(2);
    expect(mapped.results[0]).toMatchObject({
      id: 'a1',
      title: 'Annual Report 2026',
      fileType: 'pdf',
      siteName: 'Corporate Communications',
      author: 'Ana Silva',
      modified: '2026-12-01T10:00:00Z',
      kind: 'document',
      driveId: 'drive-1',
      itemId: 'item-1'
    });
  });

  it('prefers listItem fields', () => {
    expect(mapped.results[1]).toMatchObject({ fileType: 'docx', siteName: 'Projects' });
  });

  it('escapes the summary and keeps only the highlights', () => {
    expect(mapped.results[0].summaryHtml).toBe('About <mark>annual report</mark> &lt;script&gt;x&lt;/script&gt;…');
  });

  it('maps known refiners only and lower-cases file types', () => {
    expect(mapped.refiners).toEqual([
      { field: 'FileType', buckets: [{ key: 'pdf', count: 10 }, { key: 'docx', count: 2 }] },
      { field: 'SiteTitle', buckets: [{ key: 'Corporate Communications', count: 12 }] }
    ]);
  });

  it('handles an empty response', () => {
    expect(mapSearchResponse({ value: [] })).toEqual({ results: [], total: 0, moreResultsAvailable: false, refiners: [] });
  });
});

describe('SearchService', () => {
  const noSleep = jest.fn(() => Promise.resolve());

  beforeEach(() => noSleep.mockClear());

  it('posts to /search/query and maps the response', async () => {
    const post = jest.fn<Promise<unknown>, Parameters<GraphPost>>(() => Promise.resolve(GRAPH_RESPONSE));
    const result = await new SearchService(post, { sleep: noSleep }).search(PROPS, { from: 0, size: 5, includeRefiners: false });
    expect(post).toHaveBeenCalledWith('/search/query', expect.objectContaining({ requests: expect.any(Array) }));
    expect(result.results).toHaveLength(2);
  });

  it('retries 429 with backoff, honouring Retry-After', async () => {
    const post = jest
      .fn<Promise<unknown>, Parameters<GraphPost>>()
      .mockRejectedValueOnce({ statusCode: 429, headers: { get: () => '2' } })
      .mockRejectedValueOnce({ statusCode: 503 })
      .mockResolvedValueOnce(GRAPH_RESPONSE);
    const result = await new SearchService(post, { sleep: noSleep, baseDelayMs: 100 }).search(PROPS, { from: 0, size: 5, includeRefiners: false });
    expect(result.total).toBe(12);
    expect(noSleep.mock.calls).toEqual([[2000], [200]]);
  });

  it('gives up after maxRetries with a throttled error', async () => {
    const post = jest.fn<Promise<unknown>, Parameters<GraphPost>>(() => Promise.reject({ statusCode: 429, message: 'Too many' }));
    await expect(
      new SearchService(post, { sleep: noSleep, maxRetries: 2 }).search(PROPS, { from: 0, size: 5, includeRefiners: false })
    ).rejects.toEqual({ kind: 'throttled', status: 429, message: 'Too many' });
    expect(post).toHaveBeenCalledTimes(3);
  });

  it('does not retry 403', async () => {
    const post = jest.fn<Promise<unknown>, Parameters<GraphPost>>(() => Promise.reject({ statusCode: 403, message: 'Forbidden' }));
    await expect(new SearchService(post, { sleep: noSleep }).search(PROPS, { from: 0, size: 5, includeRefiners: false })).rejects.toMatchObject({
      kind: 'forbidden'
    });
    expect(post).toHaveBeenCalledTimes(1);
  });
});

describe('toSearchError', () => {
  it('classifies errors', () => {
    expect(toSearchError({ statusCode: 400, message: 'bad' }).kind).toBe('badRequest');
    expect(toSearchError(new TypeError('Failed to fetch')).kind).toBe('network');
    expect(toSearchError('boom')).toEqual({ kind: 'unknown', status: undefined, message: 'boom' });
  });
});

describe('people and sites', () => {
  it('builds person and site requests without document filters', () => {
    const people: any = buildSearchRequest({ ...PROPS, vertical: 'people', query: 'Ana' }, { from: 0, size: 12, includeRefiners: true }); // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(people.requests[0]).toEqual({ entityTypes: ['person'], query: { queryString: 'Ana' }, from: 0, size: 12 });
    const sites: any = buildSearchRequest({ ...PROPS, vertical: 'sites', query: 'finance' }, { from: 0, size: 10, includeRefiners: true }); // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(sites.requests[0]).toEqual({
      entityTypes: ['site'],
      query: { queryString: '"finance"' },
      from: 0,
      size: 10,
      queryAlterationOptions: { enableSuggestion: true, enableModification: false }
    });
  });

  it('maps people', () => {
    const raw = { value: [{ hitsContainers: [{ total: 1, hits: [{ hitId: 'p1', resource: {
      displayName: 'Ana Silva', jobTitle: 'Analyst', department: 'Finance', emailAddresses: [{ address: 'ana@contoso.com' }]
    } }] }] }] };
    expect(mapSearchResponse(raw, 'people').results[0]).toMatchObject({
      kind: 'person', name: 'Ana Silva', jobTitle: 'Analyst', department: 'Finance', email: 'ana@contoso.com'
    });
  });

  it('maps sites', () => {
    const raw = { value: [{ hitsContainers: [{ total: 1, hits: [{ hitId: 's1', resource: {
      displayName: 'Finance', webUrl: 'https://contoso.sharepoint.com/sites/Finance', description: 'Budgets and reports'
    } }] }] }] };
    expect(mapSearchResponse(raw, 'sites').results[0]).toMatchObject({
      kind: 'site', name: 'Finance', webUrl: 'https://contoso.sharepoint.com/sites/Finance', description: 'Budgets and reports'
    });
  });
});

describe('thumbnails and preview', () => {
  const doc = mapSearchResponse(GRAPH_RESPONSE).results[0];

  it('batches thumbnail requests for documents with a drive item', () => {
    expect(buildThumbnailBatch([doc, { ...doc, id: 'x', driveId: undefined }])).toEqual({
      requests: [{ id: 'a1', method: 'GET', url: '/drives/drive-1/items/item-1/thumbnails?$select=medium' }]
    });
  });

  it('maps batch responses and skips failures', () => {
    expect(mapThumbnailBatch({ responses: [
      { id: 'a1', status: 200, body: { value: [{ medium: { url: 'https://thumb/1' } }] } },
      { id: 'a2', status: 404, body: {} }
    ] })).toEqual({ a1: 'https://thumb/1' });
  });

  it('gets a preview URL and returns undefined on failure', async () => {
    const ok = jest.fn<Promise<unknown>, Parameters<GraphPost>>(() => Promise.resolve({ getUrl: 'https://preview' }));
    await expect(new SearchService(ok).getPreviewUrl(doc)).resolves.toBe('https://preview');
    expect(ok).toHaveBeenCalledWith('/drives/drive-1/items/item-1/preview', {});
    const fail = jest.fn<Promise<unknown>, Parameters<GraphPost>>(() => Promise.reject({ statusCode: 404 }));
    await expect(new SearchService(fail).getPreviewUrl(doc)).resolves.toBeUndefined();
  });

  it('counts each vertical', async () => {
    const post = jest.fn<Promise<unknown>, Parameters<GraphPost>>((_path, body: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
      const type: string = body.requests[0].entityTypes[0];
      return Promise.resolve({ value: [{ hitsContainers: [{ total: type === 'person' ? 3 : type === 'site' ? 2 : 12, hits: [] }] }] });
    });
    await expect(new SearchService(post).countVerticals(PROPS, ['documents', 'people', 'sites'])).resolves.toEqual({ documents: 12, people: 3, sites: 2 });
  });
});

describe('describeQuery', () => {
  it('shows the entity, KQL and sort sent to Graph', () => {
    expect(describeQuery({ ...PROPS, sortBy: 'modified' })).toEqual({
      entityType: 'driveItem',
      queryString: '"annual report" AND (FileType:pdf) AND IsDocument:true',
      sort: 'LastModifiedTime desc'
    });
    expect(describeQuery({ ...PROPS, vertical: 'people', query: 'power bi' })).toEqual({
      entityType: 'person',
      queryString: 'power bi',
      sort: undefined
    });
  });
});

describe('matchingPeople', () => {
  const person = (name: string, email?: string): ISearchResult => ({ id: name + email, kind: 'person', name, title: name, webUrl: '', fileType: '', email });
  const PEOPLE: ISearchResult[] = [
    person('John Doe', 'john.doe@contoso.com'),
    person('John A. Doe', 'jdoe@contoso.com'),
    person('Jóhn Doe', 'john.doe2@contoso.com'),
    person('John Doerr', 'john.doerr@contoso.com'),
    person('John Doe', 'JOHN.DOE@contoso.com'),
    person('John Doe')
  ];

  it('keeps people whose name has every word, ignoring case and accents', () => {
    expect(matchingPeople('john doe', PEOPLE).map((p) => p.email)).toEqual([
      'john.doe@contoso.com',
      'jdoe@contoso.com',
      'john.doe2@contoso.com'
    ]);
  });

  it('returns nothing for an empty name', () => {
    expect(matchingPeople('  ', PEOPLE)).toEqual([]);
  });
});

describe('SearchService.findAuthors', () => {
  it('searches people by the author name and filters the matches', async () => {
    const calls: unknown[] = [];
    const post: GraphPost = async (_path, body) => {
      calls.push(body);
      return {
        value: [{ hitsContainers: [{ total: 2, hits: [
          { hitId: '1', resource: { displayName: 'John Doe', emailAddresses: [{ address: 'john.doe@contoso.com' }] } },
          { hitId: '2', resource: { displayName: 'Johnny Doherty', emailAddresses: [{ address: 'jd@contoso.com' }] } }
        ] }] }]
      };
    };
    const found: ISearchResult[] = await new SearchService(post).findAuthors('John Doe');
    expect(found.map((p) => p.email)).toEqual(['john.doe@contoso.com']);
    expect(calls).toEqual([{ requests: [{ entityTypes: ['person'], query: { queryString: 'John Doe' }, from: 0, size: 10 }] }]);
  });

  it('never rejects', async () => {
    const post: GraphPost = () => Promise.reject(Object.assign(new Error('no'), { statusCode: 403 }));
    await expect(new SearchService(post, { maxRetries: 0 }).findAuthors('John Doe')).resolves.toEqual([]);
  });
});

/* eslint-disable @typescript-eslint/no-explicit-any */
describe('PnP parity: requests', () => {
  const SETTINGS: ISearchSettings = normalizeSettings({
    queryTemplate: '{searchTerms} Path:"https://contoso.sharepoint.com/sites/hr"',
    promotedResults: true,
    verticals: ['documents', 'news', 'messages', 'chat', 'external:kb'],
    externalSources: [{ key: 'kb', label: 'Knowledge base', connectionId: 'contosokb', fields: { title: 'title', url: 'url', description: 'summary', modified: 'updated' } }],
    refiners: [{ kind: 'fileType' }, { kind: 'size' }, { kind: 'date' }, { kind: 'text', field: 'RefinableString00', label: 'Department' }]
  });
  const req = (props: Partial<typeof PROPS>, includeRefiners: boolean = false): any =>
    (buildSearchRequest({ ...PROPS, ...props }, { from: 0, size: 50, includeRefiners }, SETTINGS) as any).requests[0];

  it('applies the query template to templated verticals only', () => {
    expect(req({}).query.queryTemplate).toBe('{searchTerms} Path:"https://contoso.sharepoint.com/sites/hr"');
    expect(req({ vertical: 'messages' }).query.queryTemplate).toBeUndefined();
    expect(req({ vertical: 'people' }).query.queryTemplate).toBeUndefined();
  });

  it('aggregates the configured refiners, without size and date', () => {
    expect(req({}, true).aggregations.map((a: any) => a.field)).toEqual(['FileType', 'RefinableString00']);
    expect(refinerFields(SETTINGS)).toEqual(['FileType', 'RefinableString00']);
  });

  it('caps messages at 25 and never sorts or aggregates them', () => {
    const r = req({ vertical: 'messages', sortBy: 'modified' }, true);
    expect(r).toMatchObject({ entityTypes: ['message'], size: 25, fields: ['subject', 'from', 'bodyPreview', 'receivedDateTime', 'webLink'] });
    expect(r.sortProperties).toBeUndefined();
    expect(r.aggregations).toBeUndefined();
  });

  it('asks Graph for chat messages with the Prefer header and no speller', () => {
    const r = req({ vertical: 'chat' });
    expect(r.entityTypes).toEqual(['chatMessage']);
    expect(r.queryAlterationOptions).toBeUndefined();
    expect(requestHeaders('chat', SETTINGS)).toEqual({ Prefer: 'include-unknown-enum-members' });
    expect(requestHeaders('people', SETTINGS)).toEqual({ Prefer: 'include-unknown-enum-members' });
    expect(requestHeaders('documents', SETTINGS)).toBeUndefined();
  });

  it('targets the connection for connector verticals', () => {
    expect(req({ vertical: 'external:kb', query: 'vpn' })).toMatchObject({
      entityTypes: ['externalItem'],
      contentSources: ['/external/connections/contosokb'],
      fields: ['title', 'url', 'summary', 'updated'],
      query: { queryString: 'vpn' }
    });
  });

  it('turns spelling suggestions off in the settings', () => {
    const off: ISearchSettings = normalizeSettings({ spellingSuggestions: false });
    expect((buildSearchRequest(PROPS, { from: 0, size: 10, includeRefiners: false }, off) as any).requests[0].queryAlterationOptions).toBeUndefined();
    expect(req({ query: '' }).queryAlterationOptions).toBeUndefined();
  });

  it('describes template and source in the query panel', () => {
    expect(describeQuery({ ...PROPS, vertical: 'external:kb', query: 'vpn' }, undefined, SETTINGS)).toEqual({
      entityType: 'externalItem',
      queryString: 'vpn',
      queryTemplate: '{searchTerms} Path:"https://contoso.sharepoint.com/sites/hr"',
      contentSource: '/external/connections/contosokb'
    });
  });

  it('builds the bookmarks and acronyms request', () => {
    expect(buildPromotedRequest('VPN')).toEqual({ requests: [{ entityTypes: ['bookmark', 'acronym'], query: { queryString: 'VPN' }, from: 0, size: 3 }] });
  });
});

describe('PnP parity: responses', () => {
  const SETTINGS: ISearchSettings = normalizeSettings({
    verticals: ['documents', 'messages', 'chat', 'external:kb'],
    externalSources: [{ key: 'kb', label: 'Knowledge base', connectionId: 'contosokb', fields: { title: 'title', url: 'url', description: 'summary', modified: 'updated' } }],
    refiners: [{ kind: 'text', field: 'RefinableString00', label: 'Department' }]
  });
  const wrap = (hits: any[], extra: any = {}): any => ({ value: [{ hitsContainers: [{ total: hits.length, hits, ...extra }] }] });

  it('maps Outlook messages', () => {
    const r = mapSearchResponse(wrap([{
      hitId: 'm1',
      summary: 'The <c0>budget</c0> is approved<ddd/>',
      resource: { subject: 'Q3 budget', from: { emailAddress: { name: 'Ana Silva' } }, receivedDateTime: '2026-12-01T10:00:00Z', webLink: 'https://outlook.office.com/m1' }
    }]), 'messages', SETTINGS).results[0];
    expect(r).toMatchObject({
      kind: 'message', messageSource: 'mail', title: 'Q3 budget', author: 'Ana Silva',
      modified: '2026-12-01T10:00:00Z', webUrl: 'https://outlook.office.com/m1', summaryHtml: 'The <mark>budget</mark> is approved…'
    });
  });

  it('maps Teams messages, using the summary as the title when there is no subject', () => {
    const r = mapSearchResponse(wrap([{
      hitId: 'c1',
      summary: 'Can you send the <c0>budget</c0> deck before the meeting tomorrow morning please',
      resource: { from: { emailAddress: { name: 'Marco Rossi' } }, createdDateTime: '2026-12-02T09:00:00Z', webUrl: 'https://teams.microsoft.com/l/message/1' }
    }]), 'chat', SETTINGS).results[0];
    expect(r).toMatchObject({ kind: 'message', messageSource: 'teams', author: 'Marco Rossi', webUrl: 'https://teams.microsoft.com/l/message/1' });
    expect(r.title).toBe('Can you send the budget deck before the meeting tomorrow morning please');
  });

  it('escapes a message body preview when there is no summary', () => {
    const r = mapSearchResponse(wrap([{ resource: { subject: 'Hi', bodyPreview: '<b>x</b> & y' } }]), 'messages', SETTINGS).results[0];
    expect(r.summaryHtml).toBe('x &amp; y');
  });

  it('maps connector items through the configured fields and skips unsafe URLs', () => {
    const res = mapSearchResponse(wrap([
      { hitId: 'e1', resource: { properties: { title: 'Reset your VPN', url: 'https://kb.contoso.com/1', summary: 'Steps to reset', updated: '2026-11-30T00:00:00Z' } } },
      { hitId: 'e2', resource: { properties: { title: 'Bad', url: 'javascript:alert(1)' } } },
      { hitId: 'e3', resource: { properties: { url: 'https://kb.contoso.com/3' } } }
    ]), 'external:kb', SETTINGS);
    expect(res.results).toHaveLength(1);
    expect(res.results[0]).toMatchObject({
      kind: 'external', title: 'Reset your VPN', webUrl: 'https://kb.contoso.com/1', sourceLabel: 'Knowledge base',
      description: 'Steps to reset', modified: '2026-11-30T00:00:00Z'
    });
  });

  it('maps custom refiners from the settings', () => {
    const res = mapSearchResponse(wrap([], { aggregations: [
      { field: 'RefinableString00', buckets: [{ key: 'Finance', count: 4 }] },
      { field: 'FileType', buckets: [{ key: 'pdf', count: 1 }] }
    ] }), 'documents', SETTINGS);
    expect(res.refiners).toEqual([{ field: 'RefinableString00', buckets: [{ key: 'Finance', count: 4 }] }]);
  });

  describe('suggestedTerms', () => {
    const alteration = (altered: string, type: string = 'Suggestion'): any => ({
      value: [{ queryAlterationResponse: { originalQueryString: 'x', queryAlterationType: type, queryAlteration: { alteredQueryString: altered } } }]
    });

    it('takes the quoted phrase from the altered KQL', () => {
      expect(suggestedTerms(alteration('"annual budget" AND (FileType:pdf) AND IsDocument:true'), 'anual budgt')).toBe('annual budget');
    });

    it('takes plain altered queries as they are', () => {
      expect(suggestedTerms(alteration('quarterly budget', 'suggestion'), 'quartely budget')).toBe('quarterly budget');
    });

    it('ignores modifications, unchanged terms and KQL without a phrase', () => {
      expect(suggestedTerms(alteration('"budget"', 'Modification'), 'budgt')).toBeUndefined();
      expect(suggestedTerms(alteration('"Budget" AND IsDocument:true'), 'budget')).toBeUndefined();
      expect(suggestedTerms(alteration('FileType:pdf'), 'budgt')).toBeUndefined();
      expect(suggestedTerms({}, 'budgt')).toBeUndefined();
      expect(suggestedTerms(alteration('"budget"'), '')).toBeUndefined();
    });

    it('is returned with the search response', () => {
      expect(mapSearchResponse({ ...wrap([]), value: [{ ...wrap([]).value[0], ...alteration('"budget"').value[0] }] }, 'documents', SETTINGS, 'budgt').suggestion).toBe('budget');
    });
  });

  it('maps bookmarks and acronyms defensively', () => {
    const promoted = mapPromotedResponse({ value: [{ hitsContainers: [
      { hits: [{ hitId: 'b1', resource: { '@odata.type': '#microsoft.graph.search.bookmark', displayName: 'VPN portal', description: 'Connect from home', webUrl: 'https://vpn.contoso.com' } }] },
      { hits: [
        { hitId: 'a1', resource: { '@odata.type': '#microsoft.graph.search.acronym', displayName: 'VPN', standsFor: 'Virtual Private Network' } },
        { hitId: 'x', resource: { description: 'no title' } },
        { hitId: 'b2', resource: { displayName: 'Bad link', webUrl: 'javascript:alert(1)' } }
      ] }
    ] }] });
    expect(promoted).toEqual([
      { id: 'b1', kind: 'bookmark', title: 'VPN portal', description: 'Connect from home', webUrl: 'https://vpn.contoso.com', standsFor: undefined },
      { id: 'a1', kind: 'acronym', title: 'VPN', description: undefined, webUrl: undefined, standsFor: 'Virtual Private Network' },
      { id: 'b2', kind: 'bookmark', title: 'Bad link', description: undefined, webUrl: undefined, standsFor: undefined }
    ]);
  });
});

describe('PnP parity: service', () => {
  it('sends the Prefer header for people and chat', async () => {
    const post = jest.fn<Promise<unknown>, Parameters<GraphPost>>(() => Promise.resolve({ value: [] }));
    const settings: ISearchSettings = normalizeSettings({ verticals: ['documents', 'chat'] });
    await new SearchService(post, { settings }).search({ ...PROPS, vertical: 'chat' }, { from: 0, size: 10, includeRefiners: false });
    expect(post.mock.calls[0][2]).toEqual({ Prefer: 'include-unknown-enum-members' });
    await new SearchService(post, { settings }).search(PROPS, { from: 0, size: 10, includeRefiners: false });
    expect(post.mock.calls[1]).toHaveLength(2);
  });

  it('only asks for promoted results when they are turned on', async () => {
    const post = jest.fn<Promise<unknown>, Parameters<GraphPost>>(() => Promise.resolve({ value: [{ hitsContainers: [{ hits: [{ resource: { displayName: 'VPN', standsFor: 'Virtual Private Network' } }] }] }] }));
    await expect(new SearchService(post).getPromoted('VPN')).resolves.toEqual([]);
    expect(post).not.toHaveBeenCalled();
    const on = new SearchService(post, { settings: normalizeSettings({ promotedResults: true }) });
    await expect(on.getPromoted('')).resolves.toEqual([]);
    await expect(on.getPromoted('VPN')).resolves.toHaveLength(1);
    expect(post.mock.calls[0][2]).toEqual({ Prefer: 'include-unknown-enum-members' });
  });

  it('never rejects for promoted results', async () => {
    const post: GraphPost = () => Promise.reject(Object.assign(new Error('no'), { statusCode: 403 }));
    await expect(new SearchService(post, { settings: normalizeSettings({ promotedResults: true }), maxRetries: 0 }).getPromoted('VPN')).resolves.toEqual([]);
  });

  it('skips verticals without a real total when counting', async () => {
    const post = jest.fn<Promise<unknown>, Parameters<GraphPost>>(() => Promise.resolve({ value: [{ hitsContainers: [{ total: 7, hits: [] }] }] }));
    const settings: ISearchSettings = normalizeSettings({ verticals: ['documents', 'messages', 'chat', 'news'] });
    await expect(new SearchService(post, { settings }).countVerticals(PROPS)).resolves.toEqual({ documents: 7, news: 7 });
  });
});
/* eslint-enable @typescript-eslint/no-explicit-any */
