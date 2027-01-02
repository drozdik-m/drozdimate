import { useCallback, useMemo, useState } from 'react';
import { SortableTree } from '@/components/ui/SortableTree';
import { cx } from '@/lib/cx';
import type { EffortUnit } from '../summary/effortUnit';
import { draggableGroup } from '../textList/draggableGroup';
import { statusOf, type TextStatus } from '../textList/pendingTexts';
import type { ModuleItem } from '../variants/moduleItem';
import type { ModuleNumbers } from '../variants/variantNumbers';
import { ModuleDetailsPanel } from './ModuleDetailsPanel';
import { ModuleRow, type ModuleRowActions } from './ModuleRow';
import { ModuleRows } from './ModuleRows';
import styles from './RiskDemo.module.scss';
import { demoModuleActions } from './variantDemoData';

// Stories only: a list of modules, whose changes are kept here, as the page does with its queue

export interface ModuleDemoProps {
  modules: readonly ModuleItem[];
  /** By id; one that is missing is not known yet */
  numbers?: Record<string, ModuleNumbers>;
  /** By id. Without it, the project has no variants */
  variantCounts?: Record<string, number>;
  statuses?: Record<string, Partial<TextStatus>>;
  unit?: EffortUnit;
  /** The module whose details are open at first */
  detailsOf?: string;
  /** The width of the list; the whole width by default */
  width?: 'phone' | 'tablet' | 'desktop';
  touch?: boolean;
}

const stored: TextStatus = { isNew: false, isSaving: false, isGone: false };
const listId = 'modules';

export function ModuleDemo({ modules: initial, numbers = {}, variantCounts, statuses = {}, unit = 'mh', detailsOf: openAtFirst, width, touch }: ModuleDemoProps) {
  const [modules, setModules] = useState(initial);
  const [detailsOf, setDetailsOf] = useState(openAtFirst);
  const statusMap = useMemo(() => new Map(Object.entries(statuses).map(([id, status]) => [id, { ...stored, ...status }])), [statuses]);
  const groups = useMemo(() => [draggableGroup({ id: listId, label: 'Modules' }, modules, statusMap)], [modules, statusMap]);

  const edit = useCallback(
    (id: string, change: Partial<ModuleItem>) => setModules((current) => current.map((module) => (module.id === id ? { ...module, ...change } : module))),
    [],
  );
  const actions = useMemo<ModuleRowActions>(
    () => ({
      ...demoModuleActions,
      onChangeText: (id, text, version) => {
        demoModuleActions.onChangeText(id, text, version);
        edit(id, { text });
      },
      onDetails: (id) => setDetailsOf((current) => (current === id ? undefined : id)),
    }),
    [edit],
  );

  return (
    <div className={cx(width && styles[width], touch && styles.touch)}>
      <ModuleRows
        groups={groups}
        onMove={({ id, afterId }) =>
          setModules((current) => {
            const rest = current.filter((module) => module.id !== id);
            const place = rest.findIndex((module) => module.id === afterId) + 1;
            return [...rest.slice(0, place), ...current.filter((module) => module.id === id), ...rest.slice(place)];
          })
        }
      >
        <SortableTree.Group id={listId} label="Modules" heading={null}>
          {modules.map((module) => (
            <ModuleRow
              key={module.id}
              module={module}
              names={modules}
              unit={unit}
              numbers={numbers[module.id]}
              variantCount={variantCounts?.[module.id]}
              status={statusOf(statusMap, module.id)}
              actions={actions}
              detailsOpen={detailsOf === module.id}
            >
              {detailsOf === module.id && (
                <ModuleDetailsPanel
                  module={module}
                  onClose={() => setDetailsOf(undefined)}
                  onDraftChange={() => undefined}
                  onStore={(description) => edit(module.id, { description })}
                  onColorChange={(color) => edit(module.id, { color })}
                  failure={statusOf(statusMap, module.id).descriptionFailure}
                  actions={actions}
                />
              )}
            </ModuleRow>
          ))}
        </SortableTree.Group>
      </ModuleRows>
    </div>
  );
}
