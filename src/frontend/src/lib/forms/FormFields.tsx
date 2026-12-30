import {
  ComboboxField,
  NumberField,
  RadioGroupField,
  SelectField,
  TextAreaField,
  TextField,
  type ComboboxFieldProps,
  type NumberFieldProps,
  type RadioGroupFieldProps,
  type SelectFieldProps,
  type TextAreaFieldProps,
  type TextFieldProps,
} from '@/components/ui/Field';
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

/** NumberField bound to the surrounding form.AppField; the value is the text as typed, which the schema of the form reads */
export function FormNumberField(props: BoundProps<NumberFieldProps>) {
  const field = useFieldContext<string>();

  return (
    <NumberField
      {...props}
      name={field.name}
      value={field.state.value}
      onValueChange={(value) => {
        clearServerError(field);
        field.handleChange(value);
      }}
      onBlur={field.handleBlur}
      error={visibleFieldError(field)}
    />
  );
}

/** RadioGroupField bound to the surrounding form.AppField; the value is `null` while nothing is chosen */
export function FormRadioGroupField<Value extends string | number>(props: BoundProps<RadioGroupFieldProps<Value>>) {
  const field = useFieldContext<Value | null>();

  return (
    <RadioGroupField<Value>
      {...props}
      name={field.name}
      value={field.state.value}
      onValueChange={(value) => {
        clearServerError(field);
        field.handleChange(value);
      }}
      onBlur={field.handleBlur}
      error={visibleFieldError(field)}
    />
  );
}

/** SelectField bound to the surrounding form.AppField; the value is `null` while nothing is chosen */
export function FormSelectField<Value extends string | number>(props: BoundProps<SelectFieldProps<Value>>) {
  const field = useFieldContext<Value | null>();

  return (
    <SelectField<Value>
      {...props}
      name={field.name}
      value={field.state.value}
      onValueChange={(value) => {
        clearServerError(field);
        field.handleChange(value);
      }}
      onBlur={field.handleBlur}
      error={visibleFieldError(field)}
    />
  );
}

/** ComboboxField bound to the surrounding form.AppField; the value is `null` while nothing is chosen */
export function FormComboboxField(props: BoundProps<ComboboxFieldProps>) {
  const field = useFieldContext<string | null>();

  return (
    <ComboboxField
      {...props}
      name={field.name}
      value={field.state.value}
      onValueChange={(value) => {
        clearServerError(field);
        field.handleChange(value);
      }}
      onBlur={field.handleBlur}
      error={visibleFieldError(field)}
    />
  );
}
