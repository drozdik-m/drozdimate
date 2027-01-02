import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { changeTick, choosePreset, firstChoice, type ExportChoice } from '../export/exportChoice';
import { exportGroups, exportGroupsWithVariants, type ExportPartId } from '../export/exportParts';
import { ExportParts } from './ExportParts';

function Parts({ emptyParts = new Set() }: { emptyParts?: ReadonlySet<ExportPartId> }) {
  const [choice, setChoice] = useState(firstChoice);
  return (
    <ExportParts
      groups={exportGroups}
      choice={choice}
      emptyParts={emptyParts}
      onPresetChange={(preset) => setChoice(choosePreset(choice, preset))}
      onTickChange={(id, isTicked) => setChoice(changeTick(choice, id, isTicked))}
    />
  );
}

const checkbox = (name: string) => screen.getByRole('checkbox', { name });
const ticked = () => screen.getAllByRole('checkbox', { checked: true }).map((box) => box.closest('label')?.textContent?.replace('Internal', ''));

describe('ExportParts', () => {
  it('offers other parts when it is told to, and ticks a detail only with its part', async () => {
    const choice: ExportChoice = { preset: 'custom', ticks: new Set(['final-numbers']) };
    const { rerender } = render(<ExportParts groups={exportGroupsWithVariants} choice={choice} emptyParts={new Set()} onPresetChange={vi.fn()} onTickChange={vi.fn()} />);
    expect(checkbox('Modules not included')).toHaveAttribute('aria-disabled', 'true');

    rerender(
      <ExportParts
        groups={exportGroupsWithVariants}
        choice={changeTick(choice, 'boundaries', true)}
        emptyParts={new Set(['left-out-modules'])}
        onPresetChange={vi.fn()}
        onTickChange={vi.fn()}
      />,
    );
    expect(checkbox('Modules not included')).not.toHaveAttribute('aria-disabled');
    expect(checkbox('Modules not included')).toHaveAccessibleDescription(/^Detail of Boundaries\..*Nothing here yet\.$/);
  });

  it('has the parts in named groups and starts with those of a client', () => {
    render(<Parts />);

    expect(screen.getAllByRole('group').map((group) => [within(group).getAllByRole('checkbox').length, group.querySelector('legend')?.textContent])).toEqual([
      [6, 'Numbers'],
      [3, 'Work'],
      [2, 'Risks'],
      [3, 'Background'],
    ]);
    expect(screen.getByRole('radio', { name: 'Client' })).toBeChecked();
    expect(ticked()).toEqual(['Final number', 'Boundaries']);
  });

  it('reads the tag, the part of a detail and a missing content with the description', () => {
    render(<Parts emptyParts={new Set(['ranges-and-targets'])} />);

    expect(checkbox('Final number')).toHaveAccessibleDescription('The expected effort with its range. The warranty is included, but not mentioned.');
    expect(checkbox('Ranges and targets')).toHaveAccessibleDescription(
      'Internal. Detail of Effort by area. Adds the min, most likely and max effort, and the share of each area with its target. Nothing here yet.',
    );
    expect(checkbox('Descriptions and sources')).toHaveAccessibleDescription(/^Detail of Boundaries\. Adds/);
    expect(screen.getAllByText('Nothing here yet.')).toHaveLength(1);
  });

  it('changes all ticks with a preset, and says how many there are', async () => {
    render(<Parts />);

    await userEvent.click(screen.getByRole('radio', { name: 'Developer' }));
    expect(ticked()).toHaveLength(14);
    expect(screen.getByText('14 parts are ticked.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: 'Client' }));
    expect(screen.getByText('2 parts are ticked.')).toBeInTheDocument();
  });

  it('goes to Custom with a changed tick, and offers a detail only with its part', async () => {
    render(<Parts />);
    expect(checkbox('Descriptions and ranges')).toHaveAttribute('aria-disabled', 'true');

    await userEvent.click(checkbox('Work items'));
    expect(screen.getByRole('radio', { name: 'Custom' })).toBeChecked();
    await userEvent.click(checkbox('Descriptions and ranges'));
    expect(ticked()).toContain('Descriptions and ranges');

    await userEvent.click(checkbox('Work items'));
    expect(ticked()).not.toContain('Descriptions and ranges');
  });

  it('lets a part without content be ticked', async () => {
    render(<Parts emptyParts={new Set(['documents'])} />);

    await userEvent.click(checkbox('Documents'));
    expect(checkbox('Documents')).toBeChecked();
  });

  it('works by keyboard', async () => {
    render(<Parts />);

    await userEvent.tab();
    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.getByRole('radio', { name: 'Developer' })).toBeChecked();
    await userEvent.tab();
    expect(checkbox('Final number')).toHaveFocus();
    await userEvent.keyboard(' ');
    expect(checkbox('Final number')).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Custom' })).toBeChecked();
  });
});
