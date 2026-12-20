import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LoadingState } from './LoadingState';

describe('LoadingState', () => {
  it('is a status that says "Loading" without a label', () => {
    render(<LoadingState />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading');
  });

  it('shows its label', () => {
    render(<LoadingState label="Loading the user count…" />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading the user count…');
  });
});
