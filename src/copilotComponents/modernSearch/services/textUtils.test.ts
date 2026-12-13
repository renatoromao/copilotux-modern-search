import { extensionOf, format, siteNameFromUrl, stripExtension, summaryToHtml } from './textUtils';

describe('textUtils', () => {
  it('summaryToHtml escapes everything but the Graph highlight markers', () => {
    expect(summaryToHtml('<c0>a</c0> & <b onclick="x">b</b><ddd/>')).toBe(
      '<mark>a</mark> &amp; &lt;b onclick=&quot;x&quot;&gt;b&lt;/b&gt;…'
    );
    expect(summaryToHtml(undefined)).toBeUndefined();
    expect(summaryToHtml('   ')).toBeUndefined();
  });

  it('extensionOf and stripExtension', () => {
    expect(extensionOf('Report.Final.PDF')).toBe('pdf');
    expect(extensionOf('README')).toBe('');
    expect(stripExtension('Report.Final.pdf')).toBe('Report.Final');
  });

  it('siteNameFromUrl', () => {
    expect(siteNameFromUrl('https://contoso.sharepoint.com/sites/Corporate%20Communications/Docs/a.pdf')).toBe('Corporate Communications');
    expect(siteNameFromUrl('https://contoso.sharepoint.com/teams/HR/a.pdf')).toBe('HR');
    expect(siteNameFromUrl('https://contoso-my.sharepoint.com/personal/ana/Documents/a.pdf')).toBe('OneDrive');
    expect(siteNameFromUrl('https://contoso.sharepoint.com/Shared%20Documents/a.pdf')).toBeUndefined();
  });

  it('format', () => {
    expect(format('{0} results for {1}', 12, 'x')).toBe('12 results for x');
    expect(format('{0} {2}', 'a')).toBe('a {2}');
  });
});
