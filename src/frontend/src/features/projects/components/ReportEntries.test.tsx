import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { plainSpaces } from '@/test/plainSpaces';
import { emptyExport, exportBlock, exportBoundary, exportDocument, exportRisk } from '../export/exportSamples';
import { ReportEntries } from './ReportEntries';

const boundary = exportBoundary('No <b>app</b>', { sourceDocumentId: 'Brief', description: 'First line\nsecond' });
const from = { ...emptyExport, boundaries: [boundary], documents: [exportDocument('Brief', { state: 'outdated' })], risks: [exportRisk('Late')] };

describe('ReportEntries', () => {
  it('is a list of titles when there is nothing else', () => {
    render(<ReportEntries {...exportBlock('entries', 'boundaries-exclusion', { from, parts: ['boundaries'] })} />);

    expect(screen.getByRole('listitem').innerHTML).toBe('No &lt;b&gt;app&lt;/b&gt;');
  });

  it('shows the description and the source with its state', () => {
    render(<ReportEntries {...exportBlock('entries', 'boundaries-exclusion', { from })} />);

    expect(screen.getByText(/First line/).textContent).toBe('First line\nsecond');
    expect(screen.getByText('Source (outdated)').nextElementSibling).toHaveTextContent('Brief');
  });

  it('shows everything about a risk, with its level as a word', () => {
    render(<ReportEntries {...exportBlock('entries', 'risk-list')} />);

    const rated = screen.getAllByRole('listitem').filter(({ textContent }) => textContent?.includes('Likelihood'))[0];
    const names = Array.from(rated.querySelectorAll('dt'), ({ textContent }) => textContent);
    expect(names.slice(0, 5)).toEqual(['Level', 'Likelihood', 'Impact', 'If it happens', 'On average']);
    expect(plainSpaces(rated.querySelector('dd')?.textContent ?? '')).toMatch(/^(High|Medium|Low)$/);
  });

  it('says that a risk is not rated and has no response', () => {
    render(<ReportEntries {...exportBlock('entries', 'risk-list', { from })} />);

    expect(screen.getByRole('listitem')).toHaveTextContent('LateLevelNot ratedResponseNo response');
  });
});
