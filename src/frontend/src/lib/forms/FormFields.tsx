import { TextAreaField, TextField, type TextAreaFieldProps, type TextFieldProps } from '@/components/ui/Field';
import { clearServerError, visibleFieldError } from './fieldError';
import { useFieldContext } from './formContext';

type BoundProps<Props> = Omit<Props, 'name' | 'value' | 'defaultValue' | 'onValueChange' | 'onBlur' | 'error'>;

/** TextField bound to the surrounding form.AppField */
export function FormTextField(props: BoundProps<TextFieldProps>) {
  const field = useFieldContext<string>();

  return (
    <TextField
      {...props}
      name={field.name}
      value={field.state.value}
      onValueChange={(value) => {
        clearServerError(field);
        field.handleChange(String(value));
      }}
      onBlur={field.handleBlur}
      error={visibleFieldError(field)}
    />
  );
}

/** TextAreaField bound to the surrounding form.AppField */
export function FormTextAreaField(props: BoundProps<TextAreaFieldProps>) {
  const field = useFieldContext<string>();

  return (
    <TextAreaField
      {...props}
      name={field.name}
      value={field.state.value}
      onValueChange={(value) => {
        clearServerError(field);
        field.handleChange(String(value));
      }}
      onBlur={field.handleBlur}
      error={visibleFieldError(field)}
    />
  );
}
