import { render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, onTestFinished } from 'vitest';
import { loadedRenderer, loadMarkdownRenderer } from './loadMarkdownRenderer';
import { MarkdownView } from './MarkdownView';

// The renderer loads lazily; loading it once up front keeps the first test inside findBy's timeout on a busy machine
beforeAll(async () => {
  await import('./MarkdownRenderer');
});

describe('MarkdownView', () => {
  it('formats headings, lists and emphasis', async () => {
    render(<MarkdownView source={'# Plan\n\n- **beds**\n- paths'} />);

    expect(await screen.findByRole('heading', { level: 3, name: 'Plan' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('beds').tagName).toBe('STRONG');
  });

  it('ranks the headings of a text below those of the page and keeps their look', async () => {
    const source = [1, 2, 3, 4, 5, 6].map((level) => `${'#'.repeat(level)} Written ${level}`).join('\n\n');
    render(<MarkdownView source={source} />);

    await screen.findByRole('heading', { name: 'Written 1' });
    for (const level of [1, 2, 3, 4, 5, 6]) {
      expect(screen.getByRole('heading', { level: level + 2, name: `Written ${level}` })).toHaveAttribute('data-look', String(level));
    }
  });

  it('starts at another level when the page needs it', async () => {
    render(<MarkdownView source={'# First\n\n### Third'} headingLevel={5} />);

    expect(await screen.findByRole('heading', { level: 5, name: 'First' })).toHaveAttribute('data-look', '1');
    expect(screen.getByRole('heading', { level: 7, name: 'Third' })).toHaveAttribute('data-look', '3');
  });

  it('shows the text at once when its renderer was loaded before', async () => {
    await loadMarkdownRenderer();
    onTestFinished(() => {
      loadedRenderer.current = undefined;
    });

    render(<MarkdownView source="Ready to print" />);

    expect(screen.getByText('Ready to print')).toBeInTheDocument();
    expect(screen.queryByText('Loading preview')).not.toBeInTheDocument();
  });

  it('renders a GFM table inside a scrollable region', async () => {
    render(<MarkdownView source={'| Bed | Plant |\n| --- | --- |\n| A | Kale |'} />);

    const table = await screen.findByRole('table');
    expect(screen.getByRole('columnheader', { name: 'Plant' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Kale' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Table' })).toContainElement(table);
  });

  it('shows task list boxes as read-only and named', async () => {
    render(<MarkdownView source={'- [x] Measure the plot\n- [ ] Order gravel'} />);

    expect(await screen.findByRole('checkbox', { name: 'Done' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Not done' })).toBeDisabled();
  });

  it.each(['', '   \n\n  '])('says there is nothing to preview for %j', (source) => {
    render(<MarkdownView source={source} />);

    expect(screen.getByText('Nothing to preview')).toBeInTheDocument();
  });

  it('drops raw HTML and never runs a script', async () => {
    const { container } = render(
      <MarkdownView source={'Before\n\n<script>window.hacked = true</script>\n\n<b onclick="x()">bold</b> after'} />,
    );

    expect(await screen.findByText('Before')).toBeInTheDocument();
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('b')).toBeNull();
    expect(container.querySelector('[onclick]')).toBeNull();
    expect(container).not.toHaveTextContent('<script>');
    expect((window as { hacked?: boolean }).hacked).toBeUndefined();
  });

  it('opens links in a new tab without giving the new page access to this one', async () => {
    render(<MarkdownView source="[Docs](https://example.com/docs)" />);

    const link = await screen.findByRole('link', { name: /Docs/ });
    expect(link).toHaveAttribute('href', 'https://example.com/docs');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('removes a javascript: address and keeps the text', async () => {
    const { container } = render(<MarkdownView source="[Click me](javascript:alert(1))" />);

    expect(await screen.findByText('Click me')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(container.innerHTML).not.toContain('javascript:');
  });

  it('shows an image as a link with its alt text and loads nothing', async () => {
    const { container } = render(<MarkdownView source="![Garden plan](https://example.com/plan.png)" />);

    const link = await screen.findByRole('link', { name: /Image: Garden plan/ });
    expect(link).toHaveAttribute('href', 'https://example.com/plan.png');
    expect(container.querySelector('img')).toBeNull();
  });
});
