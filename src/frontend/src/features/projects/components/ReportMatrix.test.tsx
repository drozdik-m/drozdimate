import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { exportBlock } from '../export/exportSamples';
import { ReportMatrix } from './ReportMatrix';

const block = exportBlock('matrix', 'risk-overview');

describe('ReportMatrix', () => {
  it.each([
    [1, 1],
    [5, 5],
    [6, 0],
    [500, 0],
  ])('shows %i risks in a cell with %i dots', (count, dots) => {
    render(<ReportMatrix {...block} countOf={(likelihood, impact) => (likelihood === 'likely' && impact === 'severe' ? count : 0)} />);

    const cell = screen.getByRole('cell', { name: `${count} ${count === 1 ? 'risk' : 'risks'}, High` });
    const [risks] = cell.querySelectorAll('[aria-hidden]');
    expect(risks.children).toHaveLength(dots);
    expect(risks).toHaveTextContent(dots === 0 ? String(count) : '');
  });

  it('has the level as a word in every cell and nothing to press', () => {
    render(<ReportMatrix {...block} />);

    expect(screen.getAllByRole('cell', { name: /(Low|Medium|High)$/ })).toHaveLength(16);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
