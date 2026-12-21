import { createFormHookContexts } from '@tanstack/react-form';

// The contexts that connect useAppForm to its bound field and form components
export const { fieldContext, formContext, useFieldContext, useFormContext } = createFormHookContexts();
