import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AreaShareTotal } from './AreaShareTotal';

describe('AreaShareTotal', () => {
  it.each([
    [100, true, 'Shares total 100 %'],
    [90, false, 'Shares total 90 %, 10 % missing'],
    [0, false, 'Shares total 0 %, 100 % missing'],
    [110, false, 'Shares total 110 %, 10 % over'],
  ])('reads %d %% as the FR-014 text', (shareTotal, sharesComplete, text) => {
    render(<AreaShareTotal shareTotal={shareTotal} sharesComplete={sharesComplete} />);

    expect(screen.getByRole('status')).toHaveTextContent(text);
  });

  it('shows the total with unsaved changes when given', () => {
    render(<AreaShareTotal shareTotal={90} sharesComplete={false} previewTotal={100} />);

    expect(screen.getByRole('status')).toHaveTextContent('Shares total 90 %, 10 % missingWith unsaved changes: 100 %');
  });

  it('shows no unsaved total without one', () => {
    render(<AreaShareTotal shareTotal={90} sharesComplete={false} />);

    expect(screen.queryByText(/With unsaved changes/)).not.toBeInTheDocument();
  });
});
