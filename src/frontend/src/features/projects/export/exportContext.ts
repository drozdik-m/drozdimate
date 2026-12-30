import { createContext, use } from 'react';
import type { ExportChoice, ExportPreset } from './exportChoice';
import type { ExportPartId } from './exportParts';

/** "Export PDF" was pressed, and the report has not printed yet */
export interface PrintRequest {
  /** Whether all changes of the member were stored before the report was loaded */
  isEverythingStored: boolean;
}

export interface ExportState {
  choice: ExportChoice;
  choosePreset: (preset: ExportPreset) => void;
  changeTick: (id: ExportPartId, isTicked: boolean) => void;
  note: string;
  setNote: (note: string) => void;
  printRequest?: PrintRequest;
  /** `undefined` once the report has taken it, so nothing prints again after a reload or in the history */
  setPrintRequest: (request: PrintRequest | undefined) => void;
}

export const ExportContext = createContext<ExportState | null>(null);

/** What the member chose to export during this visit; only inside `ExportProvider` */
export function useExport(): ExportState {
  const state = use(ExportContext);
  if (!state) {
    throw new Error('An export needs an ExportProvider above it.');
  }
  return state;
}
