import { useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Button } from '@/components/ui/Button';
import { SectionBoundary } from '@/components/ui/SectionBoundary';
import { SortableList, type SortableMove } from '@/components/ui/SortableList';
import { useToast } from '@/components/ui/Toast';
import { ApiError } from '@/lib/api/errors';
import { formatNumber, plainNumber } from '@/lib/numbers';
import {
  hasMoreWorkItems,
  isProjectGone,
  projectAreasQuery,
  projectKeys,
  projectRisksQuery,
  projectWorkItemsQuery,
  useAddProjectArea,
  useDeleteProjectArea,
  useMoveProjectArea,
  useSetUpProjectAreas,
  useUpdateProjectArea,
  type ProjectArea,
  type ProjectAreas,
} from '../api';
import { areaTemplates, type AreaTemplate } from '../areaTemplates';
import { AreaShareTotal } from '../components/AreaShareTotal';
import { AreaTemplatePicker } from '../components/AreaTemplatePicker';
import { ProjectAreaRow, type ProjectAreaDraft, type ProjectAreaValues } from '../components/ProjectAreaRow';
import { UnsavedChangesDialog } from '../components/UnsavedChangesDialog';
import { useFocusHeading } from '../hooks/useFocusHeading';
import { handlesIn, useRestoreHandleFocus } from '../hooks/useRestoreHandleFocus';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { maxAreas } from '../limits';
import { countLinkedRisks } from '../risks/riskLinks';
import styles from './ProjectAreasPage.module.scss';

export interface ProjectAreasPageProps {
  projectId: string;
}

/** The Areas section of a project: the templates while it has none, else the share total and one editable row per area */
export function ProjectAreasPage({ projectId }: ProjectAreasPageProps) {
  const queryClient = useQueryClient();
  // One ref for both: a link to this section, and the last row that leaves
  const headingRef = useFocusHeading();

  return (
    <section className={styles.Root} aria-labelledby="areas-heading">
      {/* Focusable, so focus has a place to go when the last row leaves */}
      <h2 ref={headingRef} id="areas-heading" tabIndex={-1} className={styles.Heading}>
        Areas
      </h2>
      <SectionBoundary
        message="The areas could not be shown."
        onRetry={() => void queryClient.resetQueries({ queryKey: projectKeys.areas(projectId) })}
      >
        <ProjectAreasEditor projectId={projectId} headingRef={headingRef} />
      </SectionBoundary>
    </section>
  );
}

/** One row of the list: a stored area or a draft, under a key that stays the same when a draft is stored */
interface Row {
  id: string;
  area?: ProjectArea;
  draft?: ProjectAreaDraft;
}

interface RowCallbacks {
  onDirtyChange: (dirty: boolean) => void;
  onShareChange: (share: number | null) => void;
}

interface EditorProps extends ProjectAreasPageProps {
  headingRef: RefObject<HTMLHeadingElement | null>;
}

const emptyValues = { name: '', description: '' };

