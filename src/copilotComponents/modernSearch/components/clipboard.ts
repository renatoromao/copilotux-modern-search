/**
 * Copies text to the clipboard. The async Clipboard API can be blocked inside
 * the Copilot iframe, so this falls back to a hidden textarea and execCommand.
 */
export async function copyText(text: string, doc: Document = document): Promise<boolean> {
  const clipboard: Clipboard | undefined = doc.defaultView?.navigator?.clipboard;
  if (clipboard?.writeText) {
    try {
      await clipboard.writeText(text);
      return true;
    } catch {
      // fall through to the legacy path
    }
  }
  const textarea: HTMLTextAreaElement = doc.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  doc.body.appendChild(textarea);
  textarea.select();
  try {
    return doc.execCommand('copy');
  } catch {
    return false;
  } finally {
    doc.body.removeChild(textarea);
  }
}
