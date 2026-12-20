import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Button } from '@/components/ui/Button';
import { Card } from './Card';

describe('Card', () => {
  it('exposes exactly one link, named by the title, when interactive', () => {
    render(
      <Card.Root interactive>
        <Card.Title>
          <Card.Link href="/projects/42">Garden redesign</Card.Link>
        </Card.Title>
        <Card.Body>
          <p>Twelve open tasks</p>
        </Card.Body>
      </Card.Root>,
    );
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAccessibleName('Garden redesign');
  });

  it('is one Tab stop', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Card.Root interactive>
          <Card.Title>
            <Card.Link href="/projects/42">Garden redesign</Card.Link>
          </Card.Title>
          <Card.Body>
            <p>Twelve open tasks</p>
          </Card.Body>
        </Card.Root>
        <button type="button">After</button>
      </>,
    );

    await user.tab();
    expect(screen.getByRole('link', { name: 'Garden redesign' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });

  it('puts a secondary action after the link in the Tab order', async () => {
    const user = userEvent.setup();
    render(
      <Card.Root interactive>
        <Card.Title>
          <Card.Link href="/projects/42">Garden redesign</Card.Link>
        </Card.Title>
        <Card.Footer>
          <Button variant="secondary" size="sm">
            Archive
          </Button>
        </Card.Footer>
      </Card.Root>,
    );

    await user.tab();
    expect(screen.getByRole('link', { name: 'Garden redesign' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Archive' })).toHaveFocus();
  });

  it('renders the title as h3 by default and h2 or h4 by level', () => {
    render(
      <>
        <Card.Title>Three</Card.Title>
        <Card.Title level={2}>Two</Card.Title>
        <Card.Title level={4}>Four</Card.Title>
      </>,
    );
    expect(screen.getByRole('heading', { name: 'Three', level: 3 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Two', level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Four', level: 4 })).toBeInTheDocument();
  });

  it('exposes no link when static', () => {
    render(
      <Card.Root>
        <Card.Title>Storage</Card.Title>
        <Card.Body>
          <p>3.2 GB of 10 GB used</p>
        </Card.Body>
      </Card.Root>,
    );
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('renders another element through render', () => {
    render(
      <Card.Root render={<article />}>
        <Card.Title>Storage</Card.Title>
      </Card.Root>,
    );
    expect(screen.getByRole('article')).toBeInTheDocument();
  });
});
