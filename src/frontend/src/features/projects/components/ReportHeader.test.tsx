import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { plainSpaces } from '@/test/plainSpaces';
import { exportBlock } from '../export/exportSamples';
import { ReportFigures } from './ReportFigures';
import { ReportHeader } from './ReportHeader';

const header = { projectName: 'Test project', exportedAt: '2026-12-30T12:00:00+00:00', unit: 'mh', note: '' } as const;

describe('ReportHeader', () => {
  it('names the project, the day, the member and the unit', () => {
    const { container } = render(<ReportHeader {...header} unit="md" memberName="Jana Nováková" />);

    expect(screen.getByRole('heading', { level: 2, name: 'Test project' })).toBeInTheDocument();
    expect(plainSpaces(container.textContent)).toContain('Exported on 30 Dec 2026 by Jana Nováková · Effort in MD, 1 MD is 8 MH');
  });

  it('names the variant below the project', () => {
    const { container } = render(<ReportHeader {...header} variantName="Basic portal" />);

    expect(plainSpaces(container.textContent)).toBe('Test projectVariant: Basic portalExported on 30 Dec 2026 · Effort in MH');
  });

  it('leaves out a member without a name', () => {
    const { container } = render(<ReportHeader {...header} />);

    expect(plainSpaces(container.textContent)).toBe('Test projectExported on 30 Dec 2026 · Effort in MH');
  });

  it('shows a note as it was typed, and nothing without one', () => {
    const { container, rerender } = render(<ReportHeader {...header} note={'First <b>line</b>\n# second'} />);
    expect(container.querySelector('header > p:last-child')?.textContent).toBe('First <b>line</b>\n# second');

    rerender(<ReportHeader {...header} />);
    expect(container.querySelectorAll('header > p')).toHaveLength(1);
  });
});

describe('ReportFigures', () => {
  it('shows each number with its unit and range', () => {
    const { container } = render(<ReportFigures {...exportBlock('figures', 'final-numbers')} />);

    expect(screen.getAllByRole('term').map(({ textContent }) => plainSpaces(textContent))).toEqual(['Without warranty', 'With warranty of 20 %']);
    expect(plainSpaces(container.textContent)).toContain('2,529.0 MH2,179 to 2,879 MH at 80 %');
    expect(plainSpaces(container.textContent)).toContain('3,034.9 MH2,614 to 3,455 MH at 80 %');
  });

  it('shows a single number', () => {
    render(<ReportFigures {...exportBlock('figures', 'final-numbers', { parts: ['final-numbers'] })} />);

    expect(screen.getAllByRole('term').map(({ textContent }) => textContent)).toEqual(['Expected effort']);
  });
});
