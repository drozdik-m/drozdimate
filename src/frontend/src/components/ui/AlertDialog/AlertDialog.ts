import { AlertDialog as BaseAlertDialog } from '@base-ui/react/alert-dialog';
import {
  AlertDialogActions,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogPopup,
  AlertDialogTitle,
} from './AlertDialogParts';

export type { AlertDialogCloseProps, AlertDialogPopupProps } from './AlertDialogParts';

/**
 * A modal dialog that needs an explicit answer: it does not close on a click outside.
 * Compound parts following Base UI: Root, Trigger, Popup, Title, Description, Actions and Close.
 */
export const AlertDialog = {
  Root: BaseAlertDialog.Root,
  Trigger: BaseAlertDialog.Trigger,
  Popup: AlertDialogPopup,
  Title: AlertDialogTitle,
  Description: AlertDialogDescription,
  Actions: AlertDialogActions,
  Close: AlertDialogClose,
};
