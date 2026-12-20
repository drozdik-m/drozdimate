import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { reloadPage } from '@/lib/reloadPage';
import { InlineError } from './InlineError';

vi.mock('@/lib/reloadPage', () => ({ reloadPage: vi.fn() }));

describe('InlineError', () => {
  it('announces the default message', () => {
    render(<InlineError onRetry={() => {}} />);

    expect(screen.getByRole('alert')).toHaveTextContent('This part of the page could not be loaded.');
  });

  it('shows a custom message', () => {
    render(<InlineError message="The user count could not be loaded." onRetry={() => {}} />);

    expect(screen.getByRole('alert')).toHaveTextContent('The user count could not be loaded.');
  });

  it('calls onRetry from "Try again"', async () => {
    const onRetry = vi.fn();
    render(<InlineError onRetry={onRetry} />);

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('marks the button busy while retrying', () => {
    render(<InlineError onRetry={() => {}} retrying />);

    expect(screen.getByRole('button', { name: 'Try again' })).toHaveAttribute('aria-busy', 'true');
  });

  it('has no buttons without onRetry and reload', () => {
    render(<InlineError />);

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('reloads the page from "Reload page"', async () => {
    render(<InlineError reload />);

    await userEvent.click(screen.getByRole('button', { name: 'Reload page' }));

    expect(reloadPage).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });
});
