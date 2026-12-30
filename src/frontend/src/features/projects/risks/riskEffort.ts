import { formatNumber, roundHalfUp, withUnit } from '@/lib/numbers';
import type { Risk } from '../api';
import { inUnit, unitNames, type EffortUnit } from '../summary/effortUnit';
import { impactOf, likelihoodOf } from './riskScales';

/** An impact from the matrix, given in man-hours, such as "253 MH": a share of an estimate is not worth more digits */
export function matrixImpactText(effort: number, unit: EffortUnit): string {
  const value = inUnit(effort, unit);
  const oneDecimal = roundHalfUp(value, 1);
  const text = oneDecimal < 10 ? formatNumber(oneDecimal, 1) : formatNumber(roundHalfUp(value, 0));
  return withUnit(text, unitNames[unit]);
}

/** The same in a sentence or where nothing else says that it is rounded, such as "about 253 MH" */
export const aboutText = (effort: number): string => `about ${matrixImpactText(effort, 'mh')}`;

/** The effort to keep aside for risks, and how many of them do not count (FR-014) */
export interface RiskReserve {
  /** In man-hours, `null` when no risk counts */
  effort: number | null;
  riskCount: number;
  notRatedCount: number;
  /** Rated, but without an impact in man-hours, because nothing in the project is estimated */
  withoutImpactCount: number;
}

/** What a risk would cost, in man-hours. `null` where it is not known */
export interface RiskEffort {
  /** If it happens */
  impact: number | null;
  /** Weighted by its likelihood */
  expected: number | null;
}

/** Without `projectEffort`, a risk has only the impact a person entered (FR-013) */
export function effortOfRisk({ rating, impactMh }: Pick<Risk, 'rating' | 'impactMh'>, projectEffort: number | null | undefined): RiskEffort {
  const share = rating && typeof projectEffort === 'number' ? (projectEffort * impactOf(rating.impact).percent) / 100 : null;
  const impact = impactMh ?? share;
  return { impact, expected: rating && impact !== null ? (impact * likelihoodOf(rating.likelihood).percent) / 100 : null };
}

/** Adds up exact numbers, so the reserve can differ from the sum of the rounded ones on the rows */
export function reserveOf(risks: readonly Risk[], projectEffort: number | null): RiskReserve {
  const rated = risks.filter(({ rating }) => rating !== null);
  const counted = rated.map((risk) => effortOfRisk(risk, projectEffort).expected).filter((expected) => expected !== null);
  return {
    effort: counted.length === 0 ? null : counted.reduce((sum, expected) => sum + expected, 0),
    riskCount: risks.length,
    notRatedCount: risks.length - rated.length,
    withoutImpactCount: rated.length - counted.length,
  };
}
