import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { sources } from '../estimation/sources';
import { SourceList } from './SourceList';

const hrefs = () => screen.getAllByRole('link').map((link) => link.getAttribute('href'));

describe('SourceList', () => {
  it('leads to the own copy first, and to the original beside it', () => {
    render(<SourceList sources={[{ source: sources.S1 }]} />);

    expect(hrefs()).toEqual([sources.S1.copy.address, sources.S1.address]);
    expect(screen.getByRole('link', { name: `Original of ${sources.S1.title} (opens in a new tab)` })).toHaveAttribute('target', '_blank');
  });

  it('opens the copy at the printed page, which is a later one in the file', () => {
    render(<SourceList sources={[{ source: sources.S2, page: 158 }]} />);

    expect(hrefs()).toEqual([`${sources.S2.copy.address}#page=170`, sources.S2.address]);
    expect(screen.getByRole('listitem')).toHaveTextContent('(page 158)');
  });

  it.each([sources.S4, sources.S5])('leads only to the original of a document that must not be copied', (source) => {
    render(<SourceList sources={[{ source }]} />);

    expect(hrefs()).toEqual([source.address]);
    expect(screen.queryByText('Original')).not.toBeInTheDocument();
  });
});
