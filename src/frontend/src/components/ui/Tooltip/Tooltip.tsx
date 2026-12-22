import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip';
import { useId, useState, type ReactElement, type ReactNode } from 'react';
import styles from './Tooltip.module.scss';

export interface TooltipProps {
  /** A short text. The trigger must be understandable without it, since touch never shows it */
  content: ReactNode;
  /** One focusable element, such as a button */
  children: ReactElement;
  /** Asked right before opening, such as whether a text is cut off */
  when?: () => boolean;
  /** Reads the content after the trigger's name; turn off when the name already says it */
  describe?: boolean;
}

/** Shows a short text on hover and keyboard focus. Escape closes it */
export function Tooltip({ content, children, when, describe = true }: TooltipProps) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <BaseTooltip.Root open={open} onOpenChange={(next) => setOpen(next && (when?.() ?? true))}>
      <BaseTooltip.Trigger render={children} aria-describedby={open && describe ? id : undefined} />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner sideOffset={4} className={styles.Positioner}>
          <BaseTooltip.Popup id={id} role="tooltip" className={styles.Popup}>
            {content}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}
