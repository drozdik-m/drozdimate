import { render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it } from 'vitest';
import { ProjectDocumentRow } from './ProjectDocumentRow';

// The renderer loads lazily; loading it once up front keeps the tests inside findBy's timeout on a busy machine
beforeAll(async () => {
  await import('@/components/ui/MarkdownView/MarkdownRenderer');
});

const complete = {
  name: 'Requirements v2',
  shortDescription: 'Agreed with **customer care**.',
  outdated: false,
  lastChange: { at: new Date(2026, 11, 27, 14, 5).toISOString(), by: 'Jana Example' },
  href: '/projects/p1/documents/d1',
};

describe('ProjectDocumentRow', () => {
  it('opens the document with its name and shows the formatted short description and the last change', async () => {
    render(<ProjectDocumentRow {...complete} />);

    expect(screen.getByRole('link', { name: 'Requirements v2' })).toHaveAttribute('href', '/projects/p1/documents/d1');
    expect((await screen.findByText('customer care')).tagName).toBe('STRONG');
    expect(screen.getByText(/^Last changed/)).toHaveTextContent('Last changed 27 Dec 2026, 14:05 by Jana Example');
    expect(screen.queryByText('Outdated')).not.toBeInTheDocument();
  });

  it('leaves out an empty short description', () => {
    render(<ProjectDocumentRow {...complete} name="Glossary" shortDescription="" />);

    expect(screen.getByRole('link', { name: 'Glossary' })).toBeInTheDocument();
    expect(screen.queryByText('Nothing to preview')).not.toBeInTheDocument();
  });

  it('says that the document is outdated', () => {
    render(<ProjectDocumentRow {...complete} outdated />);

    expect(screen.getByText('Outdated')).toBeInTheDocument();
  });
});
