import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from '@/test/MemoryRouter';
import type { Boundary, ProjectDocumentListItem } from '../api';
import { BoundaryDetailsPanel, type BoundaryDetailsPanelProps } from './BoundaryDetailsPanel';

const boundary: Boundary = { id: 'one', type: 'constraint', text: 'Hosting', description: 'Old', sourceDocumentId: null, version: 'v1', moduleId: null, moduleVersion: 'm1' };
const documents = [
  { id: 'brief', name: 'Project brief', state: 'current' },
  { id: 'notes', name: 'Notes', state: 'outdated' },
] as ProjectDocumentListItem[];

function renderPanel(props: Partial<BoundaryDetailsPanelProps> = {}) {
  const handlers = { onSourceChange: vi.fn(), onStore: vi.fn(), onClose: vi.fn(), onDraftChange: vi.fn() };
  const panel = (changed: Partial<BoundaryDetailsPanelProps> = {}) => (
    <BoundaryDetailsPanel
      boundary={boundary}
      projectId="p1"
      documents={{ state: 'loaded', items: documents }}
      actions={{ onRetry: vi.fn(), onDiscard: vi.fn(), onLoadLatest: vi.fn() }}
      {...handlers}
      {...props}
      {...changed}
    />
  );
  const { rerender } = render(panel(), { wrapper: MemoryRouter });
  return { ...handlers, update: (changed: Partial<BoundaryDetailsPanelProps>) => rerender(panel(changed)) };
}

const source = () => screen.getByRole('combobox', { name: 'Source of Hosting' });

describe('BoundaryDetailsPanel', () => {
  it('offers "No source" first, then all documents in their order with their state', async () => {
    renderPanel();
    await userEvent.click(source());

    const options = await screen.findAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['No source', 'Project brief', 'Notes Outdated']);
  });

  it('stores a choice at once and leaves the description alone', async () => {
    const { onSourceChange, onStore } = renderPanel();
    await userEvent.click(source());
    await userEvent.click(await screen.findByRole('option', { name: 'Project brief' }));

    expect(onSourceChange.mock.calls).toEqual([['brief']]);
    expect(onStore).not.toHaveBeenCalled();
  });

  it('removes the source', async () => {
    const { onSourceChange } = renderPanel({ boundary: { ...boundary, sourceDocumentId: 'notes' } });
    await userEvent.click(source());
    await userEvent.click(await screen.findByRole('option', { name: 'No source' }));

    expect(onSourceChange.mock.calls).toEqual([[null]]);
  });

  it('returns to the stored source after a refusal, without storing it again', async () => {
    const { onSourceChange, update } = renderPanel();
    update({ boundary: { ...boundary, sourceDocumentId: 'brief' } });
    expect(source()).toHaveTextContent('Project brief');

    update({ boundary });

    expect(source()).toHaveTextContent('No source');
    expect(onSourceChange).not.toHaveBeenCalled();
  });

  it('stores the description with the version the person saw, and closes', async () => {
    const { onStore, onClose } = renderPanel();
    expect(screen.getByRole('textbox', { name: /^Description of Hosting/ })).toHaveFocus();
    await userEvent.keyboard(' and new');
    await userEvent.click(screen.getByRole('button', { name: 'Close the details of Hosting' }));

    expect(onStore).toHaveBeenCalledWith('Old and new', 'v1');
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('links to the documents when there are none', () => {
    renderPanel({ documents: { state: 'loaded', items: [] } });

    expect(screen.getByText(/This project has no documents yet\./)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Documents' })).toHaveAttribute('href', '/projects/p1/documents');
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('offers to load the documents again, while the description still works', async () => {
    const onRetry = vi.fn();
    renderPanel({ documents: { state: 'failed', onRetry, retrying: false } });
    expect(screen.getByRole('textbox')).toBeEnabled();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(onRetry).toHaveBeenCalledOnce();
  });
});
