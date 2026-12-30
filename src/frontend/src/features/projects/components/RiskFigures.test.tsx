import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { plainSpaces } from '@/test/plainSpaces';
import { RiskFigures, type RiskFiguresProps } from './RiskFigures';

const loaded = { state: 'loaded', effort: 404.64, share: 15.9998, projectEffort: 2529, riskCount: 11, notRatedCount: 2, withoutImpactCount: 0 } as const;
const risks = { countByLevel: { high: 3, medium: 2, low: 4 }, notRatedCount: 2 };

const renderFigures = (props: Partial<RiskFiguresProps> = {}) => {
  const { container } = render(<RiskFigures unit="mh" risks={risks} reserve={loaded} note="The note" {...props} />);
  return plainSpaces(container.textContent);
};

describe('RiskFigures', () => {
  it('shows the reserve, its share of the estimate and the risks by level', () => {
    expect(renderFigures()).toBe('Risk reserve404.6 MH16.0 % of the estimate3 High2 Medium4 Low2 not rated');
  });

  it('shows man-days, and no number of risks that are not rated when there are none', () => {
    expect(renderFigures({ unit: 'md', risks: { ...risks, notRatedCount: 0 } })).toBe('Risk reserve50.6 MD16.0 % of the estimate3 High2 Medium4 Low');
  });

  it('leaves out a share that is not known, and says which risks do not count', () => {
    const text = renderFigures({ reserve: { ...loaded, share: null, withoutImpactCount: 3 } });

    expect(text).not.toContain('of the estimate');
    expect(text).toContain('3 without an impact in MH, because nothing is estimated');
  });

  it.each([
    [0, 'No risk reserve yet. Rate a risk to see it.'],
    [2, 'No risk reserve yet. Estimate some work items, or enter an impact in MH.'],
  ])('says what to do when no risk counts, with %d risks without an impact', (withoutImpactCount, text) => {
    renderFigures({ reserve: { ...loaded, effort: null, share: null, withoutImpactCount } });

    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.getByText('3 High')).toBeInTheDocument();
  });

  it('explains the reserve behind the (i) icon', async () => {
    renderFigures();
    await userEvent.click(screen.getByRole('button', { name: 'About the risk reserve' }));

    expect(await screen.findByRole('dialog', { name: 'About the risk reserve' })).toHaveTextContent('The note');
  });

  it('keeps the levels while the reserve loads or after it failed', async () => {
    expect(renderFigures({ reserve: { state: 'loading' } })).toContain('Calculating the risk reserve…');
    expect(screen.getByText('3 High')).toBeInTheDocument();

    const onRetry = vi.fn();
    expect(renderFigures({ reserve: { state: 'failed', onRetry, retrying: false } })).toContain(
      'The work items could not be loaded, so the risk reserve is not known.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
