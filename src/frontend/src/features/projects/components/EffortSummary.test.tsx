import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EffortSummary, type EffortSummaryProps } from './EffortSummary';

const backend: EffortSummaryProps = {
  kind: 'area',
  name: 'Backend',
  leafCount: 22,
  missingCount: 2,
  expected: 490,
  range: { low: 405.6, high: 574.4 },
};

describe('EffortSummary', () => {
  it('shows the expected effort, the range and the missing estimates of an area', () => {
    render(<EffortSummary {...backend} />);

    expect(screen.getByText(/490\.0 MH/)).toHaveTextContent('490.0 MH expected');
    expect(screen.getByText('406 to 574 MH')).toBeInTheDocument();
    expect(screen.getByText('2 of 22 not estimated')).toBeInTheDocument();
  });

  it('names the confidence of the project', () => {
    render(<EffortSummary {...backend} kind="project" name="the project" confidence={80} />);

    expect(screen.getByText('406 to 574 MH at 80 %')).toBeInTheDocument();
  });

  it('names the variant in the total of the project, and for screen readers in that of an area', () => {
    const { rerender } = render(<EffortSummary {...backend} kind="project" variantName="Basic portal" />);
    expect(screen.getByText(/490\.0 MH/)).toHaveTextContent('490.0 MH expected in Basic portal');

    rerender(<EffortSummary {...backend} variantName="Basic portal" />);
    expect(screen.getByText(/490\.0 MH/)).toHaveTextContent('490.0 MH expected in Basic portal');
    expect(screen.getByText('Basic portal').closest('[class*="SrOnly"]')).toHaveTextContent(/^expected in Basic portal$/);
  });

  it('says nothing about missing estimates when there are none', () => {
    render(<EffortSummary {...backend} missingCount={0} />);

    expect(screen.queryByText(/not estimated/)).not.toBeInTheDocument();
  });

  it('says that nothing is estimated instead of showing 0', () => {
    const { container } = render(<EffortSummary {...backend} missingCount={22} expected={0} range={{ low: 0, high: 0 }} />);

    expect(container).toHaveTextContent(/^Nothing estimated$/);
  });

  it('shows both ends of a range without a width', () => {
    render(<EffortSummary {...backend} missingCount={0} expected={12} range={{ low: 12, high: 12 }} />);

    expect(screen.getByText('12 to 12 MH')).toBeInTheDocument();
  });

  it('has an (i) only with a note', () => {
    const { rerender } = render(<EffortSummary {...backend} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();

    rerender(<EffortSummary {...backend} note="What it means" />);
    expect(screen.getByRole('button', { name: 'About the total of Backend' })).toBeInTheDocument();
  });
});
