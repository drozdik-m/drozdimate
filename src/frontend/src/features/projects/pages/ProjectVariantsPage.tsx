import { useQueryClient, useSuspenseQuery, type UseQueryResult } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import { SectionBoundary } from '@/components/ui/SectionBoundary';
import { SortableTree } from '@/components/ui/SortableTree';
import { useToast } from '@/components/ui/Toast';
import { projectKeys, projectModulesQuery, projectQuery } from '../api';
import { useQueueState } from '../changes/useQueueState';
import { DeleteModuleDialog } from '../components/DeleteModuleDialog';
import { DeleteVariantDialog } from '../components/DeleteVariantDialog';
import { EffortUnitSwitch } from '../components/EffortUnitSwitch';
import { ModuleDetailsPanel } from '../components/ModuleDetailsPanel';
import { ModuleRow, type ModuleRowActions } from '../components/ModuleRow';
import { ModuleRows } from '../components/ModuleRows';
import { NewModuleRow } from '../components/NewModuleRow';
import { NewVariantCard } from '../components/NewVariantCard';
import { ProjectGoneNotice } from '../components/ProjectGoneNotice';
import type { CardBasics, VariantCardActions } from '../components/VariantCard';
import { VariantCards } from '../components/VariantCards';
import { VariantsExplained } from '../components/VariantsExplained';
import { useFocusHeading } from '../hooks/useFocusHeading';
import { handlesIn } from '../hooks/useRestoreHandleFocus';
import { useSameWhileEqual } from '../hooks/useSameWhileEqual';
import { useStableActions } from '../hooks/useStableActions';
import { projectSections } from '../sections';
import type { EffortUnit } from '../summary/effortUnit';
import { useEffortUnit } from '../summary/useEffortUnit';
import { draggableGroup } from '../textList/draggableGroup';
import { statusOf } from '../textList/pendingTexts';
import { useTextListPage } from '../textList/useTextListPage';
import type { ModuleItem } from '../variants/moduleItem';
import { moduleRules } from '../variants/pendingModules';
import { statusOf as variantStatusOf, type VariantsView } from '../variants/pendingVariants';
import { useModuleDeletion } from '../variants/useModuleDeletion';
import { useModulesView } from '../variants/useModulesView';
import { useProjectLists } from '../variants/useProjectLists';
import { useVariantDeletion } from '../variants/useVariantDeletion';
import { useVariantsView } from '../variants/useVariantsView';
import type { VariantItem } from '../variants/variantItem';
import {
  keepEqual,
  noModuleNumbers,
  numbersOfModules,
  numbersOfVariant,
  sharedEffortOf,
  type ModuleNumbers,
  type ProjectLists,
  type VariantNumbers,
} from '../variants/variantNumbers';
import { useVariants } from '../variants/variantsContext';
import styles from './ProjectVariantsPage.module.scss';

export interface ProjectVariantsPageProps {
  projectId: string;
}

/** The Variants section of a project: its modules, what each one takes, and the variants made of them */
export function ProjectVariantsPage({ projectId }: ProjectVariantsPageProps) {
  const queryClient = useQueryClient();
  const headingRef = useFocusHeading();
  const [unit, setUnit] = useEffortUnit();
  const { view: modules } = useModulesView(projectId);
  const { view: variants } = useVariantsView(projectId);
  const hasContent = (modules?.items.length ?? 0) > 0 || (variants?.items.length ?? 0) > 0;

  return (
    <section className={styles.Root} aria-labelledby="variants-heading">
      <div className={styles.Bar}>
        <h2 ref={headingRef} id="variants-heading" tabIndex={-1} className={styles.Heading}>
          {projectSections.variants.text}
        </h2>
        {/* Without a module or variant there is no effort to show */}
        {hasContent && <EffortUnitSwitch unit={unit} onUnitChange={setUnit} />}
      </div>
      <SectionBoundary message="The modules could not be shown." onRetry={() => void queryClient.resetQueries({ queryKey: projectKeys.modules(projectId) })}>
        <Editors key={projectId} projectId={projectId} unit={unit} />
      </SectionBoundary>
    </section>
  );
}

const listId = 'modules';
const listLabel = 'Modules';
const detailFields = ['description'] as const;

interface EditorProps extends ProjectVariantsPageProps {
  unit: EffortUnit;
}

