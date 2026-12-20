import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Logo } from './Logo';
import styles from './Logo.module.scss';

describe('Logo', () => {
  it('is an image named by its title', () => {
    render(<Logo title="Drozdimate" />);
    expect(screen.getByRole('img', { name: 'Drozdimate' })).toBeInTheDocument();
  });

  it('is hidden from assistive technology without a title', () => {
    const { container } = render(<Logo />);
    // A decorative logo has no accessible handle, so it is found through the DOM
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('uses the md size by default', () => {
    render(<Logo title="Drozdimate" />);
    expect(screen.getByRole('img')).toHaveClass(styles.Root, styles.md);
  });

  it.each(['sm', 'md', 'lg'] as const)('applies the %s size class', (size) => {
    render(<Logo title="Drozdimate" size={size} />);
    expect(screen.getByRole('img')).toHaveClass(styles[size]);
  });
});
