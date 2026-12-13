/**
 * Tool arguments the agent sends to the Copilot Modern Search component.
 *
 * Defined with Zod and exported as JSON Schema; the manifest references the
 * compiled default export. The descriptions are read by the model, so they
 * double as extraction instructions. The component re-validates everything in
 * kqlBuilder.normalizeProps, because the model can still send bad values.
 */
import { z } from 'zod';

const propertiesSchema = z.object({
  query: z
    .string()
    .describe(
      'Key search terms from the request, without filler such as "show me", "find" or "documents about". ' +
        'Do not include file types, sites, authors or dates here. For people, the name, skill or topic. Example: "annual report".'
    ),
  vertical: z
    .enum(['documents', 'people', 'sites', 'news', 'pages', 'messages', 'chat'])
    .optional()
    .describe(
      '"people" to find colleagues or experts ("who knows about X", "find Ana Silva"); ' +
        '"sites" for SharePoint or team sites; "news" for news posts or announcements; "pages" for SharePoint pages or intranet pages; ' +
        '"messages" for emails; "chat" for Teams chats or channel messages; otherwise omit (documents). ' +
        'Verticals the organization has not turned on fall back to documents.'
    ),
  fileTypes: z
    .array(z.string())
    .optional()
    .describe(
      'File extensions to filter by, lower case. PDF -> "pdf"; Word/document -> "docx"; ' +
        'spreadsheet/Excel -> "xlsx"; presentation/deck/PowerPoint -> "pptx". Omit when not mentioned.'
    ),
  site: z
    .string()
    .optional()
    .describe('Site name or full site URL, only when the user mentions a site, hub or area. Example: "Finance".'),
  author: z
    .string()
    .optional()
    .describe('Person who wrote or changed the documents, only when named: "by Ana Silva", "from João". Example: "Ana Silva".'),
  authorEmail: z
    .string()
    .optional()
    .describe(
      'Email of that author, only when the user gives it or picked one person: "from john.doe@contoso.com". ' +
        'Pins the filter to that person when several people share the name. Example: "ana.silva@contoso.com".'
    ),
  dateRange: z
    .enum(['today', 'week', 'month', 'quarter', 'year', 'any'])
    .optional()
    .describe(
      'Relative modified-date window: "today"; "this week" -> week; "last month" -> month; ' +
        '"this quarter" -> quarter; "this year" -> year. Omit or "any" when not mentioned or when explicit dates are given.'
    ),
  modifiedFrom: z
    .string()
    .optional()
    .describe('Start of an explicit date range, yyyy-mm-dd. "since June 1" -> "2026-06-01"; "between March and May" -> first day of March.'),
  modifiedTo: z
    .string()
    .optional()
    .describe('End of an explicit date range, yyyy-mm-dd, inclusive. "between March and May" -> last day of May.'),
  size: z
    .enum(['small', 'medium', 'large', 'huge'])
    .optional()
    .describe('File size, only when asked: small = under 100 KB, medium = 100 KB to 1 MB, large = 1 to 10 MB, huge = over 10 MB.'),
  sortBy: z
    .enum(['relevance', 'modified'])
    .optional()
    .describe('"modified" when the user asks for the latest or most recent; otherwise omit.'),
  layout: z
    .enum(['list', 'table', 'cards'])
    .optional()
    .describe('"table" when the user asks to see documents as a table; "cards" for cards, tiles or thumbnails; otherwise omit.')
});

export type IModernSearchCopilotComponentProperties = z.infer<typeof propertiesSchema>;

export default z.toJSONSchema(propertiesSchema, { target: 'draft-7' });
