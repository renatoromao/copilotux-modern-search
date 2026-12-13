/* eslint-disable @typescript-eslint/no-explicit-any */
import type { GraphPost } from '../src/copilotComponents/modernSearch/services/SearchService';

interface IDoc {
  name: string;
  site: string;
  author: string;
  /** Author email, when two people share the display name. */
  email?: string;
  daysAgo: number;
  text: string;
}

const TENANT: string = 'https://contoso.sharepoint.com';

const DOCS: IDoc[] = [
  { name: 'Annual Report 2026.pdf', site: 'Corporate Communications', author: 'Ana Silva', daysAgo: 3, text: 'The annual report for 2026: results, highlights and outlook for the coming year.' },
  { name: 'Annual Report 2026 – Executive Summary.pdf', site: 'Corporate Communications', author: 'Marco Rossi', daysAgo: 9, text: 'Two-page executive summary of the annual report for leadership and investors.' },
  { name: 'Annual Report Highlights.pptx', site: 'Corporate Communications', author: 'Ana Silva', daysAgo: 14, text: 'Presentation with the key highlights of the annual report for the all-hands meeting.' },
  { name: 'Annual Report Financial Tables.xlsx', site: 'Finance', author: 'Joana Costa', daysAgo: 21, text: 'Financial tables and charts used in the annual report.' },
  { name: 'Annual Report Review Notes.docx', site: 'Legal', author: 'Peter Novak', daysAgo: 28, text: 'Review notes and approvals for the annual report before publication.' },
  { name: 'Annual Report 2025.pdf', site: 'Investor Relations', author: 'Lena Fischer', daysAgo: 45, text: 'Last year\u2019s annual report, kept for reference and comparison.' },
  { name: 'Annual Report Kickoff Notes.docx', site: 'Corporate Communications', author: 'Marco Rossi', daysAgo: 70, text: 'Notes from the kickoff meeting that planned this year\u2019s annual report.' },
  { name: 'Annual Report Design Brief.pdf', site: 'Marketing', author: 'Rui Almeida', daysAgo: 120, text: 'Design brief for the layout and visual identity of the annual report.' },
  { name: 'Q4 Sales Kickoff.pptx', site: 'Sales', author: 'Carla Mendes', daysAgo: 2, text: 'Sales kickoff deck with Q4 targets and the new pricing model.' },
  { name: 'Sales Playbook 2027.pptx', site: 'Sales', author: 'Carla Mendes', daysAgo: 11, text: 'Playbook for the 2027 sales motion, personas and objection handling.' },
  { name: 'Budget 2027 – Draft.xlsx', site: 'Finance', author: 'Tomás Ribeiro', daysAgo: 5, text: 'Draft budget for 2027 with cost centre breakdown.' },
  { name: 'Budget Variance Q3.xlsx', site: 'Finance', author: 'Tomás Ribeiro', daysAgo: 60, text: 'Budget variance analysis for the third quarter.' },
  { name: 'Vacation Policy.pdf', site: 'HR', author: 'Sofia Martins', daysAgo: 200, text: 'Company vacation policy: accrual, carry-over and approval process.' },
  { name: 'Onboarding Checklist.docx', site: 'HR', author: 'Sofia Martins', daysAgo: 0, text: 'Onboarding checklist for new joiners in their first 30 days.' },
  { name: 'Brand Guidelines.pdf', site: 'Marketing', author: 'Inês Duarte', daysAgo: 30, text: 'Brand guidelines: logo usage, colours, typography and tone of voice.' },
  { name: 'Board Meeting Minutes – October.docx', site: 'Leadership', author: 'Paulo Sousa', daysAgo: 50, text: 'Minutes of the October board meeting.' },
  { name: 'Inventory Report November.xlsx', site: 'Operations', author: 'Hugo Lima', daysAgo: 12, text: 'Inventory levels and stock turnover for November.' },
  { name: 'Supplier Contract – Template.docx', site: 'Legal', author: 'Peter Novak', daysAgo: 300, text: 'Standard supplier contract template.' },
  { name: 'Budget Forecast 2027.xlsx', site: 'Finance', author: 'John Doe', email: 'john.doe@contoso.com', daysAgo: 6, text: 'Budget forecast for 2027 by cost centre, with assumptions.' },
  { name: 'Budget Approval Workflow.docx', site: 'Finance', author: 'John Doe', email: 'john.doe@contoso.com', daysAgo: 25, text: 'How budget requests are reviewed and approved.' },
  { name: 'Sales Budget Q1.xlsx', site: 'Sales', author: 'John Doe', email: 'jdoe@contoso.com', daysAgo: 8, text: 'Sales budget and quota split for the first quarter.' },
  { name: 'IT Budget – Licences.xlsx', site: 'IT', author: 'John Doe', email: 'john.doe2@contoso.com', daysAgo: 15, text: 'IT budget for software licences and renewals.' }
];

