import { Menu as BaseMenu } from '@base-ui/react/menu';
import { useRef, type ReactElement, type ReactNode } from 'react';
import { cx } from '@/lib/cx';
import styles from './Menu.module.scss';

export interface MenuProps {
  /** The button that opens it */
  trigger: ReactElement;
  /** `MenuItem` parts */
  children: ReactNode;
  align?: 'start' | 'end';
  /** The actions move focus themselves, such as into a new input; closing without one still returns it to the trigger */
  actionsMoveFocus?: boolean;
}

/** A list of actions behind a button. Arrow keys, typing and Escape work as in native menus */
export function Menu({ trigger, children, align = 'end', actionsMoveFocus = false }: MenuProps) {
  const isActionChosen = useRef(false);

  return (
    // Not modal: the page still scrolls, and a click outside only closes the menu
    <BaseMenu.Root
      modal={false}
      onOpenChange={(open, { reason }) => {
        isActionChosen.current = !open && reason === 'item-press';
      }}
    >
      <BaseMenu.Trigger render={trigger} />
      <BaseMenu.Portal>
        <BaseMenu.Positioner align={align} sideOffset={4} collisionPadding={8} className={styles.Positioner}>
          <BaseMenu.Popup className={styles.Popup} finalFocus={() => !(actionsMoveFocus && isActionChosen.current)}>
            {children}
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}

export interface MenuItemProps {
  children: ReactNode;
  onSelect: () => void;
  /** A lucide icon; hidden from assistive technology */
  icon?: ReactElement;
  /** A second line, such as why the action is unavailable */
  note?: ReactNode;
  disabled?: boolean;
  danger?: boolean;
}

/** One action. A disabled one stays reachable by keyboard, so its note can be read */
export function MenuItem({ children, onSelect, icon, note, disabled = false, danger = false }: MenuItemProps) {
  return (
    <BaseMenu.Item disabled={disabled} onClick={onSelect} className={cx(styles.Item, danger && styles.danger)}>
      {icon && (
        <span className={styles.Icon} aria-hidden="true">
          {icon}
        </span>
      )}
      <span className={styles.Text}>
        {children}
        {note && <span className={styles.Note}> {note}</span>}
      </span>
    </BaseMenu.Item>
  );
}
