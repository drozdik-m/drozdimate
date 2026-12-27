import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { ProjectDocumentView, type ProjectDocumentViewProps } from './ProjectDocumentView';

// The renderer loads lazily; loading it once up front keeps the tests inside findBy's timeout on a busy machine
beforeAll(async () => {
  await import('@/components/ui/MarkdownView/MarkdownRenderer');
});

function renderView(props: Partial<ProjectDocumentViewProps> = {}) {
  const handlers = { onEdit: vi.fn(), onDelete: vi.fn(), onMark: vi.fn() };
  render(
    <ProjectDocumentView
      name="Requirements v2"
      shortDescription="Agreed with **customer care**."
      origin="Sent as https://example.com/v2.docx."
      content={'# Scope\n\nThe portal.'}
      outdated={false}
      lastChange={{ at: '2026-12-27T13:05:00Z', by: 'Jana Example' }}
      overviewHref="/projects/p1/documents"
      {...handlers}
      {...props}
    />,
  );
  return handlers;
}

describe('ProjectDocumentView', () => {
  it('shows all texts for reading, with headings of the content below the name', async () => {
    renderView();

    expect(screen.getByRole('article', { name: 'Requirements v2' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Requirements v2' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 3, name: 'Scope' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Short description' })).toHaveTextContent('Agreed with customer care.');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('opens an address of the origin in a new tab, without access to this page', () => {
    renderView();

    const link = screen.getByRole('link', { name: /example\.com/ });
    expect(link).toHaveAttribute('href', 'https://example.com/v2.docx');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link.closest('p')).toHaveTextContent(/^Origin: Sent as https:\/\/example\.com\/v2\.docx/);
  });

  it('never turns a javascript: origin into a link', () => {
    renderView({ origin: 'javascript:alert(1)' });

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('javascript:alert(1)', { exact: false })).toBeInTheDocument();
  });

  it('leaves out what is empty and says that there is no content', () => {
    renderView({ shortDescription: '', origin: '', content: '' });

    expect(screen.queryByText(/^Origin/)).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Short description' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Content' })).toHaveTextContent('This document has no content yet.');
  });

  it('offers editing, marking and deleting', async () => {
    const user = userEvent.setup();
    const { onEdit, onMark, onDelete } = renderView();

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.click(screen.getByRole('button', { name: 'Mark as outdated' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));

    expect(onEdit).toHaveBeenCalledOnce();
    expect(onMark).toHaveBeenCalledOnce();
    expect(onDelete).toHaveBeenCalledOnce();
  });

  it('ignores another mark while one is stored', async () => {
    const user = userEvent.setup();
    const { onMark } = renderView({ marking: true });

    await user.click(screen.getByRole('button', { name: 'Mark as outdated' }));

    expect(onMark).not.toHaveBeenCalled();
  });

  it('explains what outdated means and offers the way back', () => {
    renderView({ outdated: true });

    expect(screen.getByText('Outdated')).toBeInTheDocument();
    expect(screen.getByText('This document is outdated and disregarded in contexts.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mark as current' })).toBeInTheDocument();
  });

  it('keeps the texts of a document someone deleted and offers the overview instead of actions', () => {
    renderView({ deletedElsewhere: true });

    expect(screen.getByRole('alert')).toHaveTextContent('Someone deleted this document.');
    expect(screen.getByRole('link', { name: 'Go to the documents' })).toHaveAttribute('href', '/projects/p1/documents');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Content' })).toHaveTextContent('The portal.');
  });
});