function ProjectAreasEditor({ projectId, headingRef }: EditorProps) {
  const queryClient = useQueryClient();
  const toast = useToast();
  // The route loader fetched it, so this never suspends on the first render
  const { data: areas } = useSuspenseQuery(projectAreasQuery(projectId));
  const setUpAreas = useSetUpProjectAreas(projectId);
  const addArea = useAddProjectArea(projectId);
  const updateArea = useUpdateProjectArea(projectId);
  const deleteArea = useDeleteProjectArea(projectId);
  const moveArea = useMoveProjectArea(projectId);
  // For the question before deleting an area, which says how many work items go with it (FR-030)
  const workItems = useQuery(projectWorkItemsQuery(projectId));
  // And how many risks lose their link (012 FR-022)
  const risks = useQuery(projectRisksQuery(projectId));

  const [pendingTemplate, setPendingTemplate] = useState<AreaTemplate['id']>();
  const [setUpError, setSetUpError] = useState<string>();
  const [drafts, setDrafts] = useState<ProjectAreaDraft[]>([]);
  // A stored area that came from a draft keeps the draft's row, so the row keeps its state and focus
  const [aliases, setAliases] = useState<ReadonlyMap<string, string>>(new Map());
  // Draft key → the name its add sent, to recognise the area the add created
  const [pendingAdds, setPendingAdds] = useState<ReadonlyMap<string, string>>(new Map());
  // Areas this page deletes, which must not turn into "deleted by someone else" drafts
  const [removing, setRemoving] = useState<ReadonlySet<string>>(new Set());
  const [dirtyKeys, setDirtyKeys] = useState<ReadonlySet<string>>(new Set());
  const [typedShares, setTypedShares] = useState<ReadonlyMap<string, number | null>>(new Map());
  const [focusDraftKey, setFocusDraftKey] = useState<string>();
  const [pendingFocus, setPendingFocus] = useState<{ index: number; removedKey: string }>();
  const [previousItems, setPreviousItems] = useState(areas.items);
  const listRef = useRef<HTMLDivElement>(null);

  const keyOf = (area: ProjectArea) => aliases.get(area.id) ?? area.id;

  // A new list from the server, by a save or a refetch. React works this out while rendering, so no row unmounts in between:
  // a draft's new area takes over the draft's row, and a changed row whose area someone deleted becomes a draft
  if (previousItems !== areas.items) {
    const reconciled = reconcile({ previous: previousItems, next: areas.items, drafts, aliases, pendingAdds, removing, dirtyKeys });
    setPreviousItems(areas.items);
    setDrafts(reconciled.drafts);
    setAliases(reconciled.aliases);
    setPendingAdds(reconciled.pendingAdds);
    setRemoving(reconciled.removing);
  }

  const rows: Row[] = [...areas.items.map((area) => ({ id: keyOf(area), area })), ...drafts.map((draft) => ({ id: draft.id, draft }))];
  const isDirty = rows.some((row) => row.draft !== undefined || dirtyKeys.has(row.id));
  const blocker = useUnsavedChangesGuard(isDirty);

  // The other rows' names, for the quick name check; new arrays only when a key or a name changes.
  // Names hold no line breaks, so the joined text stands for the list
  const rowKeys = rows.map((row) => row.id).join('\n');
  const rowNames = rows.map((row) => row.area?.name ?? row.draft?.values.name ?? '').join('\n');
  const otherNamesByKey = useMemo(() => {
    const names = rowNames.split('\n');
    return new Map(rowKeys.split('\n').map((key, index) => [key, names.filter((name, other) => other !== index && name !== '')]));
  }, [rowKeys, rowNames]);

  // Stable per row, so a row's effects run only when its own dirty state or share changes
  const callbacks = useRef(new Map<string, RowCallbacks>());
  const callbacksFor = (key: string): RowCallbacks => {
    let entry = callbacks.current.get(key);
    if (!entry) {
      entry = {
        onDirtyChange: (dirty) =>
          setDirtyKeys((current) => {
            if (current.has(key) === dirty) {
              return current;
            }
            const next = new Set(current);
            if (dirty) {
              next.add(key);
            } else {
              next.delete(key);
            }
            return next;
          }),
        onShareChange: (share) =>
          setTypedShares((current) => (current.has(key) && current.get(key) === share ? current : new Map(current).set(key, share))),
      };
      callbacks.current.set(key, entry);
    }
    return entry;
  };

  // After a delete or a discard: the next row's handle, else the previous row's, else the heading (FR-016)
  useEffect(() => {
    if (!pendingFocus || rowKeys.split('\n').includes(pendingFocus.removedKey)) {
      return;
    }
    setPendingFocus(undefined);
    const handles = handlesIn(listRef.current);
    const target = handles[pendingFocus.index] ?? handles[pendingFocus.index - 1] ?? headingRef.current;
    target?.focus();
  }, [pendingFocus, rowKeys, headingRef]);

  const restoreFocusTo = useRestoreHandleFocus(listRef, rowKeys);

  const refetch = (): Promise<ProjectAreas | undefined> =>
    queryClient.fetchQuery({ ...projectAreasQuery(projectId), staleTime: 0 }).catch((error: unknown) => {
      if (isProjectGone(error)) {
        void queryClient.invalidateQueries({ queryKey: projectKeys.list() });
        return undefined;
      }
      throw error;
    });

  const applyTemplate = async (templateId: AreaTemplate['id']) => {
    const template = areaTemplates.find((candidate) => candidate.id === templateId);
    if (!template) {
      return;
    }
    setPendingTemplate(templateId);
    setSetUpError(undefined);
    try {
      await setUpAreas.mutateAsync(template.areas);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        // The project has areas now, from another member: show them instead of the templates (FR-020)
        await queryClient.invalidateQueries({ queryKey: projectKeys.areas(projectId) });
      } else {
        setSetUpError('The template could not be applied. Try again.');
      }
    } finally {
      setPendingTemplate(undefined);
    }
  };

  const addDraft = () => {
    const key = `draft-${crypto.randomUUID()}`;
    // The first area of a project gets the whole share; later ones start at none
    const share = areas.items.length === 0 && drafts.length === 0 ? '100' : '0';
    setDrafts((current) => [...current, { id: key, values: { ...emptyValues, targetWorkloadShare: share } }]);
    setFocusDraftKey(key);
  };

  const save = async (row: Row, values: ProjectAreaValues, version: string | undefined): Promise<ProjectArea | undefined> => {
    if (row.area && version) {
      const areaId = row.area.id;
      try {
        const result = await updateArea.mutateAsync({ areaId, version, ...values });
        toast.success({ title: 'Area saved' });
        return result.items.find((item) => item.id === areaId);
      } catch (error) {
        if (!isProjectGone(error)) {
          throw error;
        }
        // The area or the whole project is gone. A refetch tells which; without the area, the changed row becomes a draft
        const fresh = await refetch();
        if (!fresh) {
          throw error;
        }
        return undefined;
      }
    }

    setPendingAdds((current) => new Map(current).set(row.id, values.name));
    try {
      const result = await addArea.mutateAsync(values);
      toast.success({ title: 'Area saved' });
      return result.items[result.items.length - 1];
    } catch (error) {
      setPendingAdds((current) => withoutKey(current, row.id));
      throw error;
    }
  };

  const remove = async (row: Row, version: string, workItemCount: number) => {
    if (!row.area) {
      return;
    }
    const areaId = row.area.id;
    const index = rows.findIndex((candidate) => candidate.id === row.id);
    setRemoving((current) => new Set(current).add(areaId));
    try {
      await deleteArea.mutateAsync({ areaId, version, workItemCount });
    } catch (error) {
      if (hasMoreWorkItems(error)) {
        await workItems.refetch();
      }
      // Gone already is fine: the refetch drops the row. Only a project that is gone too stays an error
      const fresh = isProjectGone(error) ? await refetch() : undefined;
      if (!fresh || fresh.items.some((item) => item.id === areaId)) {
        setRemoving((current) => withoutValue(current, areaId));
        throw error;
      }
    }
    setPendingFocus({ index, removedKey: row.id });
  };

  const discard = (row: Row) => {
    setPendingFocus({ index: rows.findIndex((candidate) => candidate.id === row.id), removedKey: row.id });
    setDrafts((current) => current.filter((draft) => draft.id !== row.id));
  };

  const move = async ({ id, toIndex }: SortableMove) => {
    const row = rows.find((candidate) => candidate.id === id);
    if (!row?.area) {
      return;
    }
    restoreFocusTo(row.id);
    try {
      // Drafts follow the stored areas, so a drop among them means the last stored place
      await moveArea.mutateAsync({ areaId: row.area.id, toIndex: Math.min(toIndex, areas.items.length - 1), version: areas.version });
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        toast.error({
          title: 'The area was not moved',
          description: 'Someone else changed the areas meanwhile. The list now shows their changes.',
        });
      } else {
        toast.error({ title: 'The area was not moved', description: 'The order was put back. Try again.' });
      }
    }
  };

  const loadLatest = async (row: Row) => {
    const fresh = await refetch();
    if (!fresh) {
      throw new ApiError(404);
    }
    return fresh.items.find((item) => item.id === row.area?.id);
  };

  if (rows.length === 0) {
    return (
      <AreaTemplatePicker
        onApply={(templateId) => void applyTemplate(templateId)}
        onAddArea={addDraft}
        pending={pendingTemplate}
        error={setUpError}
      />
    );
  }

  // The typed shares, where a row has reported one. The total shows them while they differ from the stored ones (FR-013)
  const typedShareOf = (row: Row) => (typedShares.has(row.id) ? (typedShares.get(row.id) ?? 0) : (row.area?.targetWorkloadShare ?? 0));
  const sharesChanged = rows.some((row) => row.draft !== undefined || typedShareOf(row) !== row.area?.targetWorkloadShare);
  const previewTotal = sharesChanged ? rows.reduce((total, row) => total + typedShareOf(row), 0) : undefined;
  const atLimit = rows.length >= maxAreas;

  return (
    <div className={styles.Editor}>
      <AreaShareTotal shareTotal={areas.shareTotal} sharesComplete={areas.sharesComplete} previewTotal={previewTotal} />
      <div ref={listRef} className={styles.List}>
        {/* No drags while a move or a delete is stored, so every move starts from the list the server has; saves do not block */}
        <SortableList.Root
          items={rows}
          label="Areas"
          getItemLabel={(row) => row.area?.name ?? (row.draft?.values.name || 'new area')}
          onMove={(change) => void move(change)}
          disabled={moveArea.isPending || deleteArea.isPending}
        >
          {(row, index) => (
            <SortableList.Item key={row.id} id={row.id} index={index} disabled={row.draft !== undefined}>
              <ProjectAreaRow
                area={row.area}
                draft={row.draft}
                otherNames={otherNamesByKey.get(row.id) ?? []}
                onSave={(values, version) => save(row, values, version)}
                workItemCount={workItems.data?.filter((item) => item.areaId === row.area?.id).length}
                workItemCountFailed={workItems.isError && !workItems.isFetching}
                linkedRiskCount={
                  row.area && workItems.data && risks.data && !risks.isError ? countLinkedRisks(risks.data, workItems.data, row.area.id) : undefined
                }
                onRetryRisks={risks.isError ? () => void risks.refetch() : undefined}
                retryingRisks={risks.isFetching}
                onAskDelete={() => {
                  void workItems.refetch();
                  void risks.refetch();
                }}
                onDelete={(version, workItemCount) => remove(row, version, workItemCount)}
                onDiscard={() => discard(row)}
                onLoadLatest={() => loadLatest(row)}
                handle={<SortableList.Handle />}
                autoFocusName={row.id === focusDraftKey}
                {...callbacksFor(row.id)}
              />
            </SortableList.Item>
          )}
        </SortableList.Root>
      </div>
      <div className={styles.Add}>
        <Button
          variant="secondary"
          iconStart={<Plus />}
          onClick={addDraft}
          disabled={atLimit}
          focusableWhenDisabled
          aria-describedby={atLimit ? 'areas-limit' : undefined}
        >
          Add area
        </Button>
        {atLimit && (
          <p id="areas-limit" className={styles.Limit}>
            A project can have at most {formatNumber(maxAreas)} areas.
          </p>
        )}
      </div>
      <UnsavedChangesDialog open={blocker.status === 'blocked'} onStay={() => blocker.reset?.()} onLeave={() => blocker.proceed?.()} />
    </div>
  );
}

