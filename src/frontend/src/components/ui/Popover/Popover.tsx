import { Popover as BasePopover } from '@base-ui/react/popover';
import { useId, useRef, useState, type FocusEvent, type ReactElement, type ReactNode } from 'react';
import { cx } from '@/lib/cx';
import styles from './Popover.module.scss';

export interface PopoverProps {
  /** Names the popover for screen readers, such as "Description of Login" */
  label: string;
  /** The button that opens it */
  trigger: ReactElement;
  /** What to read: text, whose line breaks are kept, or formatted content such as `Prose` with links */
  children: ReactNode;
}

/**
 * A longer text to read, opened by hover, keyboard focus or tap. Focus stays on the trigger, whose description is the text.
 * Long text scrolls inside the popover. Tab leads into it and on to its links; it stays open meanwhile.
 */
export function Popover({ label, trigger, children }: PopoverProps) {
  const [open, setOpen] = useState(false);
  const contentId = useId();
  const popupRef = useRef<HTMLDivElement>(null);
  // Set while the trigger gets focus for another reason than the keyboard arriving on it
  const ignoresFocus = useRef(false);

  const closeUnlessInside = (event: FocusEvent) => {
    ignoresFocus.current = false;
    // Tab lands on a guard of Base UI first, which leads into the popover or closes it
    const isOnGuard = event.relatedTarget?.hasAttribute('data-base-ui-focus-guard') ?? false;
    if (!isOnGuard && !popupRef.current?.contains(event.relatedTarget)) {
      setOpen(false);
    }
  };

  // Closed with Escape from inside: the focused text or link goes away, so focus returns to the trigger, which stays closed
  const returnFocusFromInside = () => {
    const isInside = popupRef.current?.contains(document.activeElement) ?? false;
    ignoresFocus.current = isInside;
    return isInside;
  };

  return (
    <BasePopover.Root open={open} onOpenChange={setOpen}>
      <BasePopover.Trigger
        render={trigger}
        openOnHover
        delay={200}
        closeDelay={100}
        aria-describedby={open ? contentId : undefined}
        // A press also focuses the trigger; its click opens the popover, so the focus must not do it first
        onPointerDown={() => {
          ignoresFocus.current = true;
        }}
        onClick={() => {
          ignoresFocus.current = false;
        }}
        onFocus={(event) => {
          if (!ignoresFocus.current && event.currentTarget.matches(':focus-visible')) {
            setOpen(true);
          }
        }}
        onBlur={closeUnlessInside}
      />
      <BasePopover.Portal>
        <BasePopover.Positioner sideOffset={4} collisionPadding={8} className={styles.Positioner}>
          <BasePopover.Popup ref={popupRef} aria-label={label} initialFocus={false} finalFocus={returnFocusFromInside} className={styles.Popup}>
            {/* Focusable, so the keyboard can scroll it */}
            <div
              id={contentId}
              role="region"
              aria-label={label}
              tabIndex={0}
              className={cx(styles.Content, typeof children === 'string' && styles.plain)}
            >
              {children}
            </div>
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}
