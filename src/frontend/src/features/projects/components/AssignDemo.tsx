import type { ReactNode } from 'react';
import { AssignArea } from './AssignArea';
import { AssignBar } from './AssignBar';
import type { useAssignDemo } from './useAssignDemo';

// Stories only

/** "Assign several" around any of the demo lists */
export function AssignDemo({ assigning, options, picked, onPick, onDone, announcement, children }: ReturnType<typeof useAssignDemo> & { children: ReactNode }) {
  return options === undefined ? (
    children
  ) : (
    <AssignArea active={assigning} onEnd={onDone}>
      {assigning && <AssignBar modules={options} picked={picked} onPick={onPick} onDone={onDone} announcement={announcement} />}
      {children}
    </AssignArea>
  );
}
