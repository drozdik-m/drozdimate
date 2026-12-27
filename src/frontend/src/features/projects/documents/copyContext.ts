/** The boundaries and current documents of a project as one text, as the server composes it */
export interface ProjectContext {
  text: string;
  /** How many documents are in the text */
  documentCount: number;
  /** How many boundaries are in the text */
  boundaryCount: number;
  /** How many outdated documents were left out */
  outdatedCount: number;
}

/** What became of a copy: the text is in the clipboard, the browser refused access to it, or the text could not be loaded */
export type CopyContextResult = { kind: 'copied'; context: ProjectContext } | { kind: 'refused' } | { kind: 'failed'; error: unknown };

/**
 * Loads the context and puts it into the clipboard. Call it directly in the click, before anything is awaited:
 * browsers allow the clipboard only then, so the clipboard gets the promise of the text and waits for it itself.
 */
export async function copyContext(load: () => Promise<ProjectContext>): Promise<CopyContextResult> {
  // Missing on a page without HTTPS
  if (!('clipboard' in navigator) || typeof ClipboardItem === 'undefined') {
    return { kind: 'refused' };
  }

  const loading = load();
  const text = loading.then((context) => new Blob([context.text], { type: 'text/plain' }));
  const [loaded, written] = await Promise.allSettled([loading, writeToClipboard(text)]);

  if (loaded.status === 'rejected') {
    return { kind: 'failed', error: loaded.reason };
  }
  return written.status === 'fulfilled' ? { kind: 'copied', context: loaded.value } : { kind: 'refused' };
}

// Async, so that a browser that throws at once is a refusal like any other
async function writeToClipboard(text: Promise<Blob>): Promise<void> {
  // A browser that refuses at once never reads the text; its failure is reported by the request itself
  text.catch(() => {});
  await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text })]);
}
