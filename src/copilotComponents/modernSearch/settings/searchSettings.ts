/**
 * Per-tenant search settings: the Copilot Modern Search equivalent of the PnP
 * Modern Search web part properties (query template, verticals, refiners...).
 *
 * Copilot components have no property pane, so the settings are set here and
 * compiled into the package: edit TENANT_SETTINGS, then `npm run build`.
 * Every value is validated by normalizeSettings, so a typo falls back to the
 * default instead of breaking the search.
 *
 * Features marked "needs" require extra Microsoft Graph permissions: add them
 * to config/package-solution.json (webApiPermissionRequests) and approve them
 * in the SharePoint admin center before turning the feature on.
 */
import { BUILT_IN_VERTICALS, type BuiltInVertical, type Vertical } from '../models/ISearchProps';

export type RefinerKind = 'fileType' | 'site' | 'author' | 'date' | 'size' | 'text';

export interface IRefinerSetting {
  kind: RefinerKind;
  /**
   * Managed property, for "text" refiners only. Must be refinable, e.g.
   * "RefinableString00" mapped to a site column.
   */
  field?: string;
  /** Section title, for "text" refiners only (other kinds use the built-in strings). */
  label?: string;
}

export interface IExternalSource {
  /** Short id used in the vertical key, e.g. "kb" -> "external:kb". Letters, digits, "-" and "_". */
  key: string;
  /** Tab label, e.g. "Knowledge base". */
  label: string;
  /** Graph connector connection id (Microsoft 365 admin center > Search & intelligence > Data sources). */
  connectionId: string;
  /** Schema properties to show. They must be retrievable in the connection schema. */
  fields: {
    title: string;
    url: string;
    description?: string;
    modified?: string;
  };
}

export interface ISearchSettings {
  /**
   * KQL query template applied by Graph (query.queryTemplate), with
   * {searchTerms} for the user's query. Example, to search one hub only:
   * "{searchTerms} DepartmentId:{00000000-0000-0000-0000-000000000000}".
   * "{searchTerms}" alone means no template. Used for documents, news, pages,
   * sites and Graph connectors.
   */
  queryTemplate: string;
  /** Leave folders and libraries out of the Documents vertical (IsDocument:true). */
  documentsOnly: boolean;
  /** Show "Did you mean ...?" when Graph suggests a spelling correction. */
  spellingSuggestions: boolean;
  /** Show bookmarks and acronyms above the documents. Needs Bookmark.Read.All and Acronym.Read.All. */
  promotedResults: boolean;
  /**
   * Tabs, in order. "messages" (Outlook) needs Mail.Read; "chat" (Teams) needs
   * Chat.Read and ChannelMessage.Read.All; "external:<key>" needs
   * ExternalItem.Read.All and an entry in externalSources.
   */
  verticals: Vertical[];
  /** Graph connectors shown as verticals. */
  externalSources: IExternalSource[];
  /** Refiners in the full screen panel, in order (documents, news and pages). */
  refiners: IRefinerSetting[];
}

export const DEFAULT_SETTINGS: ISearchSettings = {
  queryTemplate: '{searchTerms}',
  documentsOnly: true,
  spellingSuggestions: true,
  promotedResults: false,
  verticals: ['documents', 'news', 'pages', 'people', 'sites'],
  externalSources: [],
  refiners: [{ kind: 'fileType' }, { kind: 'site' }, { kind: 'author' }, { kind: 'date' }, { kind: 'size' }]
};

/**
 * Edit for your tenant. Only the keys you set override the defaults. Example:
 *
 *   promotedResults: true,
 *   verticals: ['documents', 'news', 'pages', 'people', 'sites', 'messages', 'external:kb'],
 *   externalSources: [{ key: 'kb', label: 'Knowledge base', connectionId: 'contosokb',
 *                       fields: { title: 'title', url: 'url', description: 'summary' } }],
 *   refiners: [{ kind: 'fileType' }, { kind: 'text', field: 'RefinableString00', label: 'Department' }, { kind: 'date' }]
 */
export const TENANT_SETTINGS: Partial<ISearchSettings> = {};

const KEY_PATTERN: RegExp = /^[A-Za-z0-9_-]{1,40}$/;
const PROPERTY_PATTERN: RegExp = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
const CONNECTION_PATTERN: RegExp = /^[A-Za-z0-9]{3,32}$/;
const REFINER_KINDS: readonly RefinerKind[] = ['fileType', 'site', 'author', 'date', 'size', 'text'];

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizeSource(raw: unknown): IExternalSource | undefined {
  if (!isObject(raw) || !isObject(raw.fields)) {
    return undefined;
  }
  const { key, label, connectionId } = raw;
  const fields: Record<string, unknown> = raw.fields;
  const prop = (value: unknown): string | undefined =>
    typeof value === 'string' && PROPERTY_PATTERN.test(value) ? value : undefined;
  const title: string | undefined = prop(fields.title);
  const url: string | undefined = prop(fields.url);
  if (
    typeof key !== 'string' || !KEY_PATTERN.test(key) ||
    typeof connectionId !== 'string' || !CONNECTION_PATTERN.test(connectionId) ||
    !title || !url
  ) {
    return undefined;
  }
  return {
    key,
    label: typeof label === 'string' && label.trim() ? label.trim().slice(0, 40) : key,
    connectionId,
    fields: { title, url, description: prop(fields.description), modified: prop(fields.modified) }
  };
}

