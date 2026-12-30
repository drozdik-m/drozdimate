import { render, screen } from '@testing-library/react';
import { Layers } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { SummarySection } from './SummarySection';

describe('SummarySection', () => {
  it('has a heading of level 3, its content, note and links', () => {
    render(
      <SummarySection title="Estimation" note={<button type="button">About it</button>} links={<a href="/work-items">Work items</a>}>
        <p>Numbers</p>
      </SummarySection>,
    );

    expect(screen.getByRole('heading', { level: 3, name: 'Estimation' })).toBeInTheDocument();
    expect(screen.getByText('Numbers')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'About it' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Work items' })).toBeInTheDocument();
  });

  it('can be a part inside another one', () => {
    render(
      <SummarySection title="Costliest on average" level={4}>
        Risks
      </SummarySection>,
    );

    expect(screen.getByRole('heading', { level: 4, name: 'Costliest on average' })).toBeInTheDocument();
  });

  it('hides its icon from screen readers', () => {
    const { container } = render(
      <SummarySection title="Estimation" icon={Layers}>
        Numbers
      </SummarySection>,
    );

    expect(container.querySelector('svg')?.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.getByRole('heading')).toHaveAccessibleName('Estimation');
  });

  it('lets a link focus its heading only when it has an address', () => {
    const { rerender } = render(<SummarySection title="Estimation">Numbers</SummarySection>);
    expect(screen.getByRole('heading')).not.toHaveAttribute('tabindex');

    rerender(
      <SummarySection title="Estimation" id="estimation">
        Numbers
      </SummarySection>,
    );
    document.getElementById('estimation')?.focus();
    expect(screen.getByRole('heading')).toHaveFocus();
  });
});
