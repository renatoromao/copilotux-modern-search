import type { INormalizedSearchProps, Vertical } from '../models/ISearchProps';
import type {
  IPromotedResult,
  IRefiner,
  ISearchError,
  ISearchResponse,
  ISearchResult,
  RefinerField,
  SearchErrorKind,
  VerticalCounts
} from '../models/ISearchResult';
import { SEARCH_SETTINGS, type IExternalSource, type ISearchSettings } from '../settings/searchSettings';
import { AUTHOR_PROPERTY, buildQueryString } from './kqlBuilder';
import { escapeHtml, extensionOf, siteNameFromUrl, stripExtension, summaryToHtml } from './textUtils';
import { availableVerticals, verticalSpec, type IVerticalSpec } from './verticals';

/**
 * Posts a JSON body to a Microsoft Graph path and resolves with the parsed
 * response. Errors should carry `statusCode` (MSGraphClientV3 does) and, when
 * available, `headers` with Retry-After.
 */
export type GraphPost = (path: string, body: unknown, headers?: Record<string, string>) => Promise<unknown>;

export interface ISearchOptions {
  from: number;
  size: number;
  /** Request refiner aggregations (only needed in full screen). */
  includeRefiners: boolean;
  /** Reference date for relative date ranges. */
  now?: Date;
}

