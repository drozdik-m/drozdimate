import { api } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import type { ModuleItem } from '../variants/moduleItem';
import type { VariantItem } from '../variants/variantItem';
import { bodyOf, idempotencyHeader } from './requests';
import { toModule, toVariant } from './types';

// One function per change of the modules and variants. Only the queue calls them, because it keeps their order.
// Each takes the idempotency key of the action, which a repeat must send again with the same content.

export type DescribeModuleBody = components['schemas']['DescribeProjectModuleRequest'];
export type RecolorModuleBody = components['schemas']['RecolorProjectModuleRequest'];
export type MoveModuleBody = components['schemas']['MoveProjectModuleRequest'];

/** How many entries a module was shown with when its delete was confirmed */
export interface AgreedCounts {
  workItems: number;
  risks: number;
  boundaries: number;
}

const pathOf = (projectId: string, key: string, moduleId: string) => ({ path: { projectId, moduleId }, header: idempotencyHeader(key) });

/** `POST …/modules`: a new module after the last one. The server picks its color */
export async function sendAddModule(projectId: string, key: string, name: string): Promise<ModuleItem> {
  const result = await api.POST('/api/projects/{projectId}/modules', { params: { path: { projectId }, header: idempotencyHeader(key) }, body: { name } });
  return toModule(bodyOf(result));
}

/** `PUT …/modules/{moduleId}/name` */
export async function sendRenameModule(projectId: string, key: string, moduleId: string, name: string, version: string): Promise<ModuleItem> {
  const result = await api.PUT('/api/projects/{projectId}/modules/{moduleId}/name', { params: pathOf(projectId, key, moduleId), body: { name, version } });
  return toModule(bodyOf(result));
}

/** `PUT …/modules/{moduleId}/description` */
export async function sendDescribeModule(projectId: string, key: string, moduleId: string, body: DescribeModuleBody): Promise<ModuleItem> {
  return toModule(bodyOf(await api.PUT('/api/projects/{projectId}/modules/{moduleId}/description', { params: pathOf(projectId, key, moduleId), body })));
}

/** `PUT …/modules/{moduleId}/color` */
export async function sendRecolorModule(projectId: string, key: string, moduleId: string, body: RecolorModuleBody): Promise<ModuleItem> {
  return toModule(bodyOf(await api.PUT('/api/projects/{projectId}/modules/{moduleId}/color', { params: pathOf(projectId, key, moduleId), body })));
}

/** `PUT …/modules/{moduleId}/place`: next to a neighbor */
export async function sendMoveModule(projectId: string, key: string, moduleId: string, body: MoveModuleBody): Promise<void> {
  bodyOf(await api.PUT('/api/projects/{projectId}/modules/{moduleId}/place', { params: pathOf(projectId, key, moduleId), body }));
}

/** `DELETE …/modules/{moduleId}`: refused when more entries have it than agreed to */
export async function sendDeleteModule(projectId: string, key: string, moduleId: string, counts: AgreedCounts): Promise<void> {
  await api.DELETE('/api/projects/{projectId}/modules/{moduleId}', { params: { ...pathOf(projectId, key, moduleId), query: { ...counts } } });
}

const variantPathOf = (projectId: string, key: string, variantId: string) => ({ path: { projectId, variantId }, header: idempotencyHeader(key) });

/** `POST …/variants`: a new variant after the last one, without a module */
export async function sendAddVariant(projectId: string, key: string, name: string): Promise<VariantItem> {
  const result = await api.POST('/api/projects/{projectId}/variants', { params: { path: { projectId }, header: idempotencyHeader(key) }, body: { name } });
  return toVariant(bodyOf(result));
}

/** `PUT …/variants/{variantId}/name` */
export async function sendRenameVariant(projectId: string, key: string, variantId: string, name: string, version: string): Promise<VariantItem> {
  const result = await api.PUT('/api/projects/{projectId}/variants/{variantId}/name', { params: variantPathOf(projectId, key, variantId), body: { name, version } });
  return toVariant(bodyOf(result));
}

/** `PUT …/variants/{variantId}/modules/{moduleId}`: whether the variant contains the module afterwards */
export async function sendIncludeModule(projectId: string, key: string, variantId: string, moduleId: string, isIncluded: boolean): Promise<VariantItem> {
  const { path, header } = variantPathOf(projectId, key, variantId);
  const result = await api.PUT('/api/projects/{projectId}/variants/{variantId}/modules/{moduleId}', {
    params: { path: { ...path, moduleId }, header },
    body: { isIncluded },
  });
  return toVariant(bodyOf(result));
}

/** `PUT …/variants/{variantId}/place`: after another variant, or first */
export async function sendMoveVariant(projectId: string, key: string, variantId: string, afterVariantId: string | null): Promise<void> {
  bodyOf(await api.PUT('/api/projects/{projectId}/variants/{variantId}/place', { params: variantPathOf(projectId, key, variantId), body: { afterVariantId } }));
}

/** `POST …/variants/{variantId}/duplicate`: a copy after it, with the same modules */
export async function sendDuplicateVariant(projectId: string, key: string, variantId: string): Promise<VariantItem> {
  return toVariant(bodyOf(await api.POST('/api/projects/{projectId}/variants/{variantId}/duplicate', { params: variantPathOf(projectId, key, variantId) })));
}

/** `DELETE …/variants/{variantId}`. No work goes with it */
export async function sendDeleteVariant(projectId: string, key: string, variantId: string): Promise<void> {
  await api.DELETE('/api/projects/{projectId}/variants/{variantId}', { params: variantPathOf(projectId, key, variantId) });
}
