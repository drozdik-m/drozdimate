import { act, render, screen, waitFor } from '@testing-library/react';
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

  // The way there with Tab needs a real browser: see the story LinksByKeyboard
  it('stays open while a link inside has focus, and returns focus on Escape', async () => {
    render(
      <Popover label="Expected effort" trigger={<button type="button">Show description</button>}>
        <p>
          The effort to plan with. <a href="#calculation">How it is calculated</a>
        </p>
      </Popover>,
    );
    await userEvent.tab();
    await screen.findByRole('dialog');

    act(() => screen.getByRole('link', { name: 'How it is calculated' }).focus());
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(trigger()).toHaveFocus();
  });

  it('keeps the line breaks of plain text', async () => {
    render(
      <Popover label="Description of Login" trigger={<button type="button">Show description</button>}>
        {'Two fields\nand a button'}
      </Popover>,
    );
    await userEvent.tab();

    expect((await screen.findByText(/Two fields/)).textContent).toBe('Two fields\nand a button');
    expect(getComputedStyle(screen.getByText(/Two fields/)).whiteSpace).toBe('pre-wrap');
  });
});
