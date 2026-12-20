import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ErrorPageLayout } from './ErrorPageLayout';

describe('ErrorPageLayout', () => {
  it('is a main landmark named by its level-one heading', () => {
    render(
      <ErrorPageLayout status="Error 404" heading="Page not found">
        <p>The address does not match any page.</p>
      </ErrorPageLayout>,
    );

    expect(screen.getByRole('main', { name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByText('Error 404')).toBeInTheDocument();
    expect(screen.getByText('The address does not match any page.')).toBeInTheDocument();
  });

  it('shows the reference code only when there is one', () => {
    const { rerender } = render(
      <ErrorPageLayout status="Error 500" heading="Something went wrong" referenceCode="abc123">
        <p>Text</p>
      </ErrorPageLayout>,
    );
    expect(screen.getByText('abc123')).toBeInTheDocument();
    expect(screen.getByText(/Reference:/)).toBeInTheDocument();

    rerender(
      <ErrorPageLayout status="Error 500" heading="Something went wrong">
        <p>Text</p>
      </ErrorPageLayout>,
    );
    expect(screen.queryByText(/Reference:/)).not.toBeInTheDocument();
  });

  it('renders the actions', () => {
    render(
      <ErrorPageLayout status="Error 503" heading="Service unavailable" actions={<button type="button">Try again</button>}>
        <p>Text</p>
      </ErrorPageLayout>,
    );

    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('is a region instead of a main landmark inside another layout', () => {
    render(
      <ErrorPageLayout status="Error 403" heading="No permission" landmark={false}>
        <p>Text</p>
      </ErrorPageLayout>,
    );

    expect(screen.queryByRole('main')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'No permission' })).toBeInTheDocument();
  });
});
