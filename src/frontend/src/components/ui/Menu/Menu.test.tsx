import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Menu, MenuItem } from './Menu';

function renderMenu() {
  const actions = { duplicate: vi.fn(), add: vi.fn(), remove: vi.fn() };
  render(
    <Menu trigger={<button type="button">More actions</button>}>
      <MenuItem onSelect={actions.duplicate}>Duplicate</MenuItem>
      <MenuItem onSelect={actions.add} disabled note="The deepest level">
        Add child
      </MenuItem>
      <MenuItem onSelect={actions.remove} danger>
        Delete
      </MenuItem>
    </Menu>,
  );
  return actions;
}

const trigger = () => screen.getByRole('button', { name: 'More actions' });

describe('Menu', () => {
  it('runs an action by keyboard and gives focus back', async () => {
    const actions = renderMenu();
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Duplicate' })).toHaveFocus());

    await userEvent.keyboard('{End}{Enter}');

    expect(actions.remove).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    await waitFor(() => expect(trigger()).toHaveFocus());
  });

  it('says why an action is unavailable and does not run it', async () => {
    const actions = renderMenu();
    await userEvent.click(trigger());

    const item = await screen.findByRole('menuitem', { name: /Add child/ });
    expect(item).toHaveTextContent('The deepest level');
    expect(item).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(item);

    expect(actions.add).not.toHaveBeenCalled();
  });

  it('leaves focus to an action that moves it, and returns it when nothing was chosen', async () => {
    render(
      <>
        <Menu actionsMoveFocus trigger={<button type="button">More actions</button>}>
          <MenuItem onSelect={() => screen.getByRole('textbox').focus()}>Add child</MenuItem>
        </Menu>
        <input aria-label="Name" />
      </>,
    );
    await userEvent.click(trigger());
    await userEvent.click(await screen.findByRole('menuitem'));
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(screen.getByRole('textbox')).toHaveFocus();

    await userEvent.click(trigger());
    await screen.findByRole('menu');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(trigger()).toHaveFocus());
  });

  it('closes on Escape', async () => {
    renderMenu();
    await userEvent.click(trigger());
    await screen.findByRole('menu');

    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
  });
});
