import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Tooltip } from './Tooltip';

describe('Tooltip', () => {
  it('opens on keyboard focus, describes its trigger and closes on Escape', async () => {
    render(
      <Tooltip content="Work items can have at most 8 levels.">
        <button type="button">Add child</button>
      </Tooltip>,
    );

    await userEvent.tab();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('at most 8 levels');
    expect(screen.getByRole('button')).toHaveAccessibleDescription('Work items can have at most 8 levels.');

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument());
    expect(screen.getByRole('button')).not.toHaveAttribute('aria-describedby');
  });

  it('stays closed when there is nothing to show', async () => {
    render(
      <Tooltip content="Login" when={() => false}>
        <button type="button">Login</button>
      </Tooltip>,
    );

    await userEvent.tab();

    expect(screen.getByRole('button')).toHaveFocus();
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });
});