const EXT_BY_DOC: (d: IDoc) => string = (d) => /\.([a-z0-9]+)$/i.exec(d.name)?.[1].toLowerCase() ?? '';

function isoDaysAgo(days: number): string {
  const d: Date = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString();
}

function highlight(text: string, terms: string[]): string {
  let out: string = text;
  for (const t of terms) {
    out = out.replace(new RegExp(`\\b(${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})\\b`, 'gi'), '<c0>$1</c0>');
  }
  return out + '<ddd/>';
}

function bucketize(docs: IDoc[], key: (d: IDoc) => string): any[] {
  const counts: Map<string, number> = new Map();
  docs.forEach((d) => counts.set(key(d), (counts.get(key(d)) ?? 0) + 1));
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([k, count]) => ({ key: k, count }));
}

interface IPerson { name: string; title: string; department: string; office: string; email: string; topics: string }
interface ISite { name: string; url: string; description: string; daysAgo: number }

const PEOPLE: IPerson[] = [
  { name: 'Ana Silva', title: 'Communications Lead', department: 'Corporate Communications', office: 'Lisbon', email: 'ana.silva@contoso.com', topics: 'annual report communications press' },
  { name: 'Marco Rossi', title: 'Investor Relations Manager', department: 'Finance', office: 'Milan', email: 'marco.rossi@contoso.com', topics: 'annual report investors finance power bi' },
  { name: 'Carla Mendes', title: 'Sales Director', department: 'Sales', office: 'São Paulo', email: 'carla.mendes@contoso.com', topics: 'sales playbook pricing power bi' },
  { name: 'Tomás Ribeiro', title: 'Financial Analyst', department: 'Finance', office: 'Porto', email: 'tomas.ribeiro@contoso.com', topics: 'budget power bi forecasting' },
  { name: 'Sofia Martins', title: 'HR Business Partner', department: 'Human Resources', office: 'Lisbon', email: 'sofia.martins@contoso.com', topics: 'onboarding vacation policy hr' },
  { name: 'Inês Duarte', title: 'Brand Manager', department: 'Marketing', office: 'Madrid', email: 'ines.duarte@contoso.com', topics: 'brand guidelines design marketing power bi' },
  { name: 'Hugo Lima', title: 'Data Engineer', department: 'Operations', office: 'Remote', email: 'hugo.lima@contoso.com', topics: 'power bi inventory data' },
  { name: 'John Doe', title: 'Financial Controller', department: 'Finance', office: 'Lisbon', email: 'john.doe@contoso.com', topics: 'budget controlling' },
  { name: 'John Doe', title: 'Account Executive', department: 'Sales', office: 'São Paulo', email: 'jdoe@contoso.com', topics: 'sales accounts' },
  { name: 'John Doe', title: 'IT Asset Manager', department: 'IT', office: 'Remote', email: 'john.doe2@contoso.com', topics: 'licences assets' },
  { name: 'Peter Novak', title: 'Legal Counsel', department: 'Legal', office: 'Prague', email: 'peter.novak@contoso.com', topics: 'contracts legal review' }
];

