import { useEffect, useRef, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import type { AssignBarProps } from '../components/AssignBar';
import type { ModuleOption } from '../components/ModulePicker';
import { shortText } from '../textList/shortText';
import type { AssignableEntry } from './useAssigning';

export interface AssignSeveralOptions {
  modules: readonly ModuleOption[];
  /** There is something to assign, and it can be stored */
  enabled: boolean;
  /** Closes the open inputs of the list, or says why they cannot be closed and returns `false` */
  onStart: () => boolean;
  entryOf: (key: string) => AssignableEntry | undefined;
  nameOfWorkItem: (key: string) => string | undefined;
  assign: (key: string, moduleKey: string | null) => void;
}

/** The rows of all lists. Each holds its handle, which takes the focus when the mode ends */
const rowSelector = '[data-work-item], [data-text-row]';

/** "Assign several": while it is on, one press gives an entry the picked module (018 FR-022) */
export function useAssignSeveral({ modules, enabled, onStart, entryOf, nameOfWorkItem, assign }: AssignSeveralOptions) {
  const toast = useToast();
  const [isOn, setIsOn] = useState(false);
  /** `undefined` until the person picks one */
  const [choice, setChoice] = useState<string | null>();
  const [announcement, setAnnouncement] = useState<string>();
  const buttonRef = useRef<HTMLButtonElement>(null);
  /** The row that had the focus when the mode ended, or `null` for none */
  const leftRow = useRef<Element | null>(undefined);
  const followNotice = useRef<string>(undefined);

  const active = isOn && enabled && modules.length > 0;
  const picked = choice === null || modules.some(({ id }) => id === choice) ? (choice as string | null) : (modules[0]?.id ?? null);

  // The button or the handle that takes the focus is there only after the mode has ended
  useEffect(() => {
    if (active || leftRow.current === undefined) {
      return;
    }
    const target = leftRow.current?.querySelector<HTMLElement>('[data-part="handle"] button') ?? buttonRef.current;
    leftRow.current = undefined;
    target?.focus({ preventScroll: true });
  }, [active]);

  const start = () => {
    if (onStart()) {
      setChoice(undefined);
      setAnnouncement(undefined);
      setIsOn(true);
    }
  };

  const end = () => {
    leftRow.current = document.activeElement?.closest(rowSelector) ?? null;
    setIsOn(false);
  };

  const press = (key: string) => {
    const entry = entryOf(key);
    if (!entry) {
      return;
    }
    const name = shortText(entry.name);
    if (followNotice.current !== undefined) {
      toast.close(followNotice.current);
      followNotice.current = undefined;
    }
    if (entry.module && entry.module.from !== null) {
      // The notice is read to screen readers too
      followNotice.current = toast.error({ title: `${name} follows “${shortText(nameOfWorkItem(entry.module.from) ?? '')}”.` });
      setAnnouncement(undefined);
      return;
    }
    assign(key, picked);
    setAnnouncement(`${name}: ${modules.find(({ id }) => id === picked)?.name ?? 'no module'}`);
  };

  return {
    active,
    /** The button is offered */
    canStart: enabled && modules.length > 0 && !active,
    /** Ends the mode because something else takes the focus */
    leave: () => setIsOn(false),
    press,
    /** For the button that starts it, offered while `canStart` */
    buttonProps: { ref: buttonRef, onClick: start },
    /** For the `AssignArea` around the list */
    areaProps: { active, onEnd: end },
    barProps: { modules, picked, onPick: setChoice, onDone: end, announcement } satisfies AssignBarProps,
  };
}
