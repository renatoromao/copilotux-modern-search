import type { INormalizedSearchProps, Vertical } from '../models/ISearchProps';
import type {
  IRefiner,
  ISearchError,
  ISearchResponse,
  ISearchResult,
  RefinerField,
  SearchErrorKind,
  VerticalCounts
} from '../models/ISearchResult';
import { AUTHOR_PROPERTY, buildQueryString } from './kqlBuilder';
import { extensionOf, siteNameFromUrl, stripExtension, summaryToHtml } from './textUtils';

/**
 * Posts a JSON body to a Microsoft Graph path and resolves with the parsed
 * response. Errors should carry `statusCode` (MSGraphClientV3 does) and, when
 * available, `headers` with Retry-After.
 */
export type GraphPost = (path: string, body: unknown) => Promise<unknown>;

export interface ISearchOptions {
  from: number;
  size: number;
  /** Request refiner aggregations (only needed in full screen). */
  includeRefiners: boolean;
  /** Reference date for relative date ranges. */
  now?: Date;
}

export interface ISearchServiceOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

export const SEARCH_PATH: string = '/search/query';
export const BATCH_PATH: string = '/$batch';

const ENTITY_TYPES: Record<Vertical, string> = {
  documents: 'driveItem',
  people: 'person',
  sites: 'site'
};

/**
 * Fields requested for documents. SiteTitle is a managed property and comes
 * back under resource.listItem.fields when the tenant exposes it; the site
 * name falls back to the URL otherwise.
 */
export const SEARCH_FIELDS: string[] = [
  'id',
  'name',
  'webUrl',
  'lastModifiedDateTime',
  'lastModifiedBy',
  'parentReference',
  'fileType',
  'SiteTitle'
];

export const REFINER_FIELDS: RefinerField[] = ['FileType', 'SiteTitle', AUTHOR_PROPERTY as RefinerField];

