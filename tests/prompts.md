# Test prompts

Fourteen prompts to check that the agent fills in the tool arguments correctly (target: at least 80% correct).

Expected KQL is what `kqlBuilder.ts` produces for those props, using **2026-12-13** as "today". Prompts 1 to 10 (except 7) and 13 are also covered by unit tests in `src/copilotComponents/modernSearch/services/kqlBuilder.test.ts`.

Date ranges are rolling windows counted back from today (UTC): today = 0 days, week = 7, month = 30, quarter = 90, year = 365.

| # | Prompt | Expected props | Expected KQL | Pass? |
|---|---|---|---|---|
| 1 | Annual report PDFs from last month | `query: "annual report"`, `fileTypes: ["pdf"]`, `dateRange: "month"` | `"annual report" AND (FileType:pdf) AND LastModifiedTime>=2026-11-13` | |
| 2 | latest sales presentations | `query: "sales"`, `fileTypes: ["pptx"]`, `sortBy: "modified"` | `"sales" AND (FileType:pptx)` + sort by LastModifiedTime desc | |
| 3 | budget spreadsheets on the Finance site | `query: "budget"`, `fileTypes: ["xlsx"]`, `site: "Finance"` | `"budget" AND (FileType:xlsx) AND SiteTitle:"Finance"` | |
| 4 | vacation policy | `query: "vacation policy"` | `"vacation policy"` | |
| 5 | onboarding documents changed today | `query: "onboarding"`, `dateRange: "today"` | `"onboarding" AND LastModifiedTime>=2026-12-13` | |
| 6 | Word contracts from this year | `query: "contracts"`, `fileTypes: ["docx"]`, `dateRange: "year"` | `"contracts" AND (FileType:docx) AND LastModifiedTime>=2025-12-13` | |
| 7 | find that file | *(no tool call: the agent asks what the file is about)* | — | |
| 8 | board meeting minutes from this quarter | `query: "board meeting minutes"`, `dateRange: "quarter"` | `"board meeting minutes" AND LastModifiedTime>=2026-09-14` | |
| 9 | Excel or PDF files about inventory | `query: "inventory"`, `fileTypes: ["xlsx", "pdf"]` | `"inventory" AND (FileType:xlsx OR FileType:pdf)` | |
| 10 | brand guidelines in the Marketing hub | `query: "brand guidelines"`, `site: "Marketing"` | `"brand guidelines" AND SiteTitle:"Marketing"` | |
| 11 | who knows about Power BI? | `vertical: "people"`, `query: "Power BI"` | `Power BI` (person search) | |
| 12 | find the HR site | `vertical: "sites"`, `query: "HR"` | `"HR"` (site search) | |
| 13 | contracts Ana Silva changed between March and May 2026 | `query: "contracts"`, `author: "Ana Silva"`, `modifiedFrom: "2026-03-01"`, `modifiedTo: "2026-05-31"` | `"contracts" AND DisplayAuthor:"Ana Silva" AND LastModifiedTime>=2026-03-01 AND LastModifiedTime<=2026-05-31` | |
| 14 | show the annual report documents as a table | `query: "annual report"`, `layout: "table"` | `"annual report"` (table layout) | |

## How to run in the Copilot Workbench

1. `npm start` (runs `heft start`, serving the manifest from `https://localhost:4321`).
2. Open `https://<tenant>.sharepoint.com/_layouts/15/copilotworkbench.aspx` and accept the debug manifests.
3. To test the component on its own, use **Fire turn** with the props from the table as JSON, for example:
   ```json
   { "query": "annual report", "fileTypes": ["pdf"], "dateRange": "month" }
   ```
4. To test the agent, send each prompt and compare the tool arguments it sent with the table. Note the result in the **Pass?** column.
