import { render, screen, waitFor } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { loadMarkdownRenderer } from '@/components/ui/MarkdownView';
import type { DocumentContent } from '../export/blocks';
import { ReportDocuments } from './ReportDocuments';

beforeAll(loadMarkdownRenderer);

const documentOf = (name: string, values: Partial<DocumentContent> = {}): DocumentContent => ({
  key: name,
  name,
  shortDescription: '',
  origin: '',
  lastChangedAt: '2026-12-30T23:30:00+00:00',
  content: `# Content of ${name}`,
  ...values,
});

describe('ReportDocuments', () => {
  it('adds one document at a time and says how many are there', async () => {
    const onShown = vi.fn<(count: number) => void>();
    render(<ReportDocuments documents={['A', 'B', 'C'].map((name) => documentOf(name))} onShown={onShown} />);
    expect(screen.getAllByRole('article')).toHaveLength(1);

    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(3));
    expect(onShown.mock.calls).toEqual([[1], [2], [3]]);
  });

  it('starts the headings of a content below the name of the document', () => {
    render(<ReportDocuments documents={[documentOf('Brief', { shortDescription: 'In **short**' })]} />);

    expect(screen.getByRole('heading', { level: 4, name: 'Brief' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 5, name: 'Content of Brief' })).toBeInTheDocument();
    expect(screen.getByText('short').tagName).toBe('STRONG');
    expect(screen.queryByText('Loading preview')).not.toBeInTheDocument();
  });

  it('shows where it comes from, with links to web addresses only', () => {
    render(<ReportDocuments documents={[documentOf('Brief', { origin: 'https://example.com/a or javascript:alert(1)' })]} />);

    expect(screen.getByText('Last changed: 2026-12-30')).toBeInTheDocument();
    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['https://example.com/a']);
  });

  it('says that a document has no content', () => {
    render(<ReportDocuments documents={[documentOf('Brief', { content: '  ' })]} />);

    expect(screen.getByText('Content: none yet')).toBeInTheDocument();
  });
});
