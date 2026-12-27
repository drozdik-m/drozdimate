import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BoundaryGroupHeading } from './BoundaryGroupHeading';

describe('BoundaryGroupHeading', () => {
  it.each([
    [0, 'No constraints yet'],
    [1, '1 constraint'],
    [12, '12 constraints'],
  ])('says how many boundaries it holds: %i', (count, text) => {
    render(<BoundaryGroupHeading type="constraint" count={count} collapsed={false} onToggle={vi.fn()} onAdd={vi.fn()} />);
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('explains the group, also while it is collapsed', async () => {
    const onToggle = vi.fn();
    const onAdd = vi.fn();
    render(<BoundaryGroupHeading type="exclusion" count={2} collapsed onToggle={onToggle} onAdd={onAdd} />);

    expect(screen.getByText('What we will not do.')).toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'Exclusions' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    await userEvent.click(screen.getByRole('button', { name: 'Add exclusion' }));

    expect(onToggle).toHaveBeenCalledOnce();
    expect(onAdd).toHaveBeenCalledOnce();
  });
});
