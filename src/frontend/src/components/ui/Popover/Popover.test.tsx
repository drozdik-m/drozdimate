import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Popover } from './Popover';

function renderPopover() {
  return render(
    <>
      <Popover label="Description of Login" trigger={<button type="button">Show description</button>}>
        Two fields
      </Popover>
      <button type="button">Next</button>
    </>,
  );
}

const trigger = () => screen.getByRole('button', { name: 'Show description' });

describe('Popover', () => {
  it('opens on keyboard focus, which stays on the trigger, and describes it', async () => {
    renderPopover();

    await userEvent.tab();

    expect(await screen.findByRole('dialog', { name: 'Description of Login' })).toHaveTextContent('Two fields');
    expect(trigger()).toHaveFocus();
    expect(trigger()).toHaveAccessibleDescription('Two fields');
  });

  it('closes on Escape', async () => {
    renderPopover();
    await userEvent.tab();
    await screen.findByRole('dialog');

    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(trigger()).toHaveFocus();
  });

  it('opens on click and closes when focus goes elsewhere', async () => {
    renderPopover();
    await userEvent.click(trigger());
    await screen.findByRole('dialog');

    await userEvent.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
