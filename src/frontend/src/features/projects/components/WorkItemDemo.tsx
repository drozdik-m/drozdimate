import { useMemo, useRef, useState } from 'react';
import { SortableTree } from '@/components/ui/SortableTree';
import { cx } from '@/lib/cx';
import type { WorkItem } from '../api';
import { readEstimate, type EstimateField } from '../estimation/estimate';
import { statusOf, type WorkItemStatus } from '../workItems/pendingWorkItems';
import { flattenWorkItems, nextLeaf, rowsOfArea } from '../workItems/workItemTree';
import { totalWorkItems, type WorkItemTotal } from '../workItems/workItemTotals';
import { TotalNote } from '../estimation/notes';
import { defaultEstimation } from '../limits';
import { EffortSummary } from './EffortSummary';
import { AssignDemo } from './AssignDemo';
import { useAssignDemo } from './useAssignDemo';
import type { RowModule } from './ModuleChip';
import type { ModuleOption } from './ModulePicker';
import { WorkItemAreaHeading } from './WorkItemAreaHeading';
import { WorkItemColumnHeadings } from './WorkItemColumnHeadings';
import styles from './WorkItemDemo.module.scss';
import { demoActions } from './workItemDemoData';
import { WorkItemRow, type WorkItemRowActions } from './WorkItemRow';
import { WorkItemTree } from './WorkItemTree';

// Stories only: a tree of rows that keeps its estimates itself, as the page does with its queue

export interface WorkItemDemoProps {
  items: WorkItem[];
  collapsed?: string[];
  statuses?: Record<string, Partial<WorkItemStatus>>;
  /** Off shows rows without the columns of the estimate */
  estimates?: boolean;
  /** The leaves whose inputs are open at first */
  open?: Record<string, EstimateField>;
  /** The width of the list; the whole width by default */
  width?: 'phone' | 'width40' | 'width48' | 'width53' | 'width64';
  touch?: boolean;
  areaGone?: boolean;
  /** The modules of the items by id. Without it, the project has no modules */
  modules?: Record<string, RowModule>;
  /** Starts with "Assign several" on, with these modules */
  assign?: readonly ModuleOption[];
  /** The entries that the chosen variant does not contain */
  outside?: readonly string[];
}

const stored: WorkItemStatus = { isNew: false, isSaving: false, isDuplicating: false, isGone: false };

export function WorkItemDemo({ items: initial, collapsed = [], statuses = {}, estimates = true, open = {}, width, touch, areaGone, modules: initialModules, assign, outside = [] }: WorkItemDemoProps) {
  const assignDemo = useAssignDemo(initialModules, assign, (id) => initial.find((entry) => entry.id === id)?.name ?? id);
  const { modules, onAssign, assigning } = assignDemo;
  const [items, setItems] = useState(initial);
  const [collapsedIds, setCollapsedIds] = useState<ReadonlySet<string>>(new Set(collapsed));
  const [openAt, setOpenAt] = useState<ReadonlyMap<string, EstimateField>>(new Map(Object.entries(open)));

  const areaIds = useMemo(() => [...new Set(items.map((item) => item.areaId))], [items]);
  const areas = useMemo(() => flattenWorkItems(items, collapsedIds), [items, collapsedIds]);
  const statusMap = useMemo(() => new Map(Object.entries(statuses).map(([id, status]) => [id, { ...stored, ...status }])), [statuses]);
  const lastTotals = useRef<ReturnType<typeof totalWorkItems>>(undefined);
  const totals = useMemo(() => (lastTotals.current = totalWorkItems(items, defaultEstimation, statusMap, lastTotals.current)), [items, statusMap]);

  const rows = areaIds.flatMap((id) => rowsOfArea(areas, id).rows);
  const latestRows = useRef(rows);
  latestRows.current = rows;

  const actions = useMemo<WorkItemRowActions>(
    () => ({
      ...demoActions,
      onAssign,
      onToggle: (id) =>
        setCollapsedIds((current) => {
          const next = new Set(current);
          if (!next.delete(id)) {
            next.add(id);
          }
          return next;
        }),
      onEstimateOpen: (id, field) => setOpenAt((current) => new Map(current).set(id, field)),
      onEstimateClose: (id, toNext) =>
        setOpenAt((current) => {
          const next = new Map(current);
          next.delete(id);
          const leaf = toNext && nextLeaf(latestRows.current, id, () => true);
          return leaf ? next.set(leaf, 'optimistic') : next;
        }),
      onEstimate: (id, texts, version) => {
        demoActions.onEstimate(id, texts, version);
        const reading = readEstimate(texts, null);
        setItems((current) =>
          current.map((item) => (item.id === id ? { ...item, estimate: reading.kind === 'estimate' ? reading.estimate : null } : item)),
        );
      },
    }),
    [onAssign],
  );

  const groups = useMemo(
    () =>
      areaIds.map((id) => ({
        id,
        label: id,
        rows: rowsOfArea(areas, id).rows.map((row) => ({
          id: row.item.id,
          label: row.item.name,
          depth: row.level,
          hasChildren: row.isBranch,
          collapsed: row.collapsed,
          lastChildId: row.lastChildId,
          height: row.height,
        })),
      })),
    [areas, areaIds],
  );

  return (
    <div className={cx(width && styles[width], touch && styles.touch)}>
      <AssignDemo {...assignDemo}>
        <WorkItemTree modules={modules !== undefined} groups={groups} maxDepth={8} onMove={() => undefined}>
          {areaIds.map((id) => (
            <SortableTree.Group
              key={id}
              id={id}
              label={`Work items of ${id}`}
              columnHeadings={estimates && <WorkItemColumnHeadings projectId="demo" modules={modules !== undefined} />}
              heading={
                <WorkItemAreaHeading
                  name={id}
                  count={rowsOfArea(areas, id).count}
                  collapsed={false}
                  onToggle={() => undefined}
                  onAdd={() => undefined}
                  summary={estimates && <DemoSummary name={id} total={totals.areas.get(id)} />}
                />
              }
            >
              {rowsOfArea(areas, id).rows.map((row) => (
                <WorkItemRow
                  key={row.item.id}
                  item={row.item}
                  level={row.level}
                  isBranch={row.isBranch}
                  collapsed={row.collapsed}
                  hiddenCount={row.hiddenCount}
                  status={statusOf(statusMap, row.item.id)}
                  actions={actions}
                  areaGone={areaGone}
                  estimates={estimates}
                  sums={totals.branches.get(row.item.id)}
                  estimateOpenAt={openAt.get(row.item.id)}
                  module={modules && (modules[row.item.id] ?? null)}
                  assigning={assigning}
                  outsideOf={outside.includes(row.item.id) ? 'Basic portal' : undefined}
                />
              ))}
            </SortableTree.Group>
          ))}
        </WorkItemTree>
      </AssignDemo>
    </div>
  );
}

function DemoSummary({ name, total }: { name: string; total?: WorkItemTotal }) {
  return (
    total && (
      <EffortSummary
        {...total}
        kind="area"
        name={name}
        note={<TotalNote of="area" projectId="demo" settings={defaultEstimation} />}
      />
    )
  );
}
