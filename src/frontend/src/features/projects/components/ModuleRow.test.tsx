import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { plainSpaces } from '@/test/plainSpaces';
import type { TextStatus } from '../textList/pendingTexts';
import { ModuleDetailsPanel } from './ModuleDetailsPanel';
import { ModuleRow, type ModuleRowProps } from './ModuleRow';
import { ModuleRows } from './ModuleRows';
import { demoModuleActions, demoModuleItems, moduleNumbers } from './variantDemoData';

const stored: TextStatus = { isNew: false, isSaving: false, isGone: false };
const [photos] = demoModuleItems;

function renderRow(props: Partial<ModuleRowProps> = {}) {
  const actions = { ...demoModuleActions, onChangeText: vi.fn(), onDetails: vi.fn(), onDelete: vi.fn() };
  const { container } = render(
    <ModuleRows groups={[]} onMove={vi.fn()}>
      <ul>
        <ModuleRow module={photos} names={demoModuleItems} unit="mh" numbers={moduleNumbers()} variantCount={2} status={stored} actions={actions} detailsOpen={false} {...props} />
      </ul>
    </ModuleRows>,
  );
  return {
    actions,
    partOf: (part: string) => {
      const element = container.querySelector(`[data-part="${part}"]`);
      return element ? plainSpaces(element.textContent) : undefined;
    },
  };
}

// jsdom knows no container queries, so the buttons of wide lists count as hidden
const button = (name: string) => screen.getByRole('button', { name, hidden: true });

describe('ModuleRow', () => {
  it('shows what the module takes and where it is used', () => {
    const { partOf } = renderRow({ numbers: moduleNumbers({ notEstimatedCount: 1 }) });

    expect(partOf('effort')).toBe('87.3 MH');
    expect(partOf('entries')).toBe('5 work items · 1 risk · 1 boundary');
    expect(partOf('missing')).toBe('1 not estimated');
    expect(partOf('variants')).toBe('In 2 variants');
  });

  it('converts the effort to man-days', () => {
    expect(renderRow({ unit: 'md', numbers: moduleNumbers({ effort: 80 }) }).partOf('effort')).toBe('10.0 MD');
  });

  it('says what is missing', () => {
    const { partOf } = renderRow({ variantCount: 0, numbers: moduleNumbers({ effort: null, workItemCount: 0, riskCount: 0, boundaryCount: 0 }) });

    expect(partOf('effort')).toBe('No effort');
    expect(partOf('entries')).toBe('Nothing assigned yet');
    expect(partOf('missing')).toBeUndefined();
    expect(partOf('variants')).toBe('In no variant');
  });

  it('says nothing about variants without any, and no number before it is known', () => {
    const { partOf } = renderRow({ variantCount: undefined, numbers: undefined });

    expect(partOf('variants')).toBeUndefined();
    expect(partOf('effort')).toBeUndefined();
  });

  it('can be renamed, described and deleted, but not duplicated', async () => {
    const { actions } = renderRow();

    await userEvent.click(button('Edit Meter photos'));
    const input = screen.getByRole('textbox', { name: 'Name of Meter photos' });
    await userEvent.clear(input);
    await userEvent.type(input, 'online payments{Enter}');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(actions.onChangeText).not.toHaveBeenCalled();
    // Its own name in other letters is free
    await userEvent.clear(input);
    await userEvent.type(input, 'METER PHOTOS{Enter}');
    expect(actions.onChangeText).toHaveBeenCalledExactlyOnceWith('photos', 'METER PHOTOS', 'v1');

    await userEvent.click(button('Details of Meter photos'));
    await userEvent.click(button('Delete Meter photos'));
    expect(actions.onDetails).toHaveBeenCalledWith('photos');
    expect(actions.onDelete).toHaveBeenCalledWith('photos');
    expect(screen.queryByRole('button', { name: /^Duplicate/, hidden: true })).not.toBeInTheDocument();
  });
});

describe('ModuleDetailsPanel', () => {
  it('stores a color at once and the description when it closes', async () => {
    const onColorChange = vi.fn();
    const onStore = vi.fn();
    const onClose = vi.fn();
    render(
      <ModuleDetailsPanel module={photos} onColorChange={onColorChange} onStore={onStore} onClose={onClose} onDraftChange={vi.fn()} actions={demoModuleActions} />,
    );
    const description = screen.getByRole('textbox', { name: 'Description (optional) of Meter photos' });
    expect(description).toHaveAccessibleDescription(/^What the module contains\. Write it so that it also reads as an exclusion/);
    expect(screen.getAllByRole('radio')).toHaveLength(10);

    await userEvent.click(screen.getByRole('radio', { name: 'Olive' }));
    expect(onColorChange).toHaveBeenCalledExactlyOnceWith('olive');

    await userEvent.clear(description);
    await userEvent.type(description, 'Photos only');
    await userEvent.click(screen.getByRole('button', { name: 'Close the details of Meter photos' }));
    expect(onStore).toHaveBeenCalledExactlyOnceWith('Photos only', 'v1');
    expect(onClose).toHaveBeenCalledOnce();
  });
});
