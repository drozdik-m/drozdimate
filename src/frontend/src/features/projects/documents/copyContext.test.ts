import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { copyContext, type ProjectContext } from './copyContext';

const context: ProjectContext = { text: '# Project context: Garden\n', documentCount: 2, boundaryCount: 3, outdatedCount: 1 };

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

describe('copyContext', () => {
  it('asks for the clipboard before the text has arrived', async () => {
    let arrive: (context: ProjectContext) => void = () => {};
    const copying = copyContext(() => new Promise((resolve) => (arrive = resolve)));

    expect(write).toHaveBeenCalledOnce();
    arrive(context);
    expect(await copying).toEqual({ kind: 'copied', context });
  });

  it('gives the clipboard the text as plain text', async () => {
    await copyContext(() => Promise.resolve(context));

    const blob = await write.mock.calls[0]?.[0][0]?.data['text/plain'];
    expect(blob?.type).toBe('text/plain');
    expect(blob?.size).toBe(context.text.length);
  });

  it('reports no success before the clipboard has the text', async () => {
    let finish: () => void = () => {};
    write.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
    const done = vi.fn();
    const copying = copyContext(() => Promise.resolve(context)).then(done);

    await new Promise((resolve) => setTimeout(resolve));
    expect(done).not.toHaveBeenCalled();

    finish();
    await copying;
    expect(done).toHaveBeenCalledWith({ kind: 'copied', context });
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

    expect(await copyContext(() => Promise.resolve(context))).toEqual({ kind: 'refused' });
  });

  it('passes the error on when the text could not be loaded', async () => {
    const error = new TypeError('Failed to fetch');

    expect(await copyContext(() => Promise.reject(error))).toEqual({ kind: 'failed', error });
  });

  it('reports the request when both fail', async () => {
    const error = new TypeError('Failed to fetch');
    write.mockImplementationOnce(() => Promise.reject(new DOMException('Denied', 'NotAllowedError')));

    expect(await copyContext(() => Promise.reject(error))).toEqual({ kind: 'failed', error });
  });

  it('needs no request when the page has no clipboard', async () => {
    Reflect.deleteProperty(navigator, 'clipboard');
    const load = vi.fn(() => Promise.resolve(context));

    expect(await copyContext(load)).toEqual({ kind: 'refused' });
    expect(load).not.toHaveBeenCalled();
  });
});
