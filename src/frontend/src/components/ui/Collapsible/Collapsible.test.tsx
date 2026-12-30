import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Collapsible } from './Collapsible';

const title = () => screen.getByRole('button', { name: 'How it is calculated' });

describe('Collapsible', () => {
  it('is a heading with a button, closed at first', () => {
    render(
      <Collapsible title="How it is calculated" headingLevel={4}>
        Details
      </Collapsible>,
    );

    expect(screen.getByRole('heading', { level: 4, name: 'How it is calculated' })).toContainElement(title());
    expect(title()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('Details')).not.toBeVisible();
  });

  it('opens and closes with the keyboard', async () => {
    const user = userEvent.setup();
    render(
      <Collapsible title="How it is calculated" headingLevel={3}>
        Details
      </Collapsible>,
    );
    await user.tab();
    expect(title()).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(title()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Details')).toBeVisible();

    await user.keyboard(' ');
    expect(title()).toHaveAttribute('aria-expanded', 'false');
  });

  it('says how many entries it holds', () => {
    render(
      <Collapsible title="Exclusions" count={1200} headingLevel={3}>
        Details
      </Collapsible>,
    );

    expect(screen.getByRole('button', { name: 'Exclusions 1,200' })).toBeInTheDocument();
  });

  it('can start open, with an address on its title', () => {
    render(
      <Collapsible title="How it is calculated" headingLevel={3} defaultOpen id="calculation">
        Details
      </Collapsible>,
    );

    expect(screen.getByText('Details')).toBeVisible();
    expect(title()).toHaveAttribute('id', 'calculation');
  });
});
