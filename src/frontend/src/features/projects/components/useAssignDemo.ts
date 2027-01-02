import { useCallback, useRef, useState } from 'react';
import type { RowModule } from './ModuleChip';
import { rowModuleOf } from './moduleDemoData';
import type { ModuleOption } from './ModulePicker';

// Stories only: the assignments of "Assign several" in any of the demo lists, as a page keeps them in its queue

/** `options` are there when the mode is on */
export function useAssignDemo(initial: Record<string, RowModule> | undefined, options: readonly ModuleOption[] | undefined, nameOf: (id: string) => string) {
  const [modules, setModules] = useState(initial);
  const [assigning, setAssigning] = useState(options !== undefined);
  const [picked, setPicked] = useState<string | null>(options?.[0]?.id ?? null);
  const [announcement, setAnnouncement] = useState<string>();
  const latest = useRef({ modules, options, picked, nameOf });
  latest.current = { modules, options, picked, nameOf };

  const onAssign = useCallback((id: string) => {
    const now = latest.current;
    const from = now.modules?.[id]?.from;
    if (from !== undefined) {
      setAnnouncement(`${now.nameOf(id)} follows “${from}”.`);
      return;
    }
    const module = rowModuleOf(now.options ?? [], now.picked);
    setModules((current) => {
      const rest = Object.entries(current ?? {}).filter(([other]) => other !== id);
      return Object.fromEntries(module ? [...rest, [id, module]] : rest);
    });
    setAnnouncement(`${now.nameOf(id)}: ${module?.name ?? 'no module'}`);
  }, []);

  return { modules, onAssign, assigning, options, picked, onPick: setPicked, onDone: () => setAssigning(false), announcement };
}