interface ReconcileInput {
  previous: readonly ProjectArea[];
  next: readonly ProjectArea[];
  drafts: readonly ProjectAreaDraft[];
  aliases: ReadonlyMap<string, string>;
  pendingAdds: ReadonlyMap<string, string>;
  removing: ReadonlySet<string>;
  dirtyKeys: ReadonlySet<string>;
}

/** Matches a new area list against the rows on screen; pure, so React may run it twice */
function reconcile({ previous, next, drafts, aliases, pendingAdds, removing, dirtyKeys }: ReconcileInput) {
  const previousIds = new Set(previous.map((area) => area.id));
  const nextIds = new Set(next.map((area) => area.id));
  let nextDrafts = [...drafts];
  const nextAliases = new Map(aliases);
  const nextPendingAdds = new Map(pendingAdds);
  const nextRemoving = new Set(removing);

  // An area this page's add created takes over the draft's row
  for (const area of next) {
    if (previousIds.has(area.id)) {
      continue;
    }
    const draftKey = [...nextPendingAdds].find(([, name]) => name === area.name)?.[0];
    if (draftKey !== undefined) {
      nextAliases.set(area.id, draftKey);
      nextPendingAdds.delete(draftKey);
      nextDrafts = nextDrafts.filter((draft) => draft.id !== draftKey);
    }
  }

  // An area that left the list: deleted here, or by someone else. A changed row keeps its values as a draft
  for (const area of previous) {
    if (nextIds.has(area.id)) {
      continue;
    }
    const key = aliases.get(area.id) ?? area.id;
    if (nextRemoving.delete(area.id)) {
      continue;
    }
    if (dirtyKeys.has(key)) {
      const values = { name: area.name, description: area.description, targetWorkloadShare: plainNumber(area.targetWorkloadShare) };
      nextDrafts.push({ id: key, values, deletedElsewhere: true });
    }
  }

  return { drafts: nextDrafts, aliases: nextAliases, pendingAdds: nextPendingAdds, removing: nextRemoving };
}

function withoutKey<K, V>(map: ReadonlyMap<K, V>, key: K): ReadonlyMap<K, V> {
  const next = new Map(map);
  next.delete(key);
  return next;
}

function withoutValue<T>(set: ReadonlySet<T>, value: T): ReadonlySet<T> {
  const next = new Set(set);
  next.delete(value);
  return next;
}
