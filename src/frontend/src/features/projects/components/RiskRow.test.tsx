import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from '@/test/MemoryRouter';
import { riskRules, type RiskStatus } from '../risks/pendingRisks';
import { RiskRow, type RiskRowActions, type RiskRowProps } from './RiskRow';
import { RiskRows } from './RiskRows';

const risk = { ...riskRules.create('r1', 'The bank may change', undefined, []), version: 'v1' };
const stored: RiskStatus = { isNew: false, isSaving: false, isGone: false };

const actionsOf = () =>
  ({
    onChangeText: vi.fn(),
    onTextEmpty: vi.fn(),
    onTextDraft: vi.fn(),
    onTextEditing: vi.fn(),
    resumeText: vi.fn(),
    onDetails: vi.fn(),
    onDuplicate: vi.fn(),
    onDelete: vi.fn(),
    onRetry: vi.fn(),
    onDiscard: vi.fn(),
    onLoadLatest: vi.fn(),
    onSaveAsNew: vi.fn(),
    onModule: vi.fn(),
  }) satisfies RiskRowActions;

function renderRow({ status, ...props }: Omit<Partial<RiskRowProps>, 'actions' | 'status'> & { status?: Partial<RiskStatus> } = {}) {
  const actions = actionsOf();
  const { container } = render(
    <RiskRows groups={[]} onMove={vi.fn()}>
      <ul>
        <RiskRow
          risk={risk}
          projectId="p1"
          effort={null}
          workItem={undefined}
          boundary={undefined}
          detailsOpen={false}
          status={{ ...stored, ...status }}
          actions={actions}
          {...props}
        />
      </ul>
    </RiskRows>,
    { wrapper: MemoryRouter },
  );
  return { actions, partOf: (part: string) => container.querySelector(`[data-part="${part}"]`) };
}

// jsdom knows no container queries, so the buttons of wide lists count as hidden
const button = (name: string) => screen.getByRole('button', { name, hidden: true });

describe('RiskRow', () => {
  it('names the risk in every action', async () => {
    const { actions } = renderRow();
    expect(button('Move The bank may change')).toBeInTheDocument();

    await userEvent.click(button('Details of The bank may change'));
    await userEvent.click(button('Duplicate The bank may change'));
    await userEvent.click(button('Delete The bank may change'));

    expect(actions.onDetails.mock.calls).toEqual([['r1']]);
    expect(actions.onDuplicate.mock.calls).toEqual([['r1']]);
    expect(actions.onDelete.mock.calls).toEqual([['r1']]);
  });

  it('has a place for the module only in a project with modules', async () => {
    const { actions, partOf } = renderRow();
    expect(partOf('module')).toBeNull();
    await userEvent.click(button('Actions for The bank may change'));
    expect(await screen.findByRole('menuitem', { name: 'Details' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Module' })).not.toBeInTheDocument();
    expect(actions.onModule).not.toHaveBeenCalled();
  });

  it('opens the choice of the module beside the pressed button', async () => {
    const { actions } = renderRow({ module: { name: 'Sign-in', color: 'violet', from: 'Login' } });
    const chip = button('Module of The bank may change: Sign-in, from Login');
    await userEvent.click(chip);
    expect(actions.onModule).toHaveBeenLastCalledWith('r1', chip);

    const menu = button('Actions for The bank may change');
    await userEvent.click(menu);
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Module' }));
    expect(actions.onModule).toHaveBeenLastCalledWith('r1', menu);
  });

  it('shows the level, the expected extra effort and the response, each with its meaning for screen readers', () => {
    const { partOf } = renderRow({ risk: { ...risk, rating: { likelihood: 'possible', impact: 'major' }, response: 'reduce' }, effort: 40 });

    expect(partOf('level')).toHaveTextContent('Level: High');
    expect(partOf('effort')).toHaveTextContent('Expected extra effort: 40.0 MH');
    expect(partOf('response')).toHaveTextContent('Response: Reduce');
  });

  it('says that a risk is not rated, and that its effort is not known', () => {
    const { partOf } = renderRow();

    expect(partOf('level')).toHaveTextContent('Not rated');
    expect(partOf('effort')).toHaveTextContent('Expected extra effort: –not known');
    expect(partOf('response')).toBeNull();
    expect(partOf('links')).toBeNull();
  });

  it('tells an effort of 0 from an unknown one', () => {
    const { partOf } = renderRow({ effort: 0 });

    expect(partOf('effort')).toHaveTextContent('0.0 MH');
  });

  it('leads to its linked entries', () => {
    renderRow({ workItem: { id: 'w1', name: 'Payment gateway' }, boundary: { id: 'b1', name: undefined } });

    expect(screen.getByRole('link', { name: 'Linked work item: Payment gateway' })).toHaveAttribute('href', '/projects/p1/work-items#item-w1');
    expect(screen.getByRole('link', { name: 'Linked boundary' })).toHaveAttribute('href', '/projects/p1/boundaries#boundary-b1');
  });

  it('changes the text with the version the person started from', async () => {
    const { actions } = renderRow();
    await userEvent.click(button('Edit The bank may change'));
    await userEvent.keyboard('The bank changes{Enter}');

    expect(actions.onChangeText).toHaveBeenCalledWith('r1', 'The bank changes', 'v1');
  });

  it('keeps everything typed for a risk someone else deleted, to save it as a new one', async () => {
    const failure = { reason: 'missing', message: 'This risk was deleted by someone else.' } as const;
    const { actions, partOf } = renderRow({
      risk: { ...risk, impactMh: 120, responseNote: 'Ask the bank' },
      status: { isGone: true, impactMhFailure: failure, responseNoteFailure: failure },
    });

    expect(screen.getByText(/deleted by someone else/)).toHaveTextContent('Your text was not saved.');
    expect(screen.getByText('Impact: 120 MH')).toBeInTheDocument();
    expect(screen.getByText('Ask the bank')).toBeInTheDocument();
    expect(partOf('level')).toBeNull();
    await userEvent.click(button('Save as new risk'));
    expect(actions.onSaveAsNew).toHaveBeenCalledWith('r1');
    await userEvent.click(button('Discard The bank may change'));
    expect(actions.onDiscard.mock.calls.map(([, field]) => field as string)).toEqual(['text', 'description', 'impactMh', 'responseNote']);
  });
});
