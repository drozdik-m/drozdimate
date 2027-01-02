import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from '@/test/MemoryRouter';
import { RiskDetailsPanel, type RiskDetailsPanelProps } from './RiskDetailsPanel';

const risk = {
  id: 'r1',
  text: 'Gateway',
  description: 'Old',
  version: 'v1',
  rating: { likelihood: 'possible', impact: 'major' },
  impactMh: null,
  response: null,
  responseNote: '',
  workItemId: null,
  boundaryId: null,
  moduleId: null,
  moduleVersion: 'm1',
} satisfies RiskDetailsPanelProps['risk'];

function renderPanel(props: Partial<RiskDetailsPanelProps> = {}) {
  const handlers = {
    onClose: vi.fn(),
    onDraftChange: vi.fn(),
    onDescribe: vi.fn(),
    onRate: vi.fn(),
    onSetImpactMh: vi.fn(),
    onRespond: vi.fn(),
    onNoteResponse: vi.fn(),
    onLinkWorkItem: vi.fn(),
    onLinkBoundary: vi.fn(),
  };
  const actions = { onRetry: vi.fn(), onDiscard: vi.fn(), onLoadLatest: vi.fn() };
  const panel = (changed: Partial<RiskDetailsPanelProps> = {}) => (
    <RiskDetailsPanel
      risk={risk}
      projectId="p1"
      expectedEffort={1000}
      focusOnMount
      workItems={{ state: 'loaded', options: [{ value: 'w1', label: 'Payment gateway', context: 'Integrations' }] }}
      boundaries={{ state: 'loaded', options: [{ value: 'b1', label: 'The gateway stays', group: 'Assumptions' }] }}
      status={{}}
      actions={actions}
      {...handlers}
      {...props}
      {...changed}
    />
  );
  const { rerender } = render(panel(), { wrapper: MemoryRouter });
  return { ...handlers, ...actions, update: (changed: Partial<RiskDetailsPanelProps>) => rerender(panel(changed)) };
}

const impact = () => screen.getByRole('textbox', { name: /^Impact in MH/ });
const note = () => screen.getByRole('textbox', { name: /^Note about the response/ });
const description = () => screen.getByRole('textbox', { name: /^Description/ });