const SITES: ISite[] = [
  { name: 'Corporate Communications', url: 'CorporateCommunications', description: 'News, press releases and the annual report.', daysAgo: 2 },
  { name: 'Finance', url: 'Finance', description: 'Budgets, forecasts and financial reports.', daysAgo: 4 },
  { name: 'HR', url: 'HR', description: 'Policies, onboarding and benefits for employees.', daysAgo: 10 },
  { name: 'Marketing', url: 'Marketing', description: 'Brand guidelines, campaigns and assets.', daysAgo: 6 },
  { name: 'Sales', url: 'Sales', description: 'Playbooks, pricing and customer stories.', daysAgo: 1 },
  { name: 'Legal', url: 'Legal', description: 'Contract templates and legal reviews.', daysAgo: 30 },
  { name: 'Investor Relations', url: 'InvestorRelations', description: 'Annual reports and investor materials.', daysAgo: 45 }
];

const TILE: Record<string, [string, string]> = {
  pdf: ['#FDE7E9', '#C4314B'], docx: ['#E8F1FB', '#185ABD'], xlsx: ['#E7F4EA', '#107C41'], pptx: ['#FDEEE8', '#C43E1C']
};

/** A fake first-page thumbnail: an SVG page with the title and some text lines. */
function thumbnailFor(d: IDoc): string {
  const [bg, fg] = TILE[EXT_BY_DOC(d)] ?? ['#F3F3F3', '#616161'];
  const title: string = d.name.replace(/\.[a-z0-9]+$/i, '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const lines: string = [0, 1, 2, 3, 4].map((i) => `<rect x="14" y="${58 + i * 12}" width="${150 - (i % 3) * 30}" height="5" rx="2.5" fill="#D6D6D6"/>`).join('');
  const svg: string = `<svg xmlns="http://www.w3.org/2000/svg" width="176" height="128" viewBox="0 0 176 128"><rect width="176" height="128" fill="#FFFFFF"/><rect width="176" height="34" fill="${bg}"/><rect x="14" y="12" width="28" height="10" rx="2" fill="${fg}"/><text x="14" y="49" font-family="Segoe UI, Arial" font-size="11" font-weight="600" fill="#242424">${title.slice(0, 26)}</text>${lines}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function container(total: number, from: number, size: number, hits: any[], aggregations?: any[]): any {
  return { value: [{ hitsContainers: [{ total, moreResultsAvailable: from + size < total, hits, aggregations }] }] };
}

export interface IMockOptions {
  latencyMs?: number;
  fail?: 'forbidden' | 'throttled';
}

/** A fake Microsoft Graph for the preview: search, $batch thumbnails and item preview. */
export function createMockGraph(options: IMockOptions = {}): GraphPost {
  return async (path: string, body: any) => {
    await new Promise((r) => setTimeout(r, options.latencyMs ?? 450));
    if (options.fail) {
      throw { statusCode: options.fail === 'forbidden' ? 403 : 429, message: options.fail };
    }

    if (path === '/$batch') {
      return {
        responses: body.requests.map((r: any) => {
          const id: string = decodeURIComponent(/items\/([^/]+)\//.exec(r.url)?.[1] ?? '');
          const doc: IDoc | undefined = DOCS.find((d) => d.name === id);
          return doc
            ? { id: r.id, status: 200, body: { value: [{ medium: { url: thumbnailFor(doc) } }] } }
            : { id: r.id, status: 404, body: {} };
        })
      };
    }
    const previewMatch: RegExpExecArray | null = /\/items\/([^/]+)\/preview$/.exec(path);
    if (previewMatch) {
      const name: string = decodeURIComponent(previewMatch[1]);
      if (/\.zip$/i.test(name)) {
        throw { statusCode: 404 };
      }
      return { getUrl: `doc-preview.html?name=${encodeURIComponent(name)}` };
    }

    const req: any = body.requests[0];
    const kql: string = req.query.queryString;
    const entity: string = req.entityTypes[0];

    if (entity === 'person') {
      const q: string = kql === '*' ? '' : kql.toLowerCase();
      const found: IPerson[] = PEOPLE.filter((p) => !q || `${p.name} ${p.title} ${p.department} ${p.topics}`.toLowerCase().split(/\s+/).some((w) => q.split(/\s+/).some((t) => w.indexOf(t) === 0)));
      return container(found.length, req.from, req.size, found.slice(req.from, req.from + req.size).map((p, i) => ({
        hitId: `p-${req.from + i}`,
        resource: { displayName: p.name, jobTitle: p.title, department: p.department, officeLocation: p.office, emailAddresses: [{ address: p.email }] }
      })));
    }
    if (entity === 'site') {
      const q: string = (/^"([^"]*)"/.exec(kql)?.[1] ?? '').toLowerCase();
      const found: ISite[] = SITES.filter((s) => !q || q.split(/\s+/).some((t) => `${s.name} ${s.description}`.toLowerCase().indexOf(t) !== -1));
      return container(found.length, req.from, req.size, found.slice(req.from, req.from + req.size).map((s, i) => ({
        hitId: `s-${req.from + i}`,
        resource: { displayName: s.name, webUrl: `${TENANT}/sites/${s.url}`, description: s.description, lastModifiedDateTime: isoDaysAgo(s.daysAgo) }
      })));
    }

    const phrase: string = /^"([^"]*)"/.exec(kql)?.[1] ?? '';
    const terms: string[] = phrase.split(/\s+/).filter((t) => t.length > 1);
    const types: string[] = [...kql.matchAll(/FileType:([a-z0-9]+)/g)].map((m) => m[1]);
    const site: string | undefined = /SiteTitle:"([^"]+)"/.exec(kql)?.[1];
    const author: string | undefined = /DisplayAuthor:"([^"]+)"/.exec(kql)?.[1];
    const authorEmail: string | undefined = /AuthorOWSUSER:"([^"]+)"/.exec(kql)?.[1];
    const since: string | undefined = /LastModifiedTime>=(\d{4}-\d{2}-\d{2})/.exec(kql)?.[1];
    const until: string | undefined = /LastModifiedTime<=(\d{4}-\d{2}-\d{2})/.exec(kql)?.[1];

    let docs: IDoc[] = DOCS.filter((d) => {
      const hay: string = `${d.name} ${d.text}`.toLowerCase();
      const day: string = isoDaysAgo(d.daysAgo).slice(0, 10);
      if (terms.length && !terms.some((t) => hay.indexOf(t.toLowerCase()) !== -1)) return false;
      if (types.length && types.indexOf(EXT_BY_DOC(d)) === -1) return false;
      if (site && d.site.toLowerCase() !== site.toLowerCase()) return false;
      if (author && d.author.toLowerCase() !== author.toLowerCase()) return false;
      if (authorEmail && (d.email ?? '').toLowerCase() !== authorEmail) return false;
      if (since && day < since) return false;
      if (until && day > until) return false;
      return true;
    });
    if (req.sortProperties) {
      docs = [...docs].sort((a, b) => a.daysAgo - b.daysAgo);
    }

    const page: IDoc[] = docs.slice(req.from, req.from + req.size);
    return container(
      docs.length,
      req.from,
      req.size,
      page.map((d, i) => ({
        hitId: `${req.from + i}-${d.name}`,
        summary: highlight(d.text, terms),
        resource: {
          id: d.name,
          name: d.name,
          webUrl: `${TENANT}/sites/${encodeURIComponent(d.site.replace(/\s/g, ''))}/Shared%20Documents/${encodeURIComponent(d.name)}`,
          lastModifiedDateTime: isoDaysAgo(d.daysAgo),
          lastModifiedBy: { user: { displayName: d.author } },
          parentReference: { driveId: 'mock-drive' },
          listItem: { fields: { siteTitle: d.site } }
        }
      })),
      req.aggregations
        ? [
            { field: 'FileType', buckets: bucketize(docs, EXT_BY_DOC) },
            { field: 'SiteTitle', buckets: bucketize(docs, (d) => d.site) },
            { field: 'DisplayAuthor', buckets: bucketize(docs, (d) => d.author) }
          ]
        : undefined
    );
  };
}
