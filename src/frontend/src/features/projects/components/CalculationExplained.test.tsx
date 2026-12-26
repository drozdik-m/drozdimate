import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { CalculationExplained } from './CalculationExplained';

describe('CalculationExplained', () => {
  it('is one closed line that opens with the formulas', async () => {
    render(<CalculationExplained id="calculation" />);

    const title = screen.getByRole('button', { name: 'How it is calculated' });
    expect(title).toHaveAttribute('id', 'calculation');
    expect(title).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('heading', { name: '1. One item' })).not.toBeInTheDocument();

    await userEvent.click(title);

    expect(title).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('heading', { level: 4, name: '1. One item' })).toBeInTheDocument();
  });

  it('is open for a link that leads to it', () => {
    render(<CalculationExplained defaultOpen />);

    expect(screen.getByRole('button', { name: 'How it is calculated' })).toHaveAttribute('aria-expanded', 'true');
  });
});
