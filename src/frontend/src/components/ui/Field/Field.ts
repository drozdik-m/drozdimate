import { FieldControl, FieldDescription, FieldError, FieldLabel, FieldRoot } from './FieldParts';

export type { FieldControlProps, FieldLabelProps } from './FieldParts';

/** Compound field: Root, Label, Control, Description and Error, following the Base UI parts */
export const Field = {
  Root: FieldRoot,
  Label: FieldLabel,
  Control: FieldControl,
  Description: FieldDescription,
  Error: FieldError,
};
