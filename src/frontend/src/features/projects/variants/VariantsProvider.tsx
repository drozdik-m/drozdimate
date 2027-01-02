import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { isProjectGone, projectModulesQuery, projectVariantsQuery } from '../api';
import { useBoundaryQueue } from '../boundaries/boundariesContext';
import type { ModuleLookup } from '../changes/changeQueue';
import { useQueueLifecycle, useQueueNotices } from '../changes/useQueueLifecycle';
import { UnsavedChangesDialog } from '../components/UnsavedChangesDialog';
import { useRiskQueue } from '../risks/risksContext';
import { useWorkItemQueue } from '../workItems/workItemsContext';
import { readChoice, storeChoice, type VariantChoice } from './chosenVariant';
import { ModuleQueue } from './moduleQueue';
import { VariantQueue } from './variantQueue';
import { VariantsContext, type Variants } from './variantsContext';

export interface VariantsProviderProps {
  projectId: string;
  children: ReactNode;
}

/**
 * Owns the changes of a project's modules and variants for the whole visit, so changes on their way survive switching sections.
 * It also holds the variant that the sections show, and tells the lists of entries about the modules, so it stands inside of their providers. Key it by project.
 */
export function VariantsProvider({ projectId, children }: VariantsProviderProps) {
  const queryClient = useQueryClient();
  const notify = useQueueNotices();
  const workItemQueue = useWorkItemQueue();
  const riskQueue = useRiskQueue();
  const boundaryQueue = useBoundaryQueue();

  const [moduleQueue] = useState(() => {
    const query = projectModulesQuery(projectId);
    return new ModuleQueue({
      projectId,
      read: () => queryClient.getQueryData(query.queryKey) ?? [],
      write: (modules) => queryClient.setQueryData(query.queryKey, modules),
      refetch: () => queryClient.fetchQuery({ ...query, staleTime: 0 }),
      cancelRefetch: () => queryClient.cancelQueries({ queryKey: query.queryKey }),
      notify,
    });
  });
  const [variantQueue] = useState(() => {
    const query = projectVariantsQuery(projectId);
    return new VariantQueue({
      projectId,
      read: () => queryClient.getQueryData(query.queryKey) ?? [],
      write: (variants) => queryClient.setQueryData(query.queryKey, variants),
      refetch: () => queryClient.fetchQuery({ ...query, staleTime: 0 }),
      cancelRefetch: () => queryClient.cancelQueries({ queryKey: query.queryKey }),
      notify,
    });
  });

  useEffect(() => {
    const modules: ModuleLookup = {
      nameOf: (moduleId) => moduleQueue.view().items.find(({ id }) => id === moduleQueue.keyOf(moduleId))?.text,
      reload: () => void queryClient.invalidateQueries({ queryKey: projectModulesQuery(projectId).queryKey }),
    };
    workItemQueue.modules = modules;
    riskQueue.modules = modules;
    boundaryQueue.modules = modules;
    variantQueue.modules = modules;
  }, [moduleQueue, variantQueue, workItemQueue, riskQueue, boundaryQueue, queryClient, projectId]);

  // Only watches the lists the sections load, and keeps them while another section is open
  const modules = useQuery({ ...projectModulesQuery(projectId), enabled: false });
  useEffect(() => {
    if (modules.data) {
      moduleQueue.reconcile();
    }
  }, [moduleQueue, modules.data]);
  const variants = useQuery({ ...projectVariantsQuery(projectId), enabled: false });
  useEffect(() => {
    if (variants.data) {
      variantQueue.reconcile();
    }
  }, [variantQueue, variants.data]);

  const leavingModules = useQueueLifecycle(moduleQueue, { projectId, section: 'variants', isProjectGone: isProjectGone(modules.error) });
  const leavingVariants = useQueueLifecycle(variantQueue, { projectId, section: 'variants', isProjectGone: isProjectGone(variants.error) });

  const [choice, setChoice] = useState<VariantChoice>(() => readChoice(projectId));
  const choose = useCallback(
    (key: string | null) => {
      setChoice(key);
      // The next visit knows a variant by its id. Leaving "Variants" waits until a new one has it
      storeChoice(projectId, key && (variantQueue.idOf(key) ?? key));
    },
    [projectId, variantQueue],
  );
  const value = useMemo<Variants>(() => ({ moduleQueue, variantQueue, choice, choose }), [moduleQueue, variantQueue, choice, choose]);

  return (
    <VariantsContext value={value}>
      {children}
      <UnsavedChangesDialog {...leavingModules} />
      <UnsavedChangesDialog {...leavingVariants} />
    </VariantsContext>
  );
}
