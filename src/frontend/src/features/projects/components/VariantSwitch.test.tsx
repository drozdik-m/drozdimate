import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { choicesOf, demoVariants } from './variantDemoData';
import { VariantSwitch } from './VariantSwitch';

describe('VariantSwitch', () => {
  it('offers the variants in their order and then all work', async () => {
    const onChoose = vi.fn();
    render(<VariantSwitch choices={{ state: 'loaded', ...choicesOf(demoVariants), chosenId: 'basic', moduleNames: [] }} onChoose={onChoose} />);

    await userEvent.click(screen.getByRole('combobox', { name: 'Variant' }));
    expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual(['Basic portal', 'Standard portal', 'Full portal', 'All work']);

    await userEvent.click(screen.getByRole('option', { name: 'Full portal' }));
    expect(onChoose).toHaveBeenCalledExactlyOnceWith('full');
  });

  it('explains what is chosen', async () => {
    render(<VariantSwitch choices={{ state: 'loaded', ...choicesOf(demoVariants), chosenId: null, moduleNames: [] }} onChoose={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: 'About the chosen variant' }));

    expect(await screen.findByRole('dialog')).toHaveTextContent(
      'Contains every module, also those that exclude each other. All numbers on this page are of this choice.',
    );
  });

  it.each([
    [[], 'Contains all work without a module.'],
    [['Meter photos'], 'Contains Meter photos and all work without a module.'],
    [['Sign-in', 'Meter photos'], 'Contains Sign-in, Meter photos and all work without a module.'],
  ])('names the modules %j of a variant', async (moduleNames, text) => {
    render(<VariantSwitch choices={{ state: 'loaded', ...choicesOf(demoVariants), chosenId: 'basic', moduleNames }} onChoose={vi.fn()} effect="An effect." />);

    await userEvent.click(screen.getByRole('button', { name: 'About the chosen variant' }));

    expect(await screen.findByRole('dialog')).toHaveTextContent(`${text} An effect.`);
  });

  it('offers another try when the variants are missing', async () => {
    const onRetry = vi.fn();
    render(<VariantSwitch choices={{ state: 'failed', onRetry, retrying: false }} onChoose={vi.fn()} />);

    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
