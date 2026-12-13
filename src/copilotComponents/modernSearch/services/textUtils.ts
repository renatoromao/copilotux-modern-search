const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

/**
 * Turns a Graph hit summary into safe HTML. Everything is escaped first; then
 * only the Graph markers are restored: <c0>term</c0> becomes <mark>term</mark>
 * and <ddd/> becomes an ellipsis.
 */
export function summaryToHtml(summary: string | undefined): string | undefined {
  if (!summary) {
    return undefined;
  }
  const html: string = escapeHtml(summary)
    .replace(/&lt;c0&gt;/g, '<mark>')
    .replace(/&lt;\/c0&gt;/g, '</mark>')
    .replace(/&lt;ddd\/&gt;/g, '…')
    // Merge neighbouring highlights: <mark>annual</mark> <mark>report</mark> -> <mark>annual report</mark>
    .replace(/<\/mark>(\s*)<mark>/g, '$1')
    .trim();
  return html || undefined;
}

/** Lower-case extension of a file name, or '' when there is none. */
export function extensionOf(name: string): string {
  const match: RegExpMatchArray | null = /\.([a-z0-9]{1,10})$/i.exec(name);
  return match ? match[1].toLowerCase() : '';
}

export function stripExtension(name: string): string {
  return name.replace(/\.[a-z0-9]{1,10}$/i, '');
}

/** Site name from a SharePoint URL: /sites/<name>/ or /teams/<name>/; OneDrive for personal sites. */
export function siteNameFromUrl(url: string | undefined): string | undefined {
  if (!url) {
    return undefined;
  }
  if (/-my\.sharepoint\.[a-z.]+\/personal\//i.test(url)) {
    return 'OneDrive';
  }
  const match: RegExpMatchArray | null = /\/(?:sites|teams)\/([^/?#]+)/i.exec(url);
  if (!match) {
    return undefined;
  }
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

/** Replaces {0}, {1}… with the given values. */
export function format(template: string, ...values: Array<string | number>): string {
  return template.replace(/\{(\d+)\}/g, (token, index) => {
    const value: string | number | undefined = values[Number(index)];
    return value === undefined ? token : String(value);
  });
}
