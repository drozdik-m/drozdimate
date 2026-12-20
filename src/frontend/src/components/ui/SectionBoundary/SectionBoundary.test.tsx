import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SectionBoundary } from './SectionBoundary';

describe('SectionBoundary', () => {
  let shouldThrow = true;

  function Flaky() {
    if (shouldThrow) {
      throw new Error('Render failed');
    }

    return <p>Loaded</p>;
  }

  beforeEach(() => {
    shouldThrow = true;
    // React reports caught render errors to the console; keep the test output readable
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => vi.restoreAllMocks());

  it('contains a throwing child and keeps its sibling visible', () => {
    render(
      <>
        <p>Sibling</p>
        <SectionBoundary message="The section failed.">
          <Flaky />
        </SectionBoundary>
      </>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('The section failed.');
    expect(screen.getByText('Sibling')).toBeVisible();
  });

  it('renders the child again on "Try again" and calls onRetry', async () => {
    const onRetry = vi.fn();
    render(
      <SectionBoundary onRetry={onRetry}>
        <Flaky />
      </SectionBoundary>,
    );

    shouldThrow = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(onRetry).toHaveBeenCalledOnce();
    expect(await screen.findByText('Loaded')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('renders children that do not throw unchanged', () => {
    shouldThrow = false;
    render(
      <SectionBoundary>
        <Flaky />
      </SectionBoundary>,
    );

    expect(screen.getByText('Loaded')).toBeInTheDocument();
  });
});
