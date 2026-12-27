import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from '@/test/MemoryRouter';
import type { Boundary } from '../api';
import type { BoundaryStatus } from '../boundaries/pendingBoundaries';
import { BoundaryGroups } from './BoundaryGroups';
import { BoundaryRow, type BoundaryRowActions, type BoundaryRowProps } from './BoundaryRow';

const hosting: Boundary = { id: 'hosting', type: 'assumption', text: 'Hosting in the EU', description: '', sourceDocumentId: null, version: 'v1' };
const stored: BoundaryStatus = { isNew: false, isSaving: false, isGone: false };

function renderRow({ status, ...props }: Omit<Partial<BoundaryRowProps>, 'actions' | 'status'> & { status?: Partial<BoundaryStatus> } = {}) {
  const actions = {
    onChangeText: vi.fn(),
    onTextEmpty: vi.fn(),
    onTextDraft: vi.fn(),
    onTextEditing: vi.fn(),
    resumeText: vi.fn(),
    onChangeType: vi.fn(),
    onDetails: vi.fn(),
    onDelete: vi.fn(),
    onRetry: vi.fn(),
    onDiscard: vi.fn(),
    onLoadLatest: vi.fn(),
    onSaveAsNew: vi.fn(),
  } satisfies BoundaryRowActions;
  render(
    <BoundaryGroups groups={[]} onMove={vi.fn()}>
      <ul>
        <BoundaryRow boundary={hosting} projectId="p1" source={undefined} detailsOpen={false} status={{ ...stored, ...status }} actions={actions} {...props} />
      </ul>
    </BoundaryGroups>,
    { wrapper: MemoryRouter },
  );
  return actions;
}

// jsdom knows no container queries, so the buttons of wide lists count as hidden
const button = (name: string) => screen.getByRole('button', { name, hidden: true });

