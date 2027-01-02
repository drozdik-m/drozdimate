import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { plainSpaces } from '@/test/plainSpaces';
import type { VariantNumbers } from '../variants/variantNumbers';
import { VariantCards, type VariantCardsProps } from './VariantCards';
import { demoVariant, demoVariantActions, demoVariants } from './variantDemoData';

const basics: VariantCardsProps['basics'] = {
  modules: [
    { id: 'photos', text: 'Meter photos', color: 'violet', effort: 24 },
    { id: 'payments', text: 'Online payments', color: 'indigo', effort: null },
  ],
  sharedEffort: 12,
  unit: 'mh',
  warranty: 20,
};
const numbers: VariantNumbers = {
  effort: { expected: 32, low: 27, high: 37 },
  withWarranty: { expected: 38.4, low: 32.4, high: 44.4 },
  reserve: 4.2,
  notEstimatedCount: 1,
};

function renderCards(props: Partial<VariantCardsProps> = {}) {
  const actions = { ...demoVariantActions, onRename: vi.fn(), onTick: vi.fn(), onDuplicate: vi.fn(), onDelete: vi.fn(), onSaveAsNew: vi.fn() };
  render(<VariantCards variants={demoVariants} basics={basics} numbers={new Map([['basic', numbers]])} statuses={new Map()} actions={actions} onMove={vi.fn()} {...props} />);
  return actions;
}

const card = (name: string) => screen.getByRole('group', { name });

describe('VariantCards', () => {
  it('shows the work, the modules and the totals of a variant', () => {
    renderCards();

    const text = plainSpaces(card('Basic portal').textContent);
    expect(text).toContain('Work in every variant12.0 MH');
    expect(text).toContain('Expected effort32.0 MH 27 to 37 MH');
    expect(text).toContain('With 20 % warranty38.4 MH 32 to 44 MH');
    expect(text).toContain('Risk reserve4.2 MH');
    expect(text).toContain('1 work item is not estimated');
    expect(within(card('Basic portal')).getByRole('checkbox', { name: 'Meter photos 24.0\u00a0MH' })).toBeChecked();
    expect(within(card('Basic portal')).getByRole('checkbox', { name: 'Online payments No effort' })).not.toBeChecked();
  });

  it('shows all effort in man-days', () => {
    renderCards({ basics: { ...basics, unit: 'md' } });

    const text = plainSpaces(card('Basic portal').textContent);
    expect(text).toContain('Expected effort4.0 MD');
    expect(text).toContain('Meter photos 3.0 MD');
    expect(text).not.toContain('MH');
  });

  it('says what is not there', () => {
    const nothing: VariantNumbers = { effort: null, withWarranty: null, reserve: null, notEstimatedCount: 0 };
    renderCards({ numbers: new Map([['basic', nothing]]) });

    const text = plainSpaces(card('Basic portal').textContent);
    expect(text).toContain('Expected effortNothing estimated');
    expect(text).toContain('Risk reserveNone');
    expect(text).not.toContain('not estimated');
  });

  it('marks the first variant that has a module', () => {
    renderCards({ variants: [demoVariant('empty', { name: 'Empty' }), ...demoVariants] });

    expect(screen.getAllByText('Shown first')).toHaveLength(1);
    expect(within(card('Basic portal')).getByText('Shown first')).toBeInTheDocument();
  });

  it('ticks, duplicates and deletes', async () => {
    const actions = renderCards();

    await userEvent.click(within(card('Basic portal')).getByRole('checkbox', { name: /^Online payments/ }));
    await userEvent.click(within(card('Basic portal')).getByRole('checkbox', { name: /^Meter photos/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Duplicate Full portal' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete Full portal' }));

    expect(actions.onTick.mock.calls).toEqual([
      ['basic', 'payments', true],
      ['basic', 'photos', false],
    ]);
    expect(actions.onDuplicate).toHaveBeenCalledExactlyOnceWith('full');
    expect(actions.onDelete).toHaveBeenCalledExactlyOnceWith('full');
  });

  it('renames with the version that the person saw, and refuses a taken name', async () => {
    const actions = renderCards();
    await userEvent.click(screen.getByRole('button', { name: 'Edit Basic portal' }));
    const input = screen.getByRole('textbox', { name: 'Name of Basic portal' });

    await userEvent.clear(input);
    await userEvent.type(input, 'Full portal{Enter}');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(actions.onRename).not.toHaveBeenCalled();

    await userEvent.clear(input);
    await userEvent.type(input, 'Small portal{Enter}');
    expect(actions.onRename).toHaveBeenCalledExactlyOnceWith('basic', 'Small portal', 'v1');
  });

  it('keeps a typed name whose variant someone else deleted', async () => {
    const nameFailure = { reason: 'missing', message: 'Someone else deleted this variant.' } as const;
    const actions = renderCards({ statuses: new Map([['basic', { isNew: false, isSaving: false, isGone: true, nameFailure }]]) });

    await userEvent.click(screen.getByRole('button', { name: 'Save as new variant' }));
    expect(actions.onSaveAsNew).toHaveBeenCalledExactlyOnceWith('basic');
    expect(screen.queryByRole('button', { name: 'Edit Basic portal' })).not.toBeInTheDocument();
  });
});
