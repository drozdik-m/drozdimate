import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { plainSpaces } from '@/test/plainSpaces';
import { exportBlock } from '../export/exportSamples';
import { ReportTable } from './ReportTable';

const cellsOf = (row: HTMLElement) => Array.from(row.children, ({ textContent }) => plainSpaces(textContent).trim());

describe('ReportTable', () => {
  it('is a real table with its headings in thead, which browsers repeat on each page', () => {
    render(<ReportTable {...exportBlock('table', 'if-risks-happen')} />);

    const [head, body] = within(screen.getByRole('table')).getAllByRole('rowgroup');
    expect(head.tagName).toBe('THEAD');
    expect(within(head).getAllByRole('columnheader').map(({ textContent }) => textContent)).toEqual(['Case', 'Extra', 'Without warranty', 'With warranty']);
    expect(within(body).getAllByRole('rowheader').map(({ textContent }) => textContent?.trim())).toEqual(['No risk', 'On average', 'Every risk']);
  });

  it('shows the note, the badge and the bar of a cell', () => {
    const { container } = render(<ReportTable {...exportBlock('table', 'effort-by-area')} />);

    const row = screen.getByRole('row', { name: /^Backend development/ });
    expect(cellsOf(row).slice(0, 4)).toEqual(['Backend development 2 of 22 not estimated', '490.0', 'A bit off 19.4 %', '25 %']);
    expect(row.querySelector('[style*="--mark"]')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelectorAll('[style*="--mark"]')).toHaveLength(9);
  });

  it('has nothing to press', () => {
    render(<ReportTable {...exportBlock('table', 'to-do-Worth a check')} />);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
