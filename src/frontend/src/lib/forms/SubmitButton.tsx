import { useStore } from '@tanstack/react-form';
import { Button, type ButtonProps } from '@/components/ui/Button';
import { useFormContext } from './formContext';

export interface SubmitButtonProps extends Omit<ButtonProps, 'type' | 'loading'> {
  /** Disabled while the form still holds its starting values: nothing to save (FR-024) */
  disableWhenUnchanged?: boolean;
}

/**
 * The form's submit button: busy and ignoring clicks while submitting (FR-035).
 * It stays enabled when values are invalid, so a click shows the reasons instead of doing nothing.
 */
export function SubmitButton({ disableWhenUnchanged = false, disabled, ...props }: SubmitButtonProps) {
  const form = useFormContext();
  const isSubmitting = useStore(form.store, (state) => state.isSubmitting);
  const isDefaultValue = useStore(form.store, (state) => state.isDefaultValue);

  return (
    <Button {...props} type="submit" loading={isSubmitting} disabled={disabled || (disableWhenUnchanged && isDefaultValue)} />
  );
}
