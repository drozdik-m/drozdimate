import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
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

describe('Toast', () => {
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

  it('closes by itself after the timeout', async () => {
    const user = userEvent.setup();
    renderToasts(50);

    await user.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText('Description saved');

    await waitFor(() => expect(screen.queryByText('Description saved')).not.toBeInTheDocument());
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
