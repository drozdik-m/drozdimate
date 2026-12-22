import { Popover as BasePopover } from '@base-ui/react/popover';
import { useId, useRef, useState, type FocusEvent, type ReactElement, type ReactNode } from 'react';
import styles from './Popover.module.scss';

export interface PopoverProps {
  /** Names the popover for screen readers, such as "Description of Login" */
  label: string;
  /** The button that opens it */
  trigger: ReactElement;
  /** Text to read. Line breaks are kept */
  children: ReactNode;
}

/**
 * A longer text to read, opened by hover, keyboard focus or tap. Focus stays on the trigger, whose description is the text.
 * Long text scrolls inside the popover.
 */
export function Popover({ label, trigger, children }: PopoverProps) {
  const [open, setOpen] = useState(false);
  const contentId = useId();
  const popupRef = useRef<HTMLDivElement>(null);
  const isPressed = useRef(false);

  const closeUnlessInside = (event: FocusEvent) => {
    isPressed.current = false;
    if (!popupRef.current?.contains(event.relatedTarget)) {
      setOpen(false);
    }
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
          isPressed.current = true;
        }}
        onClick={() => {
          isPressed.current = false;
        }}
        onFocus={(event) => {
          if (!isPressed.current && event.currentTarget.matches(':focus-visible')) {
            setOpen(true);
          }
        }}
        onBlur={closeUnlessInside}
      />
      <BasePopover.Portal>
        <BasePopover.Positioner sideOffset={4} collisionPadding={8} className={styles.Positioner}>
          <BasePopover.Popup ref={popupRef} aria-label={label} initialFocus={false} finalFocus={false} className={styles.Popup}>
            {/* Focusable, so the keyboard can scroll it */}
            <div id={contentId} role="region" aria-label={label} tabIndex={0} className={styles.Content}>
              {children}
            </div>
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}
