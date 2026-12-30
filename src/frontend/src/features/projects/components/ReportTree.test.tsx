import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { TreeItem } from '../export/blocks';
import { ReportTree } from './ReportTree';

const item = (name: string, level: number, values: Partial<TreeItem> = {}): TreeItem => ({ key: name, name, level, isBranch: false, effort: '10.0 MH', ...values });

/** The names of the branches an item stands in, from the top */
function pathOf(name: string): string[] {
  const path: string[] = [];
  for (let entry = screen.getByText(name).closest('li')?.parentElement?.closest('li'); entry; entry = entry.parentElement?.closest('li')) {
    path.unshift(entry.querySelector('span')?.textContent ?? '');
  }
  return path;
}

describe('ReportTree', () => {
  it('puts each item into its branch, also after a deeper one', () => {
    render(
      <ReportTree
        items={[item('A', 1, { isBranch: true }), item('A1', 2, { isBranch: true }), item('A1a', 3), item('A2', 2), item('B', 1, { isBranch: true }), item('B1', 2)]}
      />,
    );

    expect(['A', 'A1', 'A1a', 'A2', 'B', 'B1'].map(pathOf)).toEqual([[], ['A'], ['A', 'A1'], ['A'], [], ['B']]);
  });

  it('says what is not estimated', () => {
    render(
      <ReportTree
        items={[
          item('Branch', 1, { isBranch: true, missing: '1 of 2 not estimated', range: 'min 5, most likely 10, max 20' }),
          item('Leaf', 2, { effort: undefined, missing: 'not estimated' }),
        ]}
      />,
    );

    const textOf = (name: string) => screen.getByText(name).closest('div')?.textContent;
    expect(textOf('Branch')).toBe('Branch 10.0 MH1 of 2 not estimated · min 5, most likely 10, max 20');
    expect(textOf('Leaf')).toBe('Leaf not estimated');
  });

  it('shows a description as it was typed', () => {
    render(<ReportTree items={[item('Leaf', 1, { description: '- one\n<b>two</b>' })]} />);

    expect(screen.getByText(/- one/).textContent).toBe('- one\n<b>two</b>');
  });
});
