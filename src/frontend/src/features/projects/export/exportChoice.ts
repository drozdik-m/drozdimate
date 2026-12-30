import { exportParts, presetParts, type ExportPartId, type ExportPresetId } from './exportParts';

export type ExportPreset = ExportPresetId | 'custom';

/** What a member chose to export (017 FR-005 to FR-007). It lives as long as the visit of the project */
export interface ExportChoice {
  preset: ExportPreset;
  ticks: ReadonlySet<ExportPartId>;
  /** The last ticks the member set one by one. Missing until they change one */
  ownTicks?: ReadonlySet<ExportPartId>;
}

export const firstChoice: ExportChoice = { preset: 'client', ticks: presetParts.client };

/** Custom brings back the member's own ticks. Without any, the ticks stay */
export function choosePreset(choice: ExportChoice, preset: ExportPreset): ExportChoice {
  return { ...choice, preset, ticks: preset === 'custom' ? (choice.ownTicks ?? choice.ticks) : presetParts[preset] };
}

/** A part takes its detail with it when it goes, but does not bring it back. A detail alone cannot be ticked */
export function changeTick(choice: ExportChoice, id: ExportPartId, isTicked: boolean): ExportChoice {
  if (isTicked && !canBeTicked(choice.ticks, id)) {
    return choice;
  }
  const ticks = new Set(choice.ticks);
  if (isTicked) {
    ticks.add(id);
  } else {
    exportParts.filter((part) => part.id === id || part.detailOf === id).forEach((part) => ticks.delete(part.id));
  }
  return { preset: 'custom', ticks, ownTicks: ticks };
}

export function canBeTicked(ticks: ReadonlySet<ExportPartId>, id: ExportPartId): boolean {
  const { detailOf } = exportParts.find((part) => part.id === id) ?? {};
  return detailOf === undefined || ticks.has(detailOf);
}
