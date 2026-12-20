import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Switch } from './Switch';

describe('Switch', () => {
  it('has role switch and a name', () => {
    render(<Switch>Dark mode</Switch>);
    expect(screen.getByRole('switch', { name: 'Dark mode' })).toBeInTheDocument();
  });

  it('toggles on a click on the track and on the label', async () => {
    const user = userEvent.setup();
    render(<Switch>Dark mode</Switch>);
    const toggle = screen.getByRole('switch', { name: 'Dark mode' });

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'true');

    await user.click(screen.getByText('Dark mode'));
    expect(toggle).toHaveAttribute('aria-checked', 'false');
  });

  it('toggles with Space', async () => {
    const user = userEvent.setup();
    render(<Switch>Dark mode</Switch>);
    const toggle = screen.getByRole('switch');

    await user.tab();
    expect(toggle).toHaveFocus();
    await user.keyboard(' ');

    expect(toggle).toBeChecked();
  });

  it('ignores input when disabled', async () => {
    const user = userEvent.setup();
    render(<Switch disabled>Dark mode</Switch>);
    const toggle = screen.getByRole('switch', { name: 'Dark mode' });

    await user.click(toggle);
    await user.click(screen.getByText('Dark mode'));

    expect(toggle).not.toBeChecked();
    expect(toggle).toHaveAttribute('aria-disabled', 'true');
  });

  it('references its description', () => {
    render(<Switch description="Follows your system setting until you change it">Dark mode</Switch>);
    expect(screen.getByRole('switch', { name: 'Dark mode' })).toHaveAccessibleDescription(
      expect.stringContaining('Follows your system setting'),
    );
  });
});
