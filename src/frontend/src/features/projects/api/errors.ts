import { ApiError } from '@/lib/api/errors';

/** Someone saved the project after this page loaded it; the save was refused and nothing changed */
export function isProjectChanged(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'ProjectChanged';
}

/** The project is gone, or the person is no longer a member */
export function isProjectGone(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

/** An export was asked for a variant that the project does not have. An address can hold any text, and one that is no id is refused with 400 as well */
export function isVariantGone(error: unknown, variantId: string | null): boolean {
  return variantId !== null && error instanceof ApiError && error.status === 400;
}

/** Someone changed the estimation settings after this page loaded them; nothing was stored */
export function isEstimationSettingsChanged(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'EstimationSettingsChanged';
}

/** Someone changed the warranty after this page loaded it; nothing was stored */
export function isWarrantyChanged(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'ProjectWarrantyChanged';
}

/** The area holds more work items than the person agreed to delete with it; nothing was deleted */
export function hasMoreWorkItems(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'ProjectAreaWorkItemsChanged';
}

/** Someone changed the area, or the area list, after this page loaded it; nothing was stored */
export function isProjectAreaChanged(error: unknown): boolean {
  return error instanceof ApiError && (error.code === 'ProjectAreaChanged' || error.code === 'ProjectAreasChanged');
}

/** Someone changed the texts of the document after this page loaded them; nothing was stored or deleted */
export function isProjectDocumentChanged(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'ProjectDocumentChanged';
}

/** What to tell the person when `isProjectBusy` */
export const projectBusyMessage = 'Others are changing this project right now. Nothing was changed, please try again.';

/** Others kept changing the project while the server tried; nothing was changed and another try can work */
export function isProjectBusy(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'ProjectBusy';
}

/** The project already has as many documents as it can; nothing was added */
export function isProjectDocumentLimitReached(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'ProjectDocumentLimitReached';
}