/** Both lists, with the entries that their numbers come from */
function Editors({ projectId, unit }: EditorProps) {
  const { moduleQueue, variantQueue } = useVariants();
  const isModuleQueueGone = useQueueState(moduleQueue, (state) => state.isProjectGone);
  const isVariantQueueGone = useQueueState(variantQueue, (state) => state.isProjectGone);
  const isProjectGone = isModuleQueueGone || isVariantQueueGone;

  const { query, view } = useVariantsView(projectId);
  const { view: modulesView } = useModulesView(projectId);
  const hasModules = (modulesView?.items.length ?? 0) > 0;
  const hasVariants = (view?.items.length ?? 0) > 0;

  const projectLists = useProjectLists(projectId);
  const lists = projectLists.state === 'loaded' ? projectLists.lists : undefined;
  const lastNumbers = useRef<ReadonlyMap<string, ModuleNumbers>>(undefined);
  const moduleNumbers = useMemo(() => lists && (lastNumbers.current = keepEqual(numbersOfModules(lists), lastNumbers.current)), [lists]);

  return (
    <>
      {isProjectGone && <ProjectGoneNotice />}
      {projectLists.state === 'failed' && (hasModules || hasVariants) && (
        <InlineError
          message="The entries of the project could not be loaded, so modules and variants show no numbers."
          onRetry={projectLists.onRetry}
          retrying={projectLists.retrying}
        />
      )}
      <ModulesEditor projectId={projectId} unit={unit} numbers={moduleNumbers} variants={hasVariants ? view?.items : undefined} entries={projectLists} />
      {/* A variant is a choice of modules, so the first step is a module */}
      {(hasModules || hasVariants) && (
        <VariantsEditor projectId={projectId} unit={unit} query={query} view={view} lists={lists} moduleNumbers={moduleNumbers} isProjectGone={isProjectGone} />
      )}
    </>
  );
}

interface ModulesEditorProps extends EditorProps {
  /** By the id of the module, `undefined` while the entries are not there */
  numbers: ReadonlyMap<string, ModuleNumbers> | undefined;
  /** `undefined` when there are none, or none are known */
  variants: readonly VariantItem[] | undefined;
  /** For the question before a delete, which needs the numbers */
  entries: ReturnType<typeof useProjectLists>;
}

function ModulesEditor({ projectId, unit, numbers, variants, entries }: ModulesEditorProps) {
  const toast = useToast();
  const headingId = useId();
  const { moduleQueue: queue } = useVariants();
  // The route loader fetched them, so this never suspends on the first render
  const { data: storedItems } = useSuspenseQuery(projectModulesQuery(projectId));

  const list = useTextListPage({ queue, rules: moduleRules, storedItems, detailFields });
  const { items, statuses, isProjectGone, adding } = list;
  const names = useSameWhileEqual(items.filter(({ id }) => !statusOf(statuses, id).isGone).map(({ id, text }) => ({ id, text })));
  const groups = useMemo(() => [draggableGroup({ id: listId, label: listLabel }, items, statuses)], [items, statuses]);

  /** `undefined` while the lists are not there */
  const numbersOf = (key: string) => numbers && (numbers.get(queue.idOf(key) ?? '') ?? noModuleNumbers);
  const variantCountOf = (key: string) => {
    const id = queue.idOf(key) ?? '';
    return variants?.filter(({ moduleIds }) => moduleIds.includes(id)).length;
  };

  const deletion = useModuleDeletion(projectId, { entriesOf: numbersOf, onDeleted: (key) => list.focusAfterLeaving(key) });
  const actions = useStableActions<ModuleRowActions>({
    ...list.handlers,
    onTextEmpty: () => toast.error({ title: 'A name is required', description: 'The previous name is back.' }),
    onDelete: (key) => {
      const module = items.find(({ id }) => id === key);
      if (module && !isProjectGone) {
        deletion.ask(module);
      }
    },
  });

  const renderRow = (module: ModuleItem) => {
    const key = module.id;
    const status = statusOf(statuses, key);
    const isOpen = list.isDetailsOpen(key);
    return (
      <ModuleRow key={key} module={module} names={names} unit={unit} numbers={numbersOf(key)} variantCount={variantCountOf(key)} status={status} actions={actions} detailsOpen={isOpen}>
        {isOpen && (
          <ModuleDetailsPanel
            module={module}
            {...list.detailsProps(module)}
            onStore={(text, version) => queue.describe(key, text, version)}
            onDraftChange={(text, version) => list.setDraft('description', module, text, version)}
            onColorChange={(color) => queue.recolor(key, color)}
            failure={status.descriptionFailure}
            actions={actions}
          />
        )}
      </ModuleRow>
    );
  };

  return (
    <>
      <div ref={list.listRef}>
        {items.length === 0 && !adding ? (
          <VariantsExplained onAddModule={() => list.startAdding(undefined)} />
        ) : (
          <section className={styles.Section} aria-labelledby={headingId}>
            <div className={styles.SectionBar}>
              <h3 id={headingId} className={styles.SectionHeading}>
                {listLabel}
              </h3>
              <Button size="sm" variant="secondary" iconStart={<Plus />} data-part="add" onClick={() => list.startAdding(undefined)}>
                Add module
              </Button>
            </div>
            <ModuleRows groups={groups} disabled={isProjectGone} onDraggingChange={list.holdView} onMove={({ id, afterId }) => queue.move(id, undefined, afterId)}>
              <SortableTree.Group
                id={listId}
                label={listLabel}
                heading={null}
                footer={
                  adding && (
                    <div data-new-text-row="">
                      <NewModuleRow key={adding.key} names={names.map(({ text }) => text)} {...list.newRowProps(adding)} />
                    </div>
                  )
                }
              >
                {items.length > 0 && items.map(renderRow)}
              </SortableTree.Group>
            </ModuleRows>
          </section>
        )}
      </div>
      {deletion.dialogProps && (
        <DeleteModuleDialog
          {...deletion.dialogProps}
          onRetryEntries={entries.state === 'failed' ? entries.onRetry : undefined}
          retryingEntries={entries.state === 'failed' && entries.retrying}
        />
      )}
    </>
  );
}

