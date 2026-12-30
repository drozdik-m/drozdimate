import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from '@/test/MemoryRouter';
import { ReportBar, type ReportBarProps } from './ReportBar';

async function show(props: Partial<ReportBarProps> = {}) {
  const onPrint = vi.fn();
  render(
    <MemoryRouter>
      <ReportBar projectId="p1" state={{ kind: 'ready' }} onPrint={onPrint} {...props} />
    </MemoryRouter>,
  );
  return { onPrint, print: await screen.findByRole('button', { name: 'Print or save as PDF' }) };
}

describe('ReportBar', () => {
  it('prints and leads back to Export', async () => {
    const { onPrint, print } = await show();
    await userEvent.click(print);

    expect(onPrint).toHaveBeenCalledOnce();
    expect(screen.getByRole('link', { name: 'Back to Export' })).toHaveAttribute('href', '/projects/p1/export');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('says which document is prepared and does not print yet', async () => {
    const { onPrint, print } = await show({ state: { kind: 'preparing', documentNumber: 3, documentCount: 1200 } });
    await userEvent.click(print);

    expect(screen.getByRole('status')).toHaveTextContent('Preparing document 3 of 1,200…');
    expect(print).toHaveAttribute('aria-disabled', 'true');
    expect(onPrint).not.toHaveBeenCalled();
  });

  it.each([
    [{ kind: 'loading' }, 'Loading the report'],
    [{ kind: 'failed', onRetry: vi.fn(), retrying: false }, 'The report could not be loaded.'],
    [{ kind: 'empty' }, 'There is nothing to export yet.'],
  ] as const)('says what is going on: %o', async (state, text) => {
    const { print } = await show({ state });

    expect(screen.getByText(text)).toBeInTheDocument();
    expect(print).toHaveAttribute('aria-disabled', 'true');
  });

  it('offers a retry after a failure', async () => {
    const onRetry = vi.fn();
    await show({ state: { kind: 'failed', onRetry, retrying: false } });
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('says when changes are missing', async () => {
    await show({ isChangeMissing: true });

    expect(screen.getByText('Some changes were not stored and are missing.')).toBeInTheDocument();
  });
});
