/** The Markdown and what the message about it needs */
export interface MarkdownCopy {
  text: string;
  /** How many outdated documents were left out */
  outdatedCount: number;
  /** Whether every change of the member was stored when the text was put together */
  isEverythingStored: boolean;
}

/** What became of a copy: it is in the clipboard, the browser refused it, nothing was there to export, or it could not be loaded */
export type CopyMarkdownResult =
  | { kind: 'copied'; copy: MarkdownCopy }
  | { kind: 'refused'; copy: MarkdownCopy }
  | { kind: 'empty' }
  | { kind: 'failed'; error: unknown };

/**
 * Loads the Markdown and puts it into the clipboard. `load` gives `undefined` when there is nothing to export.
 * Call it directly in the click, before anything is awaited: browsers allow the clipboard only then,
 * so the clipboard gets the promise of the text and waits for it itself (017 R-11).
 */
export async function copyMarkdown(load: () => Promise<MarkdownCopy | undefined>): Promise<CopyMarkdownResult> {
  const loading = load();
  const text = loading.then((copy) => {
    if (!copy) {
      // Keeps what is in the clipboard now
      throw new Error('There is nothing to copy.');
    }
    return new Blob([copy.text], { type: 'text/plain' });
  });
  const [loaded, written] = await Promise.allSettled([loading, writeToClipboard(text)]);

  if (loaded.status === 'rejected') {
    return { kind: 'failed', error: loaded.reason };
  }
  if (!loaded.value) {
    return { kind: 'empty' };
  }
  return { kind: written.status === 'fulfilled' ? 'copied' : 'refused', copy: loaded.value };
}

// Async, so that a browser that throws at once, or has no clipboard on a page without HTTPS, is a refusal like any other
async function writeToClipboard(text: Promise<Blob>): Promise<void> {
  // A browser that refuses at once never reads the text; its failure is reported by the request itself
  text.catch(() => {});
  await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text })]);
}