describe('BoundaryRow', () => {
  it('names the boundary in every action', async () => {
    const actions = renderRow();
    expect(button('Move Hosting in the EU')).toBeInTheDocument();

    await userEvent.click(button('Details of Hosting in the EU'));
    await userEvent.click(button('Delete Hosting in the EU'));

    expect(actions.onDetails.mock.calls).toEqual([['hosting']]);
    expect(actions.onDelete.mock.calls).toEqual([['hosting']]);
  });

  it('names a long boundary by its beginning, but reads the text itself in full', () => {
    const text = 'word '.repeat(100).trim();
    renderRow({ boundary: { ...hosting, text } });

    expect(button(`Delete ${'word '.repeat(12).trim()}…`)).toBeInTheDocument();
    expect(button(`Edit ${text}`)).toHaveTextContent(text);
  });

  it.each([
    ['Move Hosting in the EU to…', ['Move to Constraints', 'Move to Exclusions']],
    ['Actions for Hosting in the EU', ['Move to Constraints', 'Move to Exclusions', 'Details', 'Delete']],
  ])('offers the other groups in the menu "%s"', async (name, items) => {
    const actions = renderRow();
    await userEvent.click(button(name));

    expect((await screen.findAllByRole('menuitem')).map((item) => item.textContent)).toEqual(items);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Move to Exclusions' }));
    expect(actions.onChangeType.mock.calls).toEqual([['hosting', 'exclusion']]);
  });

  it('changes the text with the version the person started from', async () => {
    const actions = renderRow();
    await userEvent.click(button('Edit Hosting in the EU'));
    await userEvent.keyboard('Hosting{Enter}');

    expect(actions.onChangeText).toHaveBeenCalledWith('hosting', 'Hosting', 'v1');
    expect(actions.onTextEditing.mock.calls).toEqual([['hosting', true], ['hosting', false]]);
  });

  it('keeps a text that is too long and says by how much', async () => {
    const actions = renderRow();
    await userEvent.click(button('Edit Hosting in the EU'));
    await userEvent.paste('n'.repeat(512));
    await userEvent.keyboard('{Enter}');

    expect(screen.getByRole('textbox')).toHaveAccessibleDescription('12 characters too long. A boundary can have at most 500.');
    expect(actions.onChangeText).not.toHaveBeenCalled();
  });

  it('shows the information icon only with a description', () => {
    renderRow();
    expect(screen.queryByRole('button', { name: /Show the description/ })).not.toBeInTheDocument();
  });

  it.each([
    [{ documentId: 'd1', name: 'Project brief', outdated: false }, 'Source: Project brief', false],
    [{ documentId: 'd1', name: 'Notes', outdated: true }, 'Source: Notes', true],
    [{ documentId: 'd1', outdated: false }, 'Source: Source document', false],
  ])('links to its source %j', (source, name, outdated) => {
    renderRow({ source });

    expect(screen.getByRole('link', { name })).toHaveAttribute('href', '/projects/p1/documents/d1');
    expect(screen.queryAllByText('Outdated')).toHaveLength(outdated ? 1 : 0);
  });

  it('allows only the text of a boundary that is not stored yet', async () => {
    const actions = renderRow({ status: { isNew: true, isSaving: true } });

    for (const name of ['Move Hosting in the EU', 'Move Hosting in the EU to…', 'Details of Hosting in the EU', 'Delete Hosting in the EU', 'Actions for Hosting in the EU']) {
      expect(button(name)).toHaveAttribute('aria-disabled', 'true');
    }
    await userEvent.click(button('Delete Hosting in the EU'));
    expect(actions.onDelete).not.toHaveBeenCalled();
    expect(button('Edit Hosting in the EU')).toBeEnabled();
    expect(screen.getByText('Saving')).toBeInTheDocument();
  });

  it.each([
    ['unknown', ['Retry the text of Hosting in the EU', 'Discard the text of Hosting in the EU'], ['onRetry', 'onDiscard']],
    ['changed', ['Load latest the text of Hosting in the EU'], ['onLoadLatest']],
  ] as const)('offers what helps after a failure: %s', async (reason, names, called) => {
    const actions = renderRow({ status: { textFailure: { reason, message: 'The reason.' } } });
    expect(screen.getByText(/The reason\./)).toHaveTextContent('Not saved.');

    for (const [index, name] of names.entries()) {
      await userEvent.click(button(name));
      expect(actions[called[index]]).toHaveBeenCalledWith('hosting', 'text');
    }
  });

  it('offers no retry for a text that can never be stored as it is', () => {
    renderRow({
      boundary: { ...hosting, text: 'x'.repeat(501) },
      status: { isNew: true, textFailure: { reason: 'refused', message: '1 character too long.' } },
    });

    expect(screen.queryByRole('button', { name: /^Retry/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Discard/ })).toBeInTheDocument();
  });

  it('shows one message for a pasted list of unknown outcome, below its last row', async () => {
    const textFailure = { reason: 'unknown', message: 'No clear answer.' } as const;
    renderRow({ status: { isNew: true, textFailure, uncertain: { count: 20, isLast: false } } });
    expect(screen.queryByText(/No clear answer/)).not.toBeInTheDocument();

    const actions = renderRow({ status: { isNew: true, textFailure, uncertain: { count: 20, isLast: true } } });
    expect(screen.getByText(/No clear answer/)).toHaveTextContent('These 20 boundaries may not be saved. No clear answer.');
    await userEvent.click(screen.getByRole('button', { name: 'Retry all 20' }));
    expect(actions.onRetry).toHaveBeenCalledWith('hosting', 'text');
  });

  it('leaves the problem of the description to the open details', () => {
    const descriptionFailure = { reason: 'unknown', message: 'The reason.' } as const;
    renderRow({ status: { descriptionFailure }, detailsOpen: true, children: 'Details' });

    expect(screen.queryByText(/The reason\./)).not.toBeInTheDocument();
  });

  it('keeps the texts of a boundary someone else deleted, to save it as a new one', async () => {
    const failure = { reason: 'missing', message: 'This boundary was deleted by someone else.' } as const;
    const actions = renderRow({ boundary: { ...hosting, description: 'Backups too' }, status: { isGone: true, descriptionFailure: failure } });

    expect(screen.getByText(/deleted by someone else/)).toHaveTextContent('Your text was not saved.');
    expect(screen.getByText('Backups too')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Hosting in the EU', hidden: true })).not.toBeInTheDocument();
    await userEvent.click(button('Save as new boundary'));
    expect(actions.onSaveAsNew).toHaveBeenCalledWith('hosting');
    await userEvent.click(button('Discard Hosting in the EU'));
    expect(actions.onDiscard.mock.calls).toEqual([['hosting', 'text'], ['hosting', 'description']]);
  });
});