function normalizeRefiner(raw: unknown): IRefinerSetting | undefined {
  if (!isObject(raw) || typeof raw.kind !== 'string' || (REFINER_KINDS as readonly string[]).indexOf(raw.kind) === -1) {
    return undefined;
  }
  const kind: RefinerKind = raw.kind as RefinerKind;
  if (kind !== 'text') {
    return { kind };
  }
  if (typeof raw.field !== 'string' || !PROPERTY_PATTERN.test(raw.field)) {
    return undefined;
  }
  return { kind, field: raw.field, label: typeof raw.label === 'string' && raw.label.trim() ? raw.label.trim().slice(0, 40) : raw.field };
}

/**
 * Merges the tenant overrides into the defaults and drops anything invalid:
 * unknown or duplicate verticals, connectors without a matching source,
 * malformed property names, a template without {searchTerms}.
 */
export function normalizeSettings(overrides: Partial<ISearchSettings> = {}): ISearchSettings {
  const raw: Record<string, unknown> = isObject(overrides) ? overrides : {};
  const bool = (key: keyof ISearchSettings): boolean =>
    typeof raw[key] === 'boolean' ? (raw[key] as boolean) : (DEFAULT_SETTINGS[key] as boolean);

  const template: unknown = raw.queryTemplate;
  const queryTemplate: string =
    typeof template === 'string' && template.indexOf('{searchTerms}') !== -1 && template.length <= 1000
      ? template.trim()
      : DEFAULT_SETTINGS.queryTemplate;

  const externalSources: IExternalSource[] = [];
  for (const source of Array.isArray(raw.externalSources) ? raw.externalSources : []) {
    const normalized: IExternalSource | undefined = normalizeSource(source);
    if (normalized && !externalSources.some((s) => s.key === normalized.key)) {
      externalSources.push(normalized);
    }
  }

  const verticals: Vertical[] = [];
  for (const v of Array.isArray(raw.verticals) ? raw.verticals : DEFAULT_SETTINGS.verticals) {
    if (typeof v !== 'string' || verticals.indexOf(v as Vertical) !== -1) {
      continue;
    }
    const builtIn: boolean = (BUILT_IN_VERTICALS as readonly string[]).indexOf(v) !== -1;
    const external: boolean = v.indexOf('external:') === 0 && externalSources.some((s) => `external:${s.key}` === v);
    if (builtIn || external) {
      verticals.push(v as Vertical);
    }
  }
  // Documents is the default vertical and is always available.
  if (verticals.indexOf('documents') === -1) {
    verticals.unshift('documents');
  }

  const refiners: IRefinerSetting[] = [];
  for (const r of Array.isArray(raw.refiners) ? raw.refiners : DEFAULT_SETTINGS.refiners) {
    const normalized: IRefinerSetting | undefined = normalizeRefiner(r);
    const duplicate: boolean = refiners.some((x) => x.kind === normalized?.kind && (x.kind !== 'text' || x.field === normalized?.field));
    if (normalized && !duplicate) {
      refiners.push(normalized);
    }
  }

  return {
    queryTemplate,
    documentsOnly: bool('documentsOnly'),
    spellingSuggestions: bool('spellingSuggestions'),
    promotedResults: bool('promotedResults'),
    verticals,
    externalSources,
    refiners
  };
}

/** The settings the component runs with. */
export const SEARCH_SETTINGS: ISearchSettings = normalizeSettings(TENANT_SETTINGS);

export function isBuiltIn(vertical: Vertical): vertical is BuiltInVertical {
  return (BUILT_IN_VERTICALS as readonly string[]).indexOf(vertical) !== -1;
}

export function externalSourceFor(vertical: Vertical, settings: ISearchSettings): IExternalSource | undefined {
  return vertical.indexOf('external:') === 0 ? settings.externalSources.find((s) => `external:${s.key}` === vertical) : undefined;
}

/** Custom ("text") refiners, the only ones stored in props.refinements. */
export function textRefiners(settings: ISearchSettings): Array<Required<Pick<IRefinerSetting, 'field' | 'label'>>> {
  return settings.refiners
    .filter((r) => r.kind === 'text' && r.field)
    .map((r) => ({ field: r.field as string, label: r.label ?? (r.field as string) }));
}
