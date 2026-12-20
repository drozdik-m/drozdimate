import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Trash2, X } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import styles from './Button.module.scss';
import { IconButton } from './IconButton';

describe('IconButton', () => {
  it('is named by its label', () => {
    render(<IconButton label="Close" icon={<X />} />);
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  });

  it('hides the icon from assistive technology', () => {
    render(<IconButton label="Close" icon={<X data-testid="icon" />} />);
    // The icon has no accessible handle, so it is found by test id
    expect(screen.getByTestId('icon').closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('is a square secondary button by default', () => {
    render(<IconButton label="Close" icon={<X />} />);
    expect(screen.getByRole('button')).toHaveClass(styles.Button, styles.secondary, styles.square, styles.md);
  });

  it('requires a label', () => {
    // @ts-expect-error label is required
    render(<IconButton icon={<X />} />);
    expect(screen.getByRole('button')).toBeInTheDocument();
  });

  it('renders only its own icon when danger', () => {
    render(<IconButton label="Delete" variant="danger" icon={<Trash2 />} />);
    const button = screen.getByRole('button', { name: 'Delete' });
    expect(button).toHaveClass(styles.danger);
    expect(button.querySelectorAll('svg')).toHaveLength(1);
    expect(button.querySelector('svg.lucide-circle-alert')).toBeNull();
  });

  it('keeps its name while loading, announces busy and ignores clicks', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<IconButton label="Delete" icon={<Trash2 />} loading onClick={onClick} />);
    const button = screen.getByRole('button', { name: 'Delete' });

    await user.click(button);

    expect(onClick).not.toHaveBeenCalled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button.querySelector('svg.lucide-trash-2')).toBeNull();
  });
});
