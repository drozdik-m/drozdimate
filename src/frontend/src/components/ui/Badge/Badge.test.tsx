import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Badge } from './Badge';

describe('Badge', () => {
  it('shows its text', () => {
    render(<Badge>Outdated</Badge>);

    expect(screen.getByText('Outdated')).toBeInTheDocument();
  });

  it('is a part of the heading it stands in', () => {
    render(
      <h2>
        Requirements v1 <Badge tone="muted">Outdated</Badge>
      </h2>,
    );

    expect(screen.getByRole('heading', { name: 'Requirements v1 Outdated' })).toBeInTheDocument();
  });
});
