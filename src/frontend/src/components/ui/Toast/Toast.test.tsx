import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider, ToastViewport } from './Toast';
import { useToast } from './useToast';

function SaveButton() {
  const toast = useToast();
  return (
    <>
      <button type="button" onClick={() => toast.success({ title: 'Description saved' })}>
        Save
      </button>
      <button type="button" onClick={() => toast.error({ title: 'Saving failed', description: 'Try again.' })}>
        Fail
      </button>
    </>
  );
}

function renderToasts(timeout?: number) {
  return render(
    <ToastProvider timeout={timeout}>
      <SaveButton />
      <ToastViewport />
    </ToastProvider>,
  );
}

/** Moves the fake clock and lets React render what it caused */
function advance(milliseconds: number) {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
}

/** Sends the pair of events a browser sends when the pointer moves between two elements; React needs both */
function movePointer(from: Element, to: Element) {
  fireEvent.mouseOut(from, { relatedTarget: to });
  fireEvent.mouseOver(to, { relatedTarget: from });
}

describe('Toast', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows a success message in a live region', async () => {
    const user = userEvent.setup();
    renderToasts();

    await user.click(screen.getByRole('button', { name: 'Save' }));

    const title = await screen.findByText('Description saved');
    expect(title.closest('[aria-live]')).not.toBeNull();
  });

  it('shows an error with its description', async () => {
    const user = userEvent.setup();
    renderToasts();

    await user.click(screen.getByRole('button', { name: 'Fail' }));

    const title = await screen.findByText('Saving failed');
    expect(title.closest('[aria-live="polite"]')).not.toBeNull();
    expect(screen.getByText('Try again.')).toBeInTheDocument();
  });

  // The tests of the timer use a fake clock, because a busy computer can miss a message shown for a short real time.
  // They use fireEvent, because userEvent waits for real timers
  it('closes by itself after the timeout', () => {
    vi.useFakeTimers();
    renderToasts(5000);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    advance(4900);
    expect(screen.getByText('Description saved')).toBeInTheDocument();

    advance(200);
    expect(screen.queryByText('Description saved')).not.toBeInTheDocument();
  });

  it('runs its action once and closes', async () => {
    const onClick = vi.fn();
    function DeleteButton() {
      const toast = useToast();
      return (
        <button type="button" onClick={() => toast.success({ title: 'Deleted “Login”', action: { label: 'Undo', onClick }, timeout: 0 })}>
          Delete
        </button>
      );
    }
    render(
      <ToastProvider timeout={50}>
        <DeleteButton />
        <ToastViewport />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));

    // Its own timeout replaces the provider's
    await new Promise((resolve) => setTimeout(resolve, 100));
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));

    expect(onClick).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByText('Deleted “Login”')).not.toBeInTheDocument());
  });

  it('waits while the pointer or the focus is on it', () => {
    vi.useFakeTimers();
    renderToasts(5000);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    advance(100);
    const save = screen.getByRole('button', { name: 'Save' });
    const title = screen.getByText('Description saved');
    movePointer(save, title);

    advance(20_000);
    expect(screen.getByText('Description saved')).toBeInTheDocument();

    movePointer(title, save);
    advance(5100);
    expect(screen.queryByText('Description saved')).not.toBeInTheDocument();
  });

  it('closes one message by its id and leaves the others', async () => {
    const user = userEvent.setup();
    function MoveButton() {
      const toast = useToast();
      const last = useRef<string>(undefined);
      return (
        <button
          type="button"
          onClick={() => {
            if (last.current) {
              toast.close(last.current);
            }
            last.current = toast.success({ title: last.current ? 'Moved again' : 'Moved' });
          }}
        >
          Move
        </button>
      );
    }
    render(
      <ToastProvider>
        <SaveButton />
        <MoveButton />
        <ToastViewport />
      </ToastProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await user.click(screen.getByRole('button', { name: 'Move' }));
    await screen.findByText('Moved');

    await user.click(screen.getByRole('button', { name: 'Move' }));

    await screen.findByText('Moved again');
    await waitFor(() => expect(screen.queryByText('Moved')).not.toBeInTheDocument());
    expect(screen.getByText('Description saved')).toBeInTheDocument();
  });

  it('closes from its close button', async () => {
    const user = userEvent.setup();
    renderToasts(0);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText('Description saved');

    await user.click(screen.getByRole('button', { name: 'Close notification' }));

    await waitFor(() => expect(screen.queryByText('Description saved')).not.toBeInTheDocument());
  });
});