export interface ISearchServiceOptions {
  /** Defaults to the tenant settings. */
  settings?: ISearchSettings;
  maxRetries?: number;
  baseDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

export const SEARCH_PATH: string = '/search/query';
export const BATCH_PATH: string = '/$batch';

/** Header Graph needs for person, chatMessage, bookmark and acronym. */
export const PREFER_UNKNOWN_ENUMS: Record<string, string> = { Prefer: 'include-unknown-enum-members' };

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

/** Fields requested for Outlook messages. */
export const MESSAGE_FIELDS: string[] = ['subject', 'from', 'bodyPreview', 'receivedDateTime', 'webLink'];

/** Managed properties to aggregate for the refiners in the settings (size and date use fixed ranges). */
export function refinerFields(settings: ISearchSettings): RefinerField[] {
  const fields: RefinerField[] = [];
  for (const r of settings.refiners) {
    const field: string | undefined =
      r.kind === 'fileType' ? 'FileType' : r.kind === 'site' ? 'SiteTitle' : r.kind === 'author' ? AUTHOR_PROPERTY : r.kind === 'text' ? r.field : undefined;
    if (field && fields.indexOf(field) === -1) {
      fields.push(field);
    }
  }
  return fields;
}

/** Spec for the props' vertical, falling back to documents for a connector that is no longer configured. */
function specFor(vertical: Vertical, settings: ISearchSettings): IVerticalSpec {
  return verticalSpec(vertical, settings) ?? (verticalSpec('documents', settings) as IVerticalSpec);
}

/** Extra headers Graph needs for the vertical, if any. */
export function requestHeaders(vertical: Vertical, settings: ISearchSettings = SEARCH_SETTINGS): Record<string, string> | undefined {
  return specFor(vertical, settings).preferUnknownEnums ? PREFER_UNKNOWN_ENUMS : undefined;
}

const RETRYABLE_STATUS: number[] = [429, 503, 504];
/** Graph $batch accepts at most 20 requests. */
const MAX_BATCH: number = 20;

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function buildSearchRequest(
  props: INormalizedSearchProps,
  options: ISearchOptions,
  settings: ISearchSettings = SEARCH_SETTINGS
): unknown {
  const spec: IVerticalSpec = specFor(props.vertical, settings);
  const query: Record<string, string> = { queryString: buildQueryString(props, { now: options.now, settings }) };
  if (spec.templated && settings.queryTemplate !== '{searchTerms}') {
    query.queryTemplate = settings.queryTemplate;
  }
  const request: Record<string, unknown> = {
    entityTypes: [spec.entityType],
    query,
    from: options.from,
    size: Math.min(options.size, spec.maxSize)
  };
  if (spec.source) {
    request.contentSources = [`/external/connections/${spec.source.connectionId}`];
    const f: IExternalSource['fields'] = spec.source.fields;
    request.fields = [f.title, f.url, f.description, f.modified].filter((x): x is string => !!x);
  }
  if (spec.entityType === 'message') {
    request.fields = MESSAGE_FIELDS;
  }
  if (spec.documentLike) {
    request.fields = SEARCH_FIELDS;
    if (props.sortBy === 'modified') {
      request.sortProperties = [{ name: 'LastModifiedTime', isDescending: true }];
    }
    if (options.includeRefiners) {
      const fields: RefinerField[] = refinerFields(settings);
      if (fields.length > 0) {
        request.aggregations = fields.map((field) => ({
          field,
          size: 10,
          bucketDefinition: { sortBy: 'count', isDescending: true, minimumCount: 1 }
        }));
      }
    }
  }
  if (settings.spellingSuggestions && spec.spelling && props.query) {
    request.queryAlterationOptions = { enableSuggestion: true, enableModification: false };
  }
  return { requests: [request] };
}

/** Request for bookmarks and acronyms matching the query (Graph search answers). */
export function buildPromotedRequest(query: string): unknown {
  return { requests: [{ entityTypes: ['bookmark', 'acronym'], query: { queryString: query }, from: 0, size: 3 }] };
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

/** Plain text of a hit summary or HTML body preview, for titles. */
function plainText(value: string | undefined): string {
  return (value ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function shorten(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1).replace(/\s+$/, '')}…` : value;
}

function mapMessage(hit: any, index: number, source: 'mail' | 'teams'): ISearchResult | undefined {
  const r: any = hit?.resource ?? {};
  const summary: string | undefined = str(hit?.summary);
  const preview: string = plainText(str(r.bodyPreview) ?? summary);
  const title: string = str(r.subject) ?? shorten(plainText(summary) || preview, 80);
  if (!title && !preview) {
    return undefined;
  }
  return {
    id: str(hit.hitId) ?? str(r.id) ?? `${index}-${title}`,
    kind: 'message',
    messageSource: source,
    name: title,
    title,
    webUrl: str(r.webLink) ?? str(r.webUrl) ?? '',
    fileType: '',
    author: str(r.from?.emailAddress?.name) ?? str(r.from?.user?.displayName) ?? str(r.sender?.emailAddress?.name),
    modified: str(r.receivedDateTime) ?? str(r.createdDateTime) ?? str(r.lastModifiedDateTime),
    summaryHtml: summaryToHtml(summary) ?? (preview ? escapeHtml(shorten(preview, 300)) : undefined)
  };
}

function mapExternal(hit: any, index: number, source: IExternalSource): ISearchResult | undefined {
  const props: any = hit?.resource?.properties ?? {};
  const title: string | undefined = str(props[source.fields.title]);
  const webUrl: string | undefined = str(props[source.fields.url]);
  if (!title || !webUrl || !/^https?:\/\//i.test(webUrl)) {
    return undefined;
  }
  const description: string | undefined = source.fields.description ? str(props[source.fields.description]) : undefined;
  return {
    id: str(hit.hitId) ?? `${index}-${webUrl}`,
    kind: 'external',
    name: title,
    title,
    webUrl,
    fileType: '',
    sourceLabel: source.label,
    description: description ? shorten(plainText(description), 300) : undefined,
    modified: source.fields.modified ? str(props[source.fields.modified]) : undefined,
    summaryHtml: summaryToHtml(str(hit.summary))
  };
}

function mapperFor(spec: IVerticalSpec): (hit: any, index: number) => ISearchResult | undefined {
  switch (spec.resultKind) {
    case 'person':
      return mapPerson;
    case 'site':
      return mapSite;
    case 'message':
      return (hit, i) => mapMessage(hit, i, spec.entityType === 'chatMessage' ? 'teams' : 'mail');
    case 'external':
      return (hit, i) => mapExternal(hit, i, spec.source as IExternalSource);
    default:
      return mapDocument;
  }
}

/**
 * The corrected search terms from a Graph speller suggestion, or undefined.
 * The altered string is our whole KQL, so the terms are its first quoted
 * phrase ("budgt" AND ... -> budget), or the whole string for plain queries.
 */
export function suggestedTerms(raw: any, query: string): string | undefined {
  const response: any = raw?.value?.[0]?.queryAlterationResponse;
  const type: string = String(response?.queryAlterationType ?? '').toLowerCase();
  const altered: string | undefined = str(response?.queryAlteration?.alteredQueryString);
  if (type !== 'suggestion' || !altered || !query) {
    return undefined;
  }
  const quoted: string | undefined = /"([^"]+)"/.exec(altered)?.[1];
  const terms: string = (quoted ?? (/[:()]/.test(altered) ? '' : altered)).replace(/\s+/g, ' ').trim();
  return terms && terms.toLowerCase() !== query.toLowerCase() ? terms.slice(0, 200) : undefined;
}

function mapRefiner(aggregation: any, known: RefinerField[]): IRefiner | undefined {
  const field: string | undefined = str(aggregation?.field);
  const match: RefinerField | undefined = known.find(
    (f) => f.toLowerCase() === field?.toLowerCase()
  );
  if (!match) {
    return undefined;
  }
  const buckets: IRefiner['buckets'] = (Array.isArray(aggregation.buckets) ? aggregation.buckets : [])
    .filter((b: any) => str(b?.key) && typeof b.count === 'number')
    .map((b: any) => ({ key: match === 'FileType' ? b.key.toLowerCase() : b.key, count: b.count }));
  return { field: match, buckets };
}

/** Maps the raw Graph /search/query response to the component's model. */
export function mapSearchResponse(
  raw: any,
  vertical: Vertical = 'documents',
  settings: ISearchSettings = SEARCH_SETTINGS,
  query: string = ''
): ISearchResponse {
  const container: any = raw?.value?.[0]?.hitsContainers?.[0];
  const suggestion: string | undefined = suggestedTerms(raw, query);
  if (!container) {
    return { results: [], total: 0, moreResultsAvailable: false, refiners: [], suggestion };
  }
  const spec: IVerticalSpec = specFor(vertical, settings);
  const hits: any[] = Array.isArray(container.hits) ? container.hits : [];
  const results: ISearchResult[] = hits
    .map(mapperFor(spec))
    .filter((r): r is ISearchResult => r !== undefined);
  const known: RefinerField[] = refinerFields(settings);
  const refiners: IRefiner[] = (Array.isArray(container.aggregations) ? container.aggregations : [])
    .map((a: any) => mapRefiner(a, known))
    .filter((r: IRefiner | undefined): r is IRefiner => r !== undefined);
  return {
    results,
    total: typeof container.total === 'number' ? container.total : results.length,
    moreResultsAvailable: container.moreResultsAvailable === true,
    refiners,
    suggestion
  };
}

/** Maps bookmark and acronym hits. The hit resource shape is not fully documented, so this is defensive. */
export function mapPromotedResponse(raw: any): IPromotedResult[] {
  const out: IPromotedResult[] = [];
  for (const container of Array.isArray(raw?.value?.[0]?.hitsContainers) ? raw.value[0].hitsContainers : []) {
    for (const hit of Array.isArray(container?.hits) ? container.hits : []) {
      const r: any = hit?.resource ?? {};
      const type: string = String(r['@odata.type'] ?? '').toLowerCase();
      const title: string | undefined = str(r.displayName) ?? str(r.title);
      if (!title) {
        continue;
      }
      const kind: IPromotedResult['kind'] = type.indexOf('acronym') !== -1 || str(r.standsFor) ? 'acronym' : 'bookmark';
      const webUrl: string | undefined = str(r.webUrl);
      out.push({
        id: str(hit.hitId) ?? str(r.id) ?? `${kind}-${title}`,
        kind,
        title,
        description: str(r.description),
        webUrl: webUrl && /^https?:\/\//i.test(webUrl) ? webUrl : undefined,
        standsFor: str(r.standsFor)
      });
    }
  }
  return out.slice(0, 3);
}

/** What the component sends to Graph, in readable form, for the "Show query" panel. */
export interface IQueryDescription {
  entityType: string;
  queryString: string;
  queryTemplate?: string;
  contentSource?: string;
  sort?: string;
}

export function describeQuery(props: INormalizedSearchProps, now?: Date, settings: ISearchSettings = SEARCH_SETTINGS): IQueryDescription {
  const spec: IVerticalSpec = specFor(props.vertical, settings);
  return {
    entityType: spec.entityType,
    queryString: buildQueryString(props, { now, settings }),
    queryTemplate: spec.templated && settings.queryTemplate !== '{searchTerms}' ? settings.queryTemplate : undefined,
    contentSource: spec.source ? `/external/connections/${spec.source.connectionId}` : undefined,
    sort: spec.documentLike && props.sortBy === 'modified' ? 'LastModifiedTime desc' : undefined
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
  private readonly _settings: ISearchSettings;
  private readonly _maxRetries: number;
  private readonly _baseDelayMs: number;
  private readonly _sleep: (ms: number) => Promise<void>;

  public constructor(post: GraphPost, options: ISearchServiceOptions = {}) {
    this._post = post;
    this._settings = options.settings ?? SEARCH_SETTINGS;
    this._maxRetries = options.maxRetries ?? 3;
    this._baseDelayMs = options.baseDelayMs ?? 500;
    this._sleep = options.sleep ?? defaultSleep;
  }

  /** Resolves with results or rejects with an ISearchError. */
  public async search(props: INormalizedSearchProps, options: ISearchOptions): Promise<ISearchResponse> {
    const raw: unknown = await this._postWithRetry(
      SEARCH_PATH,
      buildSearchRequest(props, options, this._settings),
      requestHeaders(props.vertical, this._settings)
    );
    return mapSearchResponse(raw, props.vertical, this._settings, props.query);
  }

  public get settings(): ISearchSettings {
    return this._settings;
  }

  /** Bookmarks and acronyms for the query, when turned on in the settings. Never rejects. */
  public async getPromoted(query: string): Promise<IPromotedResult[]> {
    if (!this._settings.promotedResults || !query) {
      return [];
    }
    try {
      return mapPromotedResponse(await this._postWithRetry(SEARCH_PATH, buildPromotedRequest(query), PREFER_UNKNOWN_ENUMS));
    } catch {
      return [];
    }
  }

  /**
   * Result totals for each vertical, for the tab badges. Failures and
   * verticals without a real total (messages) are left out.
   */
  public async countVerticals(
    props: INormalizedSearchProps,
    verticals: readonly Vertical[] = availableVerticals(this._settings)
  ): Promise<VerticalCounts> {
    const counts: VerticalCounts = {};
    await Promise.all(
      verticals.filter((v) => verticalSpec(v, this._settings)?.hasTotal).map(async (vertical) => {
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
        { query: author, vertical: 'people', size: 'any', refinements: {} } as unknown as INormalizedSearchProps,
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

  private async _postWithRetry(path: string, body: unknown, headers?: Record<string, string>): Promise<unknown> {
    for (let attempt: number = 0; ; attempt++) {
      try {
        return await (headers ? this._post(path, body, headers) : this._post(path, body));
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
