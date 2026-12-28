import { createFormHook } from '@tanstack/react-form';
import { FormComboboxField, FormNumberField, FormRadioGroupField, FormSelectField, FormTextAreaField, FormTextField } from './FormFields';
import { fieldContext, formContext } from './formContext';
import { SubmitButton } from './SubmitButton';

/**
 * The app's one form hook (research R-12). Fields render through `form.AppField` with
 * `field.TextField`, `field.TextAreaField`, `field.NumberField`, `field.RadioGroupField`, `field.SelectField` or `field.ComboboxField`; the button through `form.AppForm` with `form.SubmitButton`.
 */
export const { useAppForm, withForm } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: {
    TextField: FormTextField,
    TextAreaField: FormTextAreaField,
    NumberField: FormNumberField,
    RadioGroupField: FormRadioGroupField,
    SelectField: FormSelectField,
    ComboboxField: FormComboboxField,
  },
  formComponents: { SubmitButton },
});