const RETRYABLE_STATUS: number[] = [429, 503, 504];
/** Graph $batch accepts at most 20 requests. */
const MAX_BATCH: number = 20;

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function buildSearchRequest(props: INormalizedSearchProps, options: ISearchOptions): unknown {
  const request: Record<string, unknown> = {
    entityTypes: [ENTITY_TYPES[props.vertical]],
    query: { queryString: buildQueryString(props, { now: options.now }) },
    from: options.from,
    size: options.size
  };
  if (props.vertical === 'documents') {
    request.fields = SEARCH_FIELDS;
    if (props.sortBy === 'modified') {
      request.sortProperties = [{ name: 'LastModifiedTime', isDescending: true }];
    }
    if (options.includeRefiners) {
      request.aggregations = REFINER_FIELDS.map((field) => ({
        field,
        size: 10,
        bucketDefinition: { sortBy: 'count', isDescending: true, minimumCount: 1 }
      }));
    }
  }
  return { requests: [request] };
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function str(value: any): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function mapDocument(hit: any, index: number): ISearchResult | undefined {
  const resource: any = hit?.resource ?? {};
  const fields: any = resource.listItem?.fields ?? {};
  const name: string = str(resource.name) ?? str(fields.name) ?? str(fields.fileName) ?? '';
  const webUrl: string | undefined = str(resource.webUrl) ?? str(fields.path);
  if (!webUrl) {
    return undefined;
  }
  const fileType: string = (str(fields.fileType) ?? str(resource.fileType) ?? extensionOf(name)).toLowerCase();
  return {
    id: str(hit.hitId) ?? str(resource.id) ?? `${index}-${webUrl}`,
    kind: 'document',
    name,
    title: stripExtension(name) || name || webUrl,
    webUrl,
    fileType,
    siteName: str(fields.siteTitle) ?? str(fields.SiteTitle) ?? siteNameFromUrl(webUrl),
    author: str(resource.lastModifiedBy?.user?.displayName) ?? str(resource.createdBy?.user?.displayName),
    modified: str(resource.lastModifiedDateTime),
    summaryHtml: summaryToHtml(str(hit.summary)),
    driveId: str(resource.parentReference?.driveId),
    itemId: str(resource.id)
  };
}

function mapPerson(hit: any, index: number): ISearchResult | undefined {
  const r: any = hit?.resource ?? {};
  const name: string | undefined = str(r.displayName) ?? [str(r.givenName), str(r.surname)].filter(Boolean).join(' ');
  if (!name) {
    return undefined;
  }
  const email: string | undefined =
    str(r.emailAddresses?.[0]?.address) ?? str(r.scoredEmailAddresses?.[0]?.address) ?? str(r.userPrincipalName);
  return {
    id: str(hit.hitId) ?? str(r.id) ?? `${index}-${name}`,
    kind: 'person',
    name,
    title: name,
    webUrl: '',
    fileType: '',
    email,
    jobTitle: str(r.jobTitle),
    department: str(r.department),
    officeLocation: str(r.officeLocation),
    phone: str(r.phones?.[0]?.number)
  };
}

function mapSite(hit: any, index: number): ISearchResult | undefined {
  const r: any = hit?.resource ?? {};
  const webUrl: string | undefined = str(r.webUrl);
  if (!webUrl) {
    return undefined;
  }
  const name: string = str(r.displayName) ?? str(r.name) ?? siteNameFromUrl(webUrl) ?? webUrl;
  return {
    id: str(hit.hitId) ?? str(r.id) ?? `${index}-${webUrl}`,
    kind: 'site',
    name,
    title: name,
    webUrl,
    fileType: '',
    description: str(r.description),
    modified: str(r.lastModifiedDateTime) ?? str(r.createdDateTime),
    summaryHtml: summaryToHtml(str(hit.summary))
  };
}

const MAPPERS: Record<Vertical, (hit: any, index: number) => ISearchResult | undefined> = {
  documents: mapDocument,
  people: mapPerson,
  sites: mapSite
};

function mapRefiner(aggregation: any): IRefiner | undefined {
  const field: string | undefined = str(aggregation?.field);
  const known: RefinerField | undefined = REFINER_FIELDS.find(
    (f) => f.toLowerCase() === field?.toLowerCase()
  );
  if (!known) {
    return undefined;
  }
  const buckets: IRefiner['buckets'] = (Array.isArray(aggregation.buckets) ? aggregation.buckets : [])
    .filter((b: any) => str(b?.key) && typeof b.count === 'number')
    .map((b: any) => ({ key: known === 'FileType' ? b.key.toLowerCase() : b.key, count: b.count }));
  return { field: known, buckets };
}

/** Maps the raw Graph /search/query response to the component's model. */
export function mapSearchResponse(raw: any, vertical: Vertical = 'documents'): ISearchResponse {
  const container: any = raw?.value?.[0]?.hitsContainers?.[0];
  if (!container) {
    return { results: [], total: 0, moreResultsAvailable: false, refiners: [] };
  }
  const hits: any[] = Array.isArray(container.hits) ? container.hits : [];
  const results: ISearchResult[] = hits
    .map(MAPPERS[vertical])
    .filter((r): r is ISearchResult => r !== undefined);
  const refiners: IRefiner[] = (Array.isArray(container.aggregations) ? container.aggregations : [])
    .map(mapRefiner)
    .filter((r: IRefiner | undefined): r is IRefiner => r !== undefined);
  return {
    results,
    total: typeof container.total === 'number' ? container.total : results.length,
    moreResultsAvailable: container.moreResultsAvailable === true,
    refiners
  };
}

/** What the component sends to Graph, in readable form, for the "Show query" panel. */
export interface IQueryDescription {
  entityType: string;
  queryString: string;
  sort?: string;
}

export function describeQuery(props: INormalizedSearchProps, now?: Date): IQueryDescription {
  return {
    entityType: ENTITY_TYPES[props.vertical],
    queryString: buildQueryString(props, { now }),
    sort: props.vertical === 'documents' && props.sortBy === 'modified' ? 'LastModifiedTime desc' : undefined
  };
}

function nameTokens(value: string): string[] {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[\s.,'-]+/)
    .filter(Boolean);
}

/**
 * People whose display name contains every word of the author name, ignoring
 * case and accents: "John Doe" matches "John Doe" and "John A. Doe", not
 * "John Doerr". People without an email are left out (they can't be pinned).
 */
export function matchingPeople(author: string, people: ISearchResult[]): ISearchResult[] {
  const wanted: string[] = nameTokens(author);
  if (wanted.length === 0) {
    return [];
  }
  const seen: Set<string> = new Set();
  return people.filter((p) => {
    const email: string | undefined = p.email?.toLowerCase();
    if (p.kind !== 'person' || !email || seen.has(email)) {
      return false;
    }
    const have: string[] = nameTokens(p.name);
    if (!wanted.every((w) => have.indexOf(w) !== -1)) {
      return false;
    }
    seen.add(email);
    return true;
  });
}

/** Builds a Graph $batch body asking for the medium thumbnail of each document. */
export function buildThumbnailBatch(results: ISearchResult[]): { requests: Array<{ id: string; method: string; url: string }> } {
  return {
    requests: results
      .filter((r) => r.driveId && r.itemId)
      .slice(0, MAX_BATCH)
      .map((r) => ({
        id: r.id,
        method: 'GET',
        url: `/drives/${encodeURIComponent(r.driveId as string)}/items/${encodeURIComponent(r.itemId as string)}/thumbnails?$select=medium`
      }))
  };
}

/** Result id → thumbnail URL, for the batch responses that have one. */
export function mapThumbnailBatch(raw: any): Record<string, string> {
  const out: Record<string, string> = {};
  for (const response of Array.isArray(raw?.responses) ? raw.responses : []) {
    const url: string | undefined = str(response?.body?.value?.[0]?.medium?.url);
    if (response?.status === 200 && str(response.id) && url) {
      out[response.id] = url;
    }
  }
  return out;
}

function statusOf(error: any): number | undefined {
  const status: unknown = error?.statusCode ?? error?.status;
  return typeof status === 'number' && status > 0 ? status : undefined;
}

function retryAfterMs(error: any): number | undefined {
  const headers: any = error?.headers;
  const value: unknown = typeof headers?.get === 'function' ? headers.get('Retry-After') : headers?.['retry-after'];
  const seconds: number = Number(value);
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 30) * 1000 : undefined;
}

export function toSearchError(error: any): ISearchError {
  const status: number | undefined = statusOf(error);
  let kind: SearchErrorKind = 'unknown';
  if (status === 401 || status === 403) {
    kind = 'forbidden';
  } else if (status === 429 || status === 503 || status === 504) {
    kind = 'throttled';
  } else if (status === 400) {
    kind = 'badRequest';
  } else if (status === undefined && (error?.name === 'TypeError' || /network|fetch/i.test(String(error?.message)))) {
    kind = 'network';
  }
  return { kind, status, message: str(error?.message) ?? String(error) };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export function isSearchError(value: unknown): value is ISearchError {
  return value !== null && typeof value === 'object' && 'kind' in value && 'message' in value;
}

/** Searches SharePoint, OneDrive and people through Graph, with retry and backoff on throttling. */
export class SearchService {
  private readonly _post: GraphPost;
  private readonly _maxRetries: number;
  private readonly _baseDelayMs: number;
  private readonly _sleep: (ms: number) => Promise<void>;

  public constructor(post: GraphPost, options: ISearchServiceOptions = {}) {
    this._post = post;
    this._maxRetries = options.maxRetries ?? 3;
    this._baseDelayMs = options.baseDelayMs ?? 500;
    this._sleep = options.sleep ?? defaultSleep;
  }

  /** Resolves with results or rejects with an ISearchError. */
  public async search(props: INormalizedSearchProps, options: ISearchOptions): Promise<ISearchResponse> {
    const raw: unknown = await this._postWithRetry(SEARCH_PATH, buildSearchRequest(props, options));
    return mapSearchResponse(raw, props.vertical);
  }

  /** Result totals for each vertical (failures are left out), for the tab badges. */
  public async countVerticals(props: INormalizedSearchProps, verticals: readonly Vertical[]): Promise<VerticalCounts> {
    const counts: VerticalCounts = {};
    await Promise.all(
      verticals.map(async (vertical) => {
        try {
          const response: ISearchResponse = await this.search({ ...props, vertical }, { from: 0, size: 1, includeRefiners: false });
          counts[vertical] = response.total;
        } catch {
          // a missing badge is fine
        }
      })
    );
    return counts;
  }

  /** People whose name matches the author filter (see matchingPeople). Never rejects. */
  public async findAuthors(author: string): Promise<ISearchResult[]> {
    if (!author) {
      return [];
    }
    try {
      const response: ISearchResponse = await this.search(
        { query: author, vertical: 'people' } as INormalizedSearchProps,
        { from: 0, size: 10, includeRefiners: false }
      );
      return matchingPeople(author, response.results);
    } catch {
      return [];
    }
  }

  /** Medium thumbnails for documents, by result id. Never rejects. */
  public async getThumbnails(results: ISearchResult[]): Promise<Record<string, string>> {
    const batch: ReturnType<typeof buildThumbnailBatch> = buildThumbnailBatch(results);
    if (batch.requests.length === 0) {
      return {};
    }
    try {
      return mapThumbnailBatch(await this._postWithRetry(BATCH_PATH, batch));
    } catch {
      return {};
    }
  }

  /** Short-lived embeddable preview URL for a document, or undefined when Graph can't preview it. */
  public async getPreviewUrl(result: ISearchResult): Promise<string | undefined> {
    if (!result.driveId || !result.itemId) {
      return undefined;
    }
    const path: string = `/drives/${encodeURIComponent(result.driveId)}/items/${encodeURIComponent(result.itemId)}/preview`;
    try {
      const raw: { getUrl?: unknown } = (await this._postWithRetry(path, {})) as { getUrl?: unknown };
      return typeof raw?.getUrl === 'string' && raw.getUrl ? raw.getUrl : undefined;
    } catch {
      return undefined;
    }
  }

  private async _postWithRetry(path: string, body: unknown): Promise<unknown> {
    for (let attempt: number = 0; ; attempt++) {
      try {
        return await this._post(path, body);
      } catch (error) {
        const status: number | undefined = statusOf(error);
        if (attempt >= this._maxRetries || status === undefined || RETRYABLE_STATUS.indexOf(status) === -1) {
          throw toSearchError(error);
        }
        const delay: number = retryAfterMs(error) ?? this._baseDelayMs * Math.pow(2, attempt);
        await this._sleep(delay);
      }
    }
  }
}
