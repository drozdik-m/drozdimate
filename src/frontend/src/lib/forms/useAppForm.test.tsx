import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { projectNameFormSchema } from '@/features/projects/schemas';
import { setServerFieldErrors } from './fieldError';
import { useAppForm } from './useAppForm';

function NameForm({ onSave, startName = '' }: { onSave: (name: string) => Promise<Record<string, string> | void>; startName?: string }) {
  const form = useAppForm({
    defaultValues: { name: startName },
    validators: { onChange: projectNameFormSchema },
    onSubmit: async ({ value, formApi }) => {
      const serverErrors = await onSave(value.name);
      if (serverErrors) {
        setServerFieldErrors(formApi, serverErrors);
      }
    },
  });

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.AppField name="name">{(field) => <field.TextField label="Name" required />}</form.AppField>
      <form.AppForm>
        <form.SubmitButton disableWhenUnchanged={startName !== ''}>Save</form.SubmitButton>
      </form.AppForm>
    </form>
  );
}

describe('useAppForm', () => {
  it('submits the trimmed-checked value', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<NameForm onSave={onSave} />);

    await user.type(screen.getByRole('textbox', { name: /Name/ }), 'Garden');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSave).toHaveBeenCalledExactlyOnceWith('Garden');
  });

  it('shows the schema message on submit and does not save', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<NameForm onSave={onSave} />);

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('A project name cannot be empty.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /Name/ })).toHaveAttribute('aria-invalid', 'true');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('does not show an error while typing the first characters', async () => {
    const user = userEvent.setup();
    render(<NameForm onSave={vi.fn()} />);

    await user.type(screen.getByRole('textbox', { name: /Name/ }), ' ');

    expect(screen.queryByText('A project name cannot be empty.')).not.toBeInTheDocument();
  });

  it('shows a server message on its field until the value changes', async () => {
    const user = userEvent.setup();
    render(<NameForm onSave={() => Promise.resolve({ name: 'The server says no.' })} />);
    const input = screen.getByRole('textbox', { name: /Name/ });
    await user.type(input, 'Garden');

    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('The server says no.')).toBeInTheDocument();

    await user.type(input, 's');
    expect(screen.queryByText('The server says no.')).not.toBeInTheDocument();
  });

  it('disables saving while the value equals the starting one', async () => {
    const user = userEvent.setup();
    render(<NameForm onSave={vi.fn()} startName="Garden" />);
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save).toBeDisabled();

    await user.type(screen.getByRole('textbox', { name: /Name/ }), 's');

    expect(save).toBeEnabled();
  });

  it('shows progress and ignores clicks while saving', async () => {
    const user = userEvent.setup();
    let finish: () => void = () => {};
    const onSave = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    render(<NameForm onSave={onSave} />);
    await user.type(screen.getByRole('textbox', { name: /Name/ }), 'Garden');

    await user.click(screen.getByRole('button', { name: 'Save' }));
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save).toHaveAttribute('aria-busy', 'true');
    await user.click(save);

    expect(onSave).toHaveBeenCalledTimes(1);
    finish();
  });
});

function ShareForm({ onSave }: { onSave: (share: number | null) => void }) {
  const form = useAppForm({
    defaultValues: { share: null as number | null },
    validators: {
      onChange: z.object({ share: z.number().nullable().refine((share) => share !== null, 'Enter a share from 0 to 100.') }),
    },
    onSubmit: ({ value }) => onSave(value.share),
  });

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.AppField name="share">{(field) => <field.NumberField label="Share" suffix="%" min={0} max={100} />}</form.AppField>
      <form.AppForm>
        <form.SubmitButton>Save</form.SubmitButton>
      </form.AppForm>
    </form>
  );
}

describe('useAppForm with a number field', () => {
  it('submits the typed number', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<ShareForm onSave={onSave} />);

    await user.type(screen.getByRole('textbox', { name: 'Share (%)' }), '15');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSave).toHaveBeenCalledExactlyOnceWith(15);
  });

  it('shows the schema message for an empty field on submit', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<ShareForm onSave={onSave} />);

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Enter a share from 0 to 100.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Share (%)' })).toHaveAttribute('aria-invalid', 'true');
    expect(onSave).not.toHaveBeenCalled();
  });
});

function ConfidenceForm({ onSave }: { onSave: (confidence: number | null) => void }) {
  const form = useAppForm({
    defaultValues: { confidence: null as number | null },
    validators: {
      onChange: z.object({ confidence: z.number().nullable().refine((confidence) => confidence !== null, 'Choose one.') }),
    },
    onSubmit: ({ value }) => onSave(value.confidence),
  });

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.AppField name="confidence">
        {(field) => (
          <field.RadioGroupField
            label="Confidence"
            options={[
              { value: 50, label: '50 %' },
              { value: 80, label: '80 %' },
            ]}
          />
        )}
      </form.AppField>
      <form.AppForm>
        <form.SubmitButton>Save</form.SubmitButton>
      </form.AppForm>
    </form>
  );
}

describe('useAppForm with a choice', () => {
  it('asks for a choice on submit, then submits the chosen value', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<ConfidenceForm onSave={onSave} />);

    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose one.')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    await user.click(screen.getByText('80 %'));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(screen.queryByText('Choose one.')).not.toBeInTheDocument();
    expect(onSave).toHaveBeenCalledExactlyOnceWith(80);
  });
});