describe('RiskDetailsPanel', () => {
  it('starts at the picked cell and stores another one at once', async () => {
    const { onRate } = renderPanel();
    expect(screen.getByRole('button', { name: 'Possible, Major, about 100 MH: High' })).toHaveFocus();

    await userEvent.keyboard('{ArrowRight}{Enter}');

    expect(onRate.mock.calls).toEqual([[{ likelihood: 'possible', impact: 'severe' }]]);
  });

  it('removes the rating', async () => {
    const { onRate } = renderPanel();
    await userEvent.click(screen.getByRole('button', { name: 'Remove the rating' }));

    expect(onRate.mock.calls).toEqual([[null]]);
  });

  it('leads to the work items and to the explanation', () => {
    renderPanel();

    expect(screen.getByRole('link', { name: 'Work items' })).toHaveAttribute('href', '/projects/p1/work-items');
    expect(screen.getByRole('link', { name: 'How risks are rated' })).toHaveAttribute('href', '/projects/p1/settings/risks');
  });

  it.each([
    [null, 1],
    [undefined, 0],
    [1000, 0],
  ])('asks for estimates only when there are none: %s', (expectedEffort, count) => {
    renderPanel({ expectedEffort });

    expect(screen.queryAllByText(/Estimate some work items to see it in MH/)).toHaveLength(count);
  });

  it('stores the impact with Enter and keeps the focus', async () => {
    const { onSetImpactMh, onDraftChange, onClose } = renderPanel();
    await userEvent.type(impact(), '12,5');
    expect(onDraftChange).toHaveBeenLastCalledWith('impactMh', '12,5', 'v1');
    await userEvent.keyboard('{Enter}');

    expect(onSetImpactMh.mock.calls).toEqual([[12.5, 'v1']]);
    expect(onDraftChange).toHaveBeenLastCalledWith('impactMh', undefined, 'v1');
    expect(impact()).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('removes the impact when its field is emptied, and stores the same number only once', async () => {
    const { onSetImpactMh } = renderPanel({ risk: { ...risk, impactMh: 120 } });
    await userEvent.clear(impact());
    await userEvent.type(impact(), '120.0');
    await userEvent.tab();
    expect(onSetImpactMh).not.toHaveBeenCalled();

    await userEvent.clear(impact());
    await userEvent.tab();
    expect(onSetImpactMh.mock.calls).toEqual([[null, 'v1']]);
  });

  it('brings the stored impact back with Escape, and closes with the next one', async () => {
    const { onSetImpactMh, onClose } = renderPanel({ risk: { ...risk, impactMh: 120 } });
    await userEvent.type(impact(), '7');
    await userEvent.keyboard('{Escape}');
    expect(impact()).toHaveValue('120');
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(onSetImpactMh).not.toHaveBeenCalled();
  });

  it.each([
    ['abc', 'The impact of a risk must be from 0 to 10,000 man-hours.'],
    ['10000.5', 'The impact of a risk must be from 0 to 10,000 man-hours.'],
    ['1.234', 'The impact of a risk can have at most 2 decimal places.'],
  ])('keeps an impact that is not allowed and stays open: %s', async (typed, message) => {
    const { onSetImpactMh, onClose } = renderPanel();
    await userEvent.type(impact(), typed);
    await userEvent.click(screen.getByRole('button', { name: 'Close the details of Gateway' }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(impact()).toHaveValue(typed);
    expect([onSetImpactMh, onClose].map((handler) => handler.mock.calls)).toEqual([[], []]);
  });

  it.each([
    [{ impactMh: 120 }, 1000, 'Used instead of about 100\u00a0MH from the matrix.'],
    [{ impactMh: 0 }, 1000, 'Used instead of about 100\u00a0MH from the matrix.'],
    [{ impactMh: 120, rating: null }, 1000, 'Pick a cell to say how likely it is. Until then this number does not count.'],
    [{ impactMh: 120 }, null, 'Optional. Picking a cell is usually the better guess.'],
    [{}, 1000, 'Optional. Picking a cell is usually the better guess.'],
  ])('says what the impact does: %j', (values, expectedEffort, text) => {
    renderPanel({ risk: { ...risk, ...values }, expectedEffort });

    expect(impact()).toHaveAccessibleDescription(text);
  });

  it('stores a response at once, and offers none first', async () => {
    const { onRespond, update } = renderPanel();
    await userEvent.click(screen.getByRole('combobox', { name: 'Response of Gateway' }));
    const options = await screen.findAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual([
      'No response',
      'Avoid Change the plan so that it cannot happen.',
      'Reduce Make it less likely or less harmful.',
      'Transfer Let someone else carry it, such as a supplier or the client.',
      'Accept Do nothing now and live with it if it happens.',
    ]);
    await userEvent.click(options[2]);
    expect(onRespond.mock.calls).toEqual([['reduce']]);

    update({ risk: { ...risk, response: 'reduce' } });
    await userEvent.click(screen.getByRole('combobox', { name: 'Response of Gateway' }));
    await userEvent.click(await screen.findByRole('option', { name: 'No response' }));
    expect(onRespond).toHaveBeenLastCalledWith(null);
  });

  it('stores each text when it is left, on its own', async () => {
    const { onNoteResponse, onDescribe } = renderPanel();
    await userEvent.type(note(), 'Test early');
    await userEvent.click(description());
    expect(onNoteResponse.mock.calls).toEqual([['Test early', 'v1']]);
    expect(onDescribe).not.toHaveBeenCalled();

    await userEvent.type(description(), ' and new');
    await userEvent.click(impact());
    expect(onDescribe.mock.calls).toEqual([['Old and new', 'v1']]);
  });

  it('stores what is typed and closes with Escape', async () => {
    const { onNoteResponse, onClose } = renderPanel();
    await userEvent.type(note(), 'Test early{Escape}');

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(onNoteResponse).toHaveBeenCalledExactlyOnceWith('Test early', 'v1');
  });

  it('links and unlinks entries at once', async () => {
    const { onLinkWorkItem, onLinkBoundary, update } = renderPanel();
    await userEvent.type(screen.getByRole('combobox', { name: 'Work item of Gateway' }), 'pay');
    await userEvent.click(await screen.findByRole('option', { name: 'Payment gateway Integrations' }));
    expect(onLinkWorkItem.mock.calls).toEqual([['w1']]);

    update({ risk: { ...risk, boundaryId: 'b1' } });
    await userEvent.click(screen.getByRole('button', { name: 'Remove link of Gateway' }));
    expect(onLinkBoundary.mock.calls).toEqual([[null]]);
  });

  it('closes an open list with Escape before it closes itself, and keeps the link', async () => {
    const { onLinkWorkItem, onClose } = renderPanel({ risk: { ...risk, workItemId: 'w1' } });
    const field = screen.getByRole('combobox', { name: 'Work item of Gateway' });
    await userEvent.click(field);
    await screen.findByRole('listbox');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(field).toHaveAttribute('aria-expanded', 'false'));
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(field).toHaveValue('Payment gateway');
    expect(onLinkWorkItem).not.toHaveBeenCalled();
  });

  it('says where entries to link come from when there are none', () => {
    renderPanel({ workItems: { state: 'loaded', options: [] }, boundaries: { state: 'loaded', options: [] } });

    // The first one stands below the matrix
    expect(screen.getAllByRole('link', { name: 'Work items' })).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Boundaries' })).toHaveAttribute('href', '/projects/p1/boundaries');
  });

  it('offers to load a list again, while everything else works', async () => {
    const onRetry = vi.fn();
    renderPanel({ workItems: { state: 'failed', onRetry, retrying: false }, boundaries: { state: 'loading' } });
    expect(screen.getByText('Loading the boundaries…')).toBeInTheDocument();
    expect(description()).toBeEnabled();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('says what is not stored, each beside its field', async () => {
    const failure = { reason: 'unknown', message: 'No answer.' } as const;
    const { onRetry } = renderPanel({ status: { impactMhFailure: failure, responseNoteFailure: failure, descriptionFailure: failure } });

    await userEvent.click(screen.getByRole('button', { name: 'Retry the impact of Gateway' }));
    await userEvent.click(screen.getByRole('button', { name: 'Retry the note about the response of Gateway' }));
    await userEvent.click(screen.getByRole('button', { name: 'Retry the description of Gateway' }));

    expect(onRetry.mock.calls).toEqual([['r1', 'impactMh'], ['r1', 'responseNote'], ['r1', 'description']]);
  });
});
