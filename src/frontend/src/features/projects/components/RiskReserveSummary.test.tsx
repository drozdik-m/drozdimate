import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { RiskReserve } from '../risks/riskEffort';
import { RiskReserveSummary } from './RiskReserveSummary';

const renderReserve = (reserve: RiskReserve) => render(<RiskReserveSummary reserve={{ state: 'loaded', ...reserve }} note="The note" />);

describe('RiskReserveSummary', () => {
  it('shows the reserve alone when every risk counts', () => {
    const { container } = renderReserve({ effort: 404.64, riskCount: 11, notRatedCount: 0, withoutImpactCount: 0 });

    expect(container).toHaveTextContent(/^404\.6 MH risk reserve$/);
  });

  it('adds the percentage and uses another unit only where the page asks for them', () => {
    const reserve = { state: 'loaded', effort: 404.64, riskCount: 11, notRatedCount: 0, withoutImpactCount: 0 } as const;
    const { container, rerender } = render(<RiskReserveSummary reserve={reserve} note="" share={15.9998} />);
    expect(container).toHaveTextContent(/^404\.6 MH risk reserve, 16\.0 % of the estimate$/);

    rerender(<RiskReserveSummary reserve={reserve} note="" share={15.9998} unit="md" />);
    expect(container).toHaveTextContent(/^50\.6 MD risk reserve, 16\.0 % of the estimate$/);
  });

  it('says how many risks do not count, and why', () => {
    renderReserve({ effort: 48, riskCount: 11, notRatedCount: 2, withoutImpactCount: 3 });

    expect(screen.getByText('2 of 11 not rated')).toBeInTheDocument();
    expect(screen.getByText('3 without an impact in MH, because nothing is estimated')).toBeInTheDocument();
  });

  it('shows a reserve of 0 when risks count', () => {
    renderReserve({ effort: 0, riskCount: 1, notRatedCount: 0, withoutImpactCount: 0 });

    expect(screen.getByText('0.0 MH risk reserve')).toBeInTheDocument();
  });

  it.each([
    [{ notRatedCount: 3, withoutImpactCount: 0 }, 'No risk reserve yet. Rate a risk to see it.'],
    [{ notRatedCount: 1, withoutImpactCount: 2 }, 'No risk reserve yet. Estimate some work items, or enter an impact in MH.'],
  ])('says what to do when no risk counts: %j', (counts, text) => {
    renderReserve({ effort: null, riskCount: 3, ...counts });

    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('explains itself behind the (i) icon', async () => {
    renderReserve({ effort: 48, riskCount: 1, notRatedCount: 0, withoutImpactCount: 0 });
    await userEvent.click(screen.getByRole('button', { name: 'About the risk reserve' }));

    expect(await screen.findByRole('dialog', { name: 'About the risk reserve' })).toHaveTextContent('The note');
  });

  it('waits for the work items, and offers to load them again', async () => {
    const onRetry = vi.fn();
    const { rerender } = render(<RiskReserveSummary reserve={{ state: 'loading' }} note="" />);
    expect(screen.getByText('Calculating the risk reserve…')).toBeInTheDocument();

    rerender(<RiskReserveSummary reserve={{ state: 'failed', onRetry, retrying: false }} note="" />);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
