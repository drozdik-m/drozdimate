import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { WorkItemAreaHeading } from './WorkItemAreaHeading';

describe('WorkItemAreaHeading', () => {
  it('collapses its area and adds an item to it', async () => {
    const onToggle = vi.fn();
    const onAdd = vi.fn();
    render(<WorkItemAreaHeading name="Analysis" count={12} collapsed={false} onToggle={onToggle} onAdd={onAdd} />);

    expect(screen.getByRole('heading', { level: 3, name: 'Analysis' })).toBeInTheDocument();
    expect(screen.getByText('12 items')).toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'Analysis' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    await userEvent.click(toggle);
    await userEvent.click(screen.getByRole('button', { name: 'Add work item to Analysis' }));

    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it.each([
    [0, 'No items yet'],
    [1, '1 item'],
    [1000, '1,000 items'],
  ])('counts %d as "%s"', (count, text) => {
    render(<WorkItemAreaHeading name="Analysis" count={count} collapsed onToggle={vi.fn()} onAdd={vi.fn()} />);

    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it.each([false, true])('shows its total, collapsed or not (%s)', (collapsed) => {
    render(<WorkItemAreaHeading name="Analysis" count={3} collapsed={collapsed} onToggle={vi.fn()} onAdd={vi.fn()} summary="25.0 MH" />);

    expect(screen.getByText('25.0 MH')).toBeInTheDocument();
  });
});
