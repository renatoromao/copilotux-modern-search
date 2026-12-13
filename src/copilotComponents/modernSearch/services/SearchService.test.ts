import type { INormalizedSearchProps } from '../models/ISearchProps';
import type { ISearchResult } from '../models/ISearchResult';
import {
  buildSearchRequest,
  buildThumbnailBatch,
  describeQuery,
  mapSearchResponse,
  matchingPeople,
  mapThumbnailBatch,
  SearchService,
  toSearchError,
  type GraphPost
} from './SearchService';

const PROPS: INormalizedSearchProps = {
  query: 'annual report', vertical: 'documents', fileTypes: ['pdf'], site: '', author: '', authorEmail: '', dateRange: 'any',
  modifiedFrom: '', modifiedTo: '', sortBy: 'relevance', layout: 'list'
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
    expect(request.query.queryString).toBe('"annual report" AND (FileType:pdf)');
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
    expect(sites.requests[0]).toEqual({ entityTypes: ['site'], query: { queryString: '"finance"' }, from: 0, size: 10 });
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
      queryString: '"annual report" AND (FileType:pdf)',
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
