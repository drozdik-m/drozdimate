import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button } from '@/components/ui/Button';
import { EmptyState } from './EmptyState';

describe('EmptyState', () => {
  it('shows a heading, text and the action', () => {
    render(
      <EmptyState title="No projects yet" action={<Button>New project</Button>}>
        <p>Create a project to start planning.</p>
      </EmptyState>,
    );

    expect(screen.getByRole('heading', { level: 2, name: 'No projects yet' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'No projects yet' })).toBeInTheDocument();
    expect(screen.getByText('Create a project to start planning.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New project' })).toBeInTheDocument();
  });

  it('works without text or action, at another heading level', () => {
    render(<EmptyState title="Nothing here" level={3} />);

    expect(screen.getByRole('heading', { level: 3, name: 'Nothing here' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
