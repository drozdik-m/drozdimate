import { useDeferredValue, useMemo, useState } from 'react';
import { SortableTree } from '@/components/ui/SortableTree';
import { cx } from '@/lib/cx';
import type { Boundary, BoundaryType } from '../api';
import { byType } from '../boundaries/boundaryList';
import { rowsForDragging } from '../boundaries/boundaryRows';
import { sourcesIn } from '../boundaries/boundarySources';
import type { BoundaryStatus } from '../boundaries/pendingBoundaries';
import { boundaryTypes } from '../boundaries/boundaryTypes';
import { statusOf } from '../textList/pendingTexts';
import { duplicateItem } from '../textList/textList';
import { AssignDemo } from './AssignDemo';
import { useAssignDemo } from './useAssignDemo';
import type { RowModule } from './ModuleChip';
import type { ModuleOption } from './ModulePicker';
import styles from './BoundaryDemo.module.scss';
import { BoundaryDetailsPanel } from './BoundaryDetailsPanel';
import { BoundaryGroupHeading } from './BoundaryGroupHeading';
import { BoundaryGroups } from './BoundaryGroups';
import { BoundaryRow, type BoundaryRowActions } from './BoundaryRow';
import { demoActions, demoDocuments } from './boundaryDemoData';

// Stories only: the three groups, whose moves and texts are kept here, as the page does with its queue

export interface BoundaryDemoProps {
  boundaries: Boundary[];
  statuses?: Record<string, Partial<BoundaryStatus>>;
  /** The width of the list; the whole width by default */
  width?: 'phone' | 'tablet' | 'desktop';
  touch?: boolean;
  /** The modules of the entries by id. Without it, the project has no modules */
  modules?: Record<string, RowModule>;
  /** Starts with "Assign several" on, with these modules */
  assign?: readonly ModuleOption[];
  /** The entries that the chosen variant does not contain */
  outside?: readonly string[];
  variantName?: string;
  /** Off shows sources as they are while the documents are missing */
  documentsLoaded?: boolean;
}

const stored: BoundaryStatus = { isNew: false, isSaving: false, isGone: false };

export function BoundaryDemo({ boundaries: initial, statuses = {}, modules: initialModules, assign, outside = [], variantName = 'Basic portal', width, touch, documentsLoaded = true }: BoundaryDemoProps) {
  const assignDemo = useAssignDemo(initialModules, assign, (id) => initial.find((entry) => entry.id === id)?.text ?? id);
  const { modules, onAssign, assigning } = assignDemo;
  const [boundaries, setBoundaries] = useState(initial);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  // The heading answers at once; its rows, which may be hundreds, follow in a render that does not block (SC-003)
  const shownCollapsed = useDeferredValue(collapsed);
  const [detailsOf, setDetailsOf] = useState<string>();
  /** The copy whose text opens by itself */
  const [openTextOf, setOpenTextOf] = useState<string>();

  const statusMap = useMemo(() => new Map(Object.entries(statuses).map(([id, status]) => [id, { ...stored, ...status }])), [statuses]);
  const sourceOf = useMemo(() => sourcesIn(documentsLoaded ? demoDocuments : undefined), [documentsLoaded]);
  const groups = useMemo(() => rowsForDragging(boundaries, statusMap, shownCollapsed), [boundaries, statusMap, shownCollapsed]);

  const actions = useMemo<BoundaryRowActions>(() => {
    const edit = (id: string, change: Partial<Boundary>) =>
      setBoundaries((current) => current.map((boundary) => (boundary.id === id ? { ...boundary, ...change } : boundary)));
    return {
      ...demoActions,
      onAssign,
      onChangeText: (id, text) => edit(id, { text }),
      onChangeType: (id, type) => edit(id, { type }),
      onTextEditing: (id, editing) => {
        if (!editing) {
          setOpenTextOf((current) => (current === id ? undefined : current));
        }
      },
      onDuplicate: (id) => {
        const copyId = crypto.randomUUID();
        setBoundaries((current) => [...duplicateItem(current, id, copyId, byType)]);
        setOpenTextOf(copyId);
      },
      onDetails: (id) => setDetailsOf((current) => (current === id ? undefined : id)),
      onDelete: (id) => setBoundaries((current) => current.filter((boundary) => boundary.id !== id)),
    };
  }, [onAssign]);

  const move = (id: string, type: BoundaryType, afterId: string | null) =>
    setBoundaries((current) => {
      const moved = current.find((boundary) => boundary.id === id);
      const rest = current.filter((boundary) => boundary.id !== id);
      const place = rest.findIndex((boundary) => boundary.id === afterId) + 1;
      return moved ? [...rest.slice(0, place), { ...moved, type }, ...rest.slice(place)] : current;
    });

  const toggle = (type: BoundaryType) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (!next.delete(type)) {
        next.add(type);
      }
      return next;
    });

  return (
    <div className={cx(width && styles[width], touch && styles.touch)}>
      <AssignDemo {...assignDemo}>
        <BoundaryGroups modules={modules !== undefined} groups={groups} onMove={({ id, groupId, afterId }) => move(id, groupId as BoundaryType, afterId)}>
          {boundaryTypes.map(({ type, heading }) => {
            const ofType = boundaries.filter((boundary) => boundary.type === type);
            return (
              <SortableTree.Group
                key={type}
                id={type}
                label={heading}
                heading={
                  <BoundaryGroupHeading
                    type={type}
                    count={ofType.length}
                    collapsed={collapsed.has(type)}
                    onToggle={() => toggle(type)}
                    onAdd={() => undefined}
                  />
                }
              >
                {ofType.length > 0 &&
                  !shownCollapsed.has(type) &&
                  ofType.map((boundary) => (
                    <BoundaryRow
                      key={boundary.id}
                      boundary={boundary}
                      projectId="demo"
                      source={sourceOf(boundary.sourceDocumentId)}
                      module={modules && (modules[boundary.id] ?? null)}
                      assigning={assigning}
                      outsideOf={outside.includes(boundary.id) ? variantName : undefined}
                      status={statusOf(statusMap, boundary.id)}
                      actions={actions}
                      textOpen={openTextOf === boundary.id}
                      detailsOpen={detailsOf === boundary.id}
                    >
                      {detailsOf === boundary.id && (
                        <BoundaryDetailsPanel
                          boundary={boundary}
                          projectId="demo"
                          documents={{ state: 'loaded', items: demoDocuments }}
                          onStore={() => undefined}
                          onClose={() => setDetailsOf(undefined)}
                          onDraftChange={() => undefined}
                          onSourceChange={(sourceDocumentId) =>
                            setBoundaries((current) => current.map((other) => (other.id === boundary.id ? { ...other, sourceDocumentId } : other)))
                          }
                          actions={actions}
                        />
                      )}
                    </BoundaryRow>
                  ))}
              </SortableTree.Group>
            );
          })}
        </BoundaryGroups>
      </AssignDemo>
    </div>
  );
}
