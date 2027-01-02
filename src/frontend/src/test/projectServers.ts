import { http, HttpResponse } from 'msw/http';
import type { Boundary, Risk, WorkItem } from '@/features/projects/api';
import { emptyExport } from '@/features/projects/export/exportSamples';
import { modulesOfWorkItems } from '@/features/projects/variants/entryModules';
import type { ModuleItem } from '@/features/projects/variants/moduleItem';
import { contentOf } from '@/features/projects/variants/variantContent';
import type { VariantItem } from '@/features/projects/variants/variantItem';
import type { components } from '@/lib/api/schema';
import { boundariesServer } from './boundariesServer';
import { currentUser, defaultEstimationModel, defaultWarrantyModel, noDocuments, problem, projectList, server } from './msw';
import { risksServer } from './risksServer';
import { variantsServer } from './variantsServer';
import { workItem, workItemsServer } from './workItemsServer';

export const projectId = '0193f0b6-0000-7000-8000-000000000001';
export const areaId = '0193f0d0-0000-7000-8000-0000000000a1';
const project: components['schemas']['ProjectModel'] = { id: projectId, name: 'Shop', version: 'v1', estimation: defaultEstimationModel, ...defaultWarrantyModel };

export interface ProjectContent {
  modules?: readonly ModuleItem[];
  variants?: readonly VariantItem[];
  workItems?: readonly WorkItem[];
  risks?: readonly Risk[];
  boundaries?: readonly Boundary[];
}

/** The project "Shop" with the area "Development", whose lists know each other as on the server: links, modules, and what a delete does to both */
export function projectServers({ modules = [], variants = [], workItems = [], risks = [], boundaries = [] }: ProjectContent = {}) {
  const servers: {
    variants?: ReturnType<typeof variantsServer>;
    workItems?: ReturnType<typeof workItemsServer>;
    risks?: ReturnType<typeof risksServer>;
    boundaries?: ReturnType<typeof boundariesServer>;
  } = {};
  const variantsFake = (servers.variants = variantsServer(modules, () => servers, variants));
  const risksFake = (servers.risks = risksServer(risks, {
    workItemIds: () => servers.workItems?.state.items.map(({ id }) => id) ?? [],
    boundaryIds: () => servers.boundaries?.state.items.map(({ id }) => id) ?? [],
    moduleIds: variantsFake.moduleIds,
    hasModule: (workItemId) => modulesOfWorkItems(servers.workItems?.state.items ?? []).has(workItemId),
  }));
  const workItemsFake = (servers.workItems = workItemsServer(workItems, risksFake, variantsFake.moduleIds));
  const boundariesFake = (servers.boundaries = boundariesServer(boundaries, undefined, risksFake, variantsFake.moduleIds));
  const api = {
    projectStatus: 200,
    /** The variants that an export was asked for, `null` for all work */
    exported: [] as (string | null)[],
  };

  /** The boundaries and the modules of an export. Its numbers are tested with the answer of the server, see `testProject` */
  function exportOf(variantId: string | null) {
    const { modules, variants } = variantsFake.state;
    const variant = variants.find(({ id }) => id === variantId);
    if (variantId !== null && !variant) {
      return problem(400, { code: 'ExportVariantNotFound' });
    }
    const content = contentOf(variant?.moduleIds, { workItems: [], risks: [], boundaries: boundariesFake.state.items });
    return HttpResponse.json({
      ...emptyExport,
      areaShareTotal: 100,
      hasCompleteAreaShares: true,
      estimatedLeafCount: 0,
      riskTotals: { effort: 0, share: null, lowCount: 0, mediumCount: 0, highCount: 0, notRatedCount: 0, withoutImpactCount: 0 },
      name: project.name,
      variant: variant ? { id: variant.id, name: variant.name } : null,
      leftOutModules: variant ? modules.filter(({ id }) => !variant.moduleIds.includes(id)).map(({ text, description }) => ({ name: text, description })) : [],
      boundaries: content.boundaries.map(({ id, type, text, description, sourceDocumentId }) => ({ id, type, text, description, sourceDocumentId })),
    });
  }

  server.use(
    currentUser(),
    projectList(),
    noDocuments(),
    http.get('*/api/projects/:id', () => (api.projectStatus === 200 ? HttpResponse.json(project) : problem(api.projectStatus))),
    http.get('*/api/projects/:id/export', ({ request }) => {
      const variantId = new URL(request.url).searchParams.get('variantId');
      api.exported.push(variantId);
      return exportOf(variantId);
    }),
    http.get('*/api/projects/:id/areas', () =>
      HttpResponse.json({
        version: 'list-v1',
        shareTotal: 100,
        sharesComplete: true,
        items: [{ id: areaId, name: 'Development', description: '', targetWorkloadShare: 100, position: 1, version: 'a1' }],
      }),
    ),
    ...workItemsFake.handlers,
    ...risksFake.handlers,
    ...boundariesFake.handlers,
    ...variantsFake.handlers,
  );
  return { api, variants: variantsFake, workItems: workItemsFake, risks: risksFake, boundaries: boundariesFake };
}

type Estimate = readonly [optimistic: number, mostLikely: number, pessimistic: number];

/** A work item of "Development" with an estimate and an own module */
export const estimated = (name: string, parent: WorkItem | null, estimate: Estimate | null, module?: ModuleItem): WorkItem => ({
  ...workItem(name, areaId, parent?.id ?? null),
  estimate: estimate && { optimistic: estimate[0], mostLikely: estimate[1], pessimistic: estimate[2] },
  moduleId: module?.id ?? null,
});
