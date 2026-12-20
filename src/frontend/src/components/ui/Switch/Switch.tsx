import { Field as BaseField } from '@base-ui/react/field';
import { Switch as BaseSwitch } from '@base-ui/react/switch';
import type { ReactNode } from 'react';
import { Field } from '@/components/ui/Field';
import styles from './Switch.module.scss';

export interface SwitchProps extends Omit<BaseSwitch.Root.Props, 'className'> {
  /** The label text; clicking it toggles the switch */
  children: ReactNode;
  description?: ReactNode;
  /** Goes on Field.Root */
  className?: string;
}

export function Switch({ children, description, className, disabled, ...props }: SwitchProps) {
  return (
    <Field.Root className={className} disabled={disabled}>
      {/* Base UI's own label: the Field label class is for stacked text fields, this one is a row */}
      <BaseField.Label className={styles.Label}>
        <BaseSwitch.Root {...props} disabled={disabled} className={styles.Switch}>
          <BaseSwitch.Thumb className={styles.Thumb} />
        </BaseSwitch.Root>
        <span className={styles.Text}>{children}</span>
      </BaseField.Label>
      {description && <Field.Description className={styles.Message}>{description}</Field.Description>}
    </Field.Root>
  );
}