const newDraftId = 'new';

/** Where focus goes: to a part of a card, or to the cards around one that leaves */
type FocusRequest = { key: string; part: 'handle' | 'name' } | { removedKey: string; index: number };

const partSelectors = { handle: 'li button[aria-label^="Move "]', name: 'button[aria-label^="Edit "]' } as const;

interface VariantsEditorProps extends EditorProps {
  query: UseQueryResult;
  view: VariantsView | undefined;
  lists: ProjectLists | undefined;
  moduleNumbers: ReadonlyMap<string, ModuleNumbers> | undefined;
  isProjectGone: boolean;
}

/** The variants as cards, which choose modules and can be compared (FR-010) */
function VariantsEditor({ projectId, unit, query, view, lists, moduleNumbers, isProjectGone }: VariantsEditorProps) {
  const toast = useToast();
  const listRef = useRef<HTMLDivElement>(null);
  const { moduleQueue, variantQueue: queue } = useVariants();
  const { data: project } = useSuspenseQuery(projectQuery(projectId));
  const { view: modulesView } = useModulesView(projectId);
  const items = view?.items ?? noVariants;

  // Only stored modules can be ticked. One that is being added follows a moment later
  const modules = useSameWhileEqual(
    (modulesView?.items ?? []).flatMap(({ id: key, text, color }) => {
      const id = modulesView && statusOf(modulesView.statuses, key).isGone ? undefined : moduleQueue.idOf(key);
      return id === undefined ? [] : [{ id, text, color, effort: moduleNumbers && (moduleNumbers.get(id)?.effort ?? null) }];
    }),
  );
  const sharedEffort = useMemo(() => lists && sharedEffortOf(lists), [lists]);
  const warranty = project.warranty.percent;
  const basics = useMemo<CardBasics>(() => ({ modules, sharedEffort, unit, warranty }), [modules, sharedEffort, unit, warranty]);

  const lastNumbers = useRef<ReadonlyMap<string, VariantNumbers>>(noVariantNumbers);
  const numbers = useMemo(
    () =>
      lists
        ? (lastNumbers.current = keepEqual(new Map(items.map(({ id, moduleIds }) => [id, numbersOfVariant(moduleIds, lists, project)])), lastNumbers.current))
        : noVariantNumbers,
    [items, lists, project],
  );

  const [focusRequest, setFocusRequest] = useState<FocusRequest>();
  const [openName, setOpenName] = useState<{ id: string; sequence: number }>();
  const reveal = useQueueState(queue, (state) => state.reveal);
  const lastReveal = useRef(reveal?.sequence);
  useEffect(() => {
    if (!reveal || reveal.sequence === lastReveal.current) {
      return;
    }
    lastReveal.current = reveal.sequence;
    if (reveal.target === 'name') {
      setOpenName({ id: reveal.key, sequence: reveal.sequence });
    } else {
      setFocusRequest({ key: reveal.key, part: 'handle' });
    }
  }, [reveal]);

  // A card may appear or leave some renders later, so this runs after every render, and at most once per request
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const list = listRef.current;
    const cardOf = (key: string) => list?.querySelector(`[data-variant-card="${key}"]`)?.closest('li');
    if (!list || !focusRequest) {
      return;
    }
    let target: HTMLElement | null | undefined;
    if ('removedKey' in focusRequest) {
      if (cardOf(focusRequest.removedKey)) {
        return;
      }
      const handles = handlesIn(list);
      target = handles[focusRequest.index] ?? handles[focusRequest.index - 1] ?? list.querySelector<HTMLElement>('[data-part="add"]');
    } else {
      target = cardOf(focusRequest.key)?.querySelector<HTMLElement>(partSelectors[focusRequest.part]);
    }
    if (target) {
      setFocusRequest(undefined);
      target.focus();
    }
  });

  const focusAfterLeaving = (key: string) => setFocusRequest({ removedKey: key, index: items.findIndex(({ id }) => id === key) });
  const deletion = useVariantDeletion(projectId, focusAfterLeaving);
  const actions = useStableActions<VariantCardActions>({
    onRename: (key, name, version) => queue.rename(key, name, version),
    onNameDraft: (variant, text, version) => {
      queue.lastSeen.set(variant.id, variant);
      queue.setDraft(`name:${variant.id}`, text === undefined ? undefined : { kind: 'name', key: variant.id, text, baseVersion: version });
    },
    onTick: (key, moduleId, isTicked) => {
      if (!isProjectGone) {
        queue.include(key, moduleId, isTicked);
      }
    },
    onDuplicate: (key) => {
      if (!isProjectGone) {
        queue.duplicate(key);
      }
    },
    onDelete: (key) => {
      const variant = items.find(({ id }) => id === key);
      if (variant && !isProjectGone) {
        deletion.ask(variant);
      }
    },
    onRetry: (key, field) => {
      queue.retry(key, field);
      setFocusRequest({ key, part: 'name' });
    },
    onDiscard: (key, field) => {
      const { isNew, isGone } = variantStatusOf(view?.statuses ?? new Map(), key);
      if (isNew || isGone) {
        focusAfterLeaving(key);
      } else {
        setFocusRequest({ key, part: 'name' });
      }
      queue.discard(key, field);
    },
    onLoadLatest: (key, field) => {
      queue.loadLatest(key, field).then(
        () => setFocusRequest({ key, part: 'name' }),
        () => toast.error({ title: 'The latest version could not be loaded', description: 'Your text is still here. Try again.' }),
      );
    },
    onSaveAsNew: (key) => queue.saveAsNew(key),
  });

  return (
    <section className={styles.Section}>
      <div className={styles.SectionBar}>
        <h3 className={styles.SectionHeading}>
          Variants
        </h3>
      </div>
      {view ? (
        <div ref={listRef}>
          <VariantCards
            variants={items}
            basics={basics}
            numbers={numbers}
            statuses={view.statuses}
            openName={openName}
            actions={actions}
            disabled={isProjectGone}
            onMove={({ id, toIndex }) => queue.move(id, toIndex)}
          >
            <NewVariantCard
              names={items.filter(({ id }) => !variantStatusOf(view.statuses, id).isGone).map(({ name }) => name)}
              onAdd={(name) => queue.add(name)}
              onDraftChange={(text) => queue.setDraft(newDraftId, text === undefined ? undefined : { kind: 'new', key: newDraftId, text })}
            />
          </VariantCards>
        </div>
      ) : query.isError ? (
        <InlineError message="The variants could not be loaded." onRetry={() => void query.refetch()} retrying={query.isFetching} />
      ) : (
        <LoadingState label="Loading the variants…" />
      )}
      {deletion.dialogProps && <DeleteVariantDialog {...deletion.dialogProps} />}
    </section>
  );
}

const noVariants: readonly VariantItem[] = [];
const noVariantNumbers: ReadonlyMap<string, VariantNumbers> = new Map();
