import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider, ToastViewport } from '@/components/ui/Toast';
import { ApiError } from '@/lib/api/errors';
import { copyContext, type CopyContextResult } from '../documents/copyContext';
import { CopyContextButton } from './CopyContextButton';

// The clipboard has its own tests in copyContext.test.ts
vi.mock('../documents/copyContext', () => ({ copyContext: vi.fn() }));

const answer = (result: CopyContextResult) => vi.mocked(copyContext).mockResolvedValueOnce(result);
const copied = (length: number, documentCount: number, boundaryCount: number, outdatedCount: number) =>
  answer({ kind: 'copied', context: { text: 'd'.repeat(length), documentCount, boundaryCount, outdatedCount } });

beforeEach(() => vi.mocked(copyContext).mockReset());

function renderButton(nothingToCopy = false) {
  render(
    <ToastProvider>
      <CopyContextButton onLoad={vi.fn()} nothingToCopy={nothingToCopy} />
      <ToastViewport />
    </ToastProvider>,
  );
  return screen.getByRole('button', { name: 'Copy context for AI' });
}

describe('CopyContextButton', () => {
  it.each([
    [84_300, 5, 14, 2, '5 documents, 14 boundaries, 84,300 characters. 2 outdated documents were left out.'],
    [1_200, 1, 1, 1, '1 document, 1 boundary, 1,200 characters. 1 outdated document was left out.'],
    [900, 3, 0, 0, '3 documents, 900 characters.'],
    [700, 0, 2, 0, '2 boundaries, 700 characters.'],
  ])('says what was copied: %i characters of %i documents and %i boundaries without %i', async (length, documents, boundaries, outdated, message) => {
    copied(length, documents, boundaries, outdated);

    await userEvent.click(renderButton());

    expect(await screen.findByText('Context copied')).toBeInTheDocument();
    expect(screen.getByText(message)).toBeInTheDocument();
  });

  it.each<[string, CopyContextResult, string]>([
    ['the browser refused', { kind: 'refused' }, 'The browser refused access to the clipboard. Allow it for this page and try again.'],
    ['the connection is lost', { kind: 'failed', error: new TypeError('Failed to fetch') }, 'The server could not be reached. Try again.'],
    ['the server failed', { kind: 'failed', error: new ApiError(500) }, 'The server could not put the context together. Try again.'],
    [
      'the last current document was just marked',
      { kind: 'failed', error: new ApiError(400, { code: 'ProjectContextEmpty' }) },
      'All documents are marked as outdated and there are no boundaries.',
    ],
  ])('says why nothing was copied when %s', async (_, result, message) => {
    answer(result);

    await userEvent.click(renderButton());

    expect(await screen.findByText('The context was not copied')).toBeInTheDocument();
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.queryByText('Context copied')).not.toBeInTheDocument();
  });

  it('starts one copy at a time and can start again afterwards', async () => {
    let finish: (result: CopyContextResult) => void = () => {};
    vi.mocked(copyContext).mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    const button = renderButton();

    await userEvent.dblClick(button);
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(copyContext).toHaveBeenCalledOnce();

    finish({ kind: 'refused' });
    await screen.findByText('The context was not copied');
    copied(10, 1, 0, 0);
    await userEvent.click(button);
    expect(await screen.findByText('Context copied')).toBeInTheDocument();
  });

  it('is unavailable and says why with nothing to copy, and keeps focus', async () => {
    const button = renderButton(true);

    button.focus();
    await userEvent.click(button);

    expect(button).toHaveFocus();
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAccessibleDescription('All documents are marked as outdated and there are no boundaries.');
    expect(copyContext).not.toHaveBeenCalled();
  });
});
