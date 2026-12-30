import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { copyMarkdown, type MarkdownCopy } from './copyMarkdown';

const copy: MarkdownCopy = { text: '# Garden\n', outdatedCount: 1, isEverythingStored: true };

/** Reads the text as a browser does: it waits for the promise, and fails when the promise fails */
const write = vi.fn(async (items: { data: Record<string, Promise<Blob>> }[]) => {
  await items[0]?.data['text/plain'];
});

class FakeClipboardItem {
  readonly data: Record<string, Promise<Blob>>;

  constructor(data: Record<string, Promise<Blob>>) {
    this.data = data;
  }
}

const setClipboard = (value: unknown) => Object.defineProperty(navigator, 'clipboard', { value, configurable: true });

beforeEach(() => {
  write.mockClear();
  setClipboard({ write });
  vi.stubGlobal('ClipboardItem', FakeClipboardItem);
});

afterEach(() => {
  Reflect.deleteProperty(navigator, 'clipboard');
  vi.unstubAllGlobals();
});

describe('copyMarkdown', () => {
  it('asks for the clipboard before the text has arrived', async () => {
    let arrive: (copy: MarkdownCopy) => void = () => {};
    const copying = copyMarkdown(() => new Promise((resolve) => (arrive = resolve)));

    expect(write).toHaveBeenCalledOnce();
    arrive(copy);
    expect(await copying).toEqual({ kind: 'copied', copy });
  });

  it('gives the clipboard the text as plain text', async () => {
    await copyMarkdown(() => Promise.resolve(copy));

    const blob = await write.mock.calls[0]?.[0][0]?.data['text/plain'];
    expect(blob?.type).toBe('text/plain');
    expect(blob?.size).toBe(copy.text.length);
  });

  it('reports no success before the clipboard has the text', async () => {
    let finish: () => void = () => {};
    write.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
    const done = vi.fn();
    const copying = copyMarkdown(() => Promise.resolve(copy)).then(done);

    await new Promise((resolve) => setTimeout(resolve));
    expect(done).not.toHaveBeenCalled();

    finish();
    await copying;
    expect(done).toHaveBeenCalledWith({ kind: 'copied', copy });
  });

  it.each([
    ['refuses', () => Promise.reject(new DOMException('Denied', 'NotAllowedError'))],
    [
      'throws at once',
      () => {
        throw new TypeError('Not supported');
      },
    ],
  ])('says so when the browser %s', async (_, refuse) => {
    write.mockImplementationOnce(refuse);

    expect(await copyMarkdown(() => Promise.resolve(copy))).toEqual({ kind: 'refused', copy });
  });

  it('passes the error on when the text could not be loaded', async () => {
    const error = new TypeError('Failed to fetch');

    expect(await copyMarkdown(() => Promise.reject(error))).toEqual({ kind: 'failed', error });
  });

  it('reports the request when both fail', async () => {
    const error = new TypeError('Failed to fetch');
    write.mockImplementationOnce(() => Promise.reject(new DOMException('Denied', 'NotAllowedError')));

    expect(await copyMarkdown(() => Promise.reject(error))).toEqual({ kind: 'failed', error });
  });

  it('has the text ready when the page has no clipboard', async () => {
    Reflect.deleteProperty(navigator, 'clipboard');

    expect(await copyMarkdown(() => Promise.resolve(copy))).toEqual({ kind: 'refused', copy });
  });

  it('leaves the clipboard as it is when there is nothing to export', async () => {
    const written = vi.fn();
    write.mockImplementationOnce(async (items) => {
      await items[0]?.data['text/plain'];
      written();
    });

    expect(await copyMarkdown(() => Promise.resolve(undefined))).toEqual({ kind: 'empty' });
    expect(written).not.toHaveBeenCalled();
  });
});
