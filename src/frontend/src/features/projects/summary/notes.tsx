import type { ReactNode } from 'react';
import { Prose } from '@/components/ui/Prose';
import { formatNumber, formatPercent, withUnit } from '@/lib/numbers';
import { SectionLink } from '../components/SectionLink';
import { SettingsLink, type SettingsLinkProps } from '../components/SettingsLink';
import { expectedText, settingsText, type SettingsInUse } from '../estimation/effort';
import { bitOffPoints, onTargetPoints, riskEffortPercent, workItemGapPercent } from '../limits';
import { riskImpacts, riskLikelihoods, type RiskScaleStep } from '../risks/riskScales';
import { effortIn, effortWithUnit, rangeWithUnit, type EffortUnit } from './effortUnit';
import type { FinalNumber, RiskCase, RiskRangeSummary, StandoutRisk, Standouts, StandoutWorkItem } from './projectSummary';
import { wordFor } from './words';

// The exact notes of specs/015-project-summary/summary-texts.md, opened from the (i) icons of the Summary (FR-029 to FR-031).
// They are approved word for word, so change them there first: notes.test.tsx compares both.
// A limit in a note comes from the constant that the rule uses

interface NoteProps {
  projectId: string;
}

interface NumberNoteProps extends NoteProps {
  unit: EffortUnit;
}

const settingsLink = (projectId: string, to: SettingsLinkProps['to']) => (
  <p>
    <SettingsLink projectId={projectId} to={to} />
  </p>
);

export interface WithoutWarrantyNoteProps extends NumberNoteProps {
  final: FinalNumber;
  leafCount: number;
  missingCount: number;
  settings: SettingsInUse;
}

export function WithoutWarrantyNote({ projectId, unit, final, leafCount, missingCount, settings }: WithoutWarrantyNoteProps) {
  const { rangeConfidence } = settings;
  return (
    <Prose size="sm">
      <p>The expected effort of the project: the average effort, if the estimates are right.</p>
      <p>
        <code>Sum of the expected efforts of all estimated work items = {effortWithUnit(unit, final.expected)}</code>
      </p>
      <ul>
        {missingCount > 0 && (
          <li>
            {formatNumber(missingCount)} of {formatNumber(leafCount)} work {wordFor(leafCount, 'item', 'items')} {wordFor(missingCount, 'has', 'have')} no estimate.{' '}
            {wordFor(missingCount, 'It is', 'They are')} missing from this number.
          </li>
        )}
        <li>Risks are not included.</li>
        <li>
          The range {rangeWithUnit(unit, final.expected, final)} should hold the real effort in {formatNumber(rangeConfidence)} of 100 such projects.
        </li>
        <li>
          Settings in use: {settingsText(settings)}
        </li>
      </ul>
      {settingsLink(projectId, 'estimation')}
      {settingsLink(projectId, 'calculation')}
    </Prose>
  );
}

export interface WithWarrantyNoteProps extends NumberNoteProps {
  withoutWarranty: FinalNumber;
  withWarranty: FinalNumber;
  /** In whole percent */
  warranty: number;
}

export function WithWarrantyNote({ projectId, unit, withoutWarranty, withWarranty, warranty }: WithWarrantyNoteProps) {
  return (
    <Prose size="sm">
      <p>The effort without warranty, plus {formatPercent(warranty)} for fixing defects free of charge after delivery.</p>
      <p>
        <code>
          {effortIn(unit, withoutWarranty.expected)} × (1 + {formatPercent(warranty)}) = {effortWithUnit(unit, withWarranty.expected)}
        </code>
      </p>
      <ul>
        <li>Both ends of the range grow by the same percentage.</li>
        <li>Risks are not included.</li>
      </ul>
      {settingsLink(projectId, 'warranty')}
    </Prose>
  );
}

export interface RiskRangeNoteProps extends NumberNoteProps {
  /** Left out while it is not known */
  range?: RiskRangeSummary;
}

export function RiskRangeNote({ projectId, unit, range }: RiskRangeNoteProps) {
  const resultOf = (kind: RiskCase['kind']) => {
    const found = range?.cases.find((riskCase) => riskCase.kind === kind);
    return found ? ` = ${effortWithUnit(unit, found.extraEffort)}` : '';
  };

  return (
    <Prose size="sm">
      <p>How much more effort it could be because of risks. It is not added to the final numbers.</p>
      <ul>
        <li>
          <strong>No risk</strong>: nothing is added.
        </li>
        <li>
          <strong>On average</strong>: the risk reserve, <code>sum of (likelihood × impact){resultOf('onAverage')}</code>.
        </li>
        <li>
          <strong>Every risk</strong>: <code>sum of all impacts{resultOf('allHappen')}</code>. All of them at once is very unlikely.
        </li>
        {range && range.notRatedCount > 0 && (
          <li>
            {formatNumber(range.notRatedCount)} of {formatNumber(range.riskCount)} {wordFor(range.riskCount, 'risk', 'risks')}{' '}
            {wordFor(range.notRatedCount, 'is not rated and does', 'are not rated and do')} not count.
          </li>
        )}
        <li>A response lowers these numbers only after you lower the rating of the risk.</li>
        <li>The warranty is a percentage of the estimate, so it does not grow with the risks.</li>
      </ul>
      {settingsLink(projectId, 'risks')}
    </Prose>
  );
}

/** Everything the list of to-dos checks, also what does not apply now */
export const TodoNote = () => (
  <Prose size="sm">
    <p>This list checks the project for things that are missing or look odd. It shows only what applies:</p>
    <p>
      <strong>Numbers are incomplete</strong>
    </p>
    <ul>
      <li>Work items without an estimate</li>
      <li>Areas with a target above 0 % but no work items</li>
      <li>Risks that are not rated</li>
    </ul>
    <p>
      <strong>Worth a check</strong>
    </p>
    <ul>
      <li>Targets of the areas that do not total 100 %</li>
      <li>Areas more than {formatNumber(bitOffPoints)} points off their target</li>
      <li>Work items that could blow up</li>
      <li>Medium and High risks without a response</li>
      <li>No risks at all</li>
      <li>Assumptions nobody has confirmed yet</li>
      <li>Boundaries with an outdated source</li>
      <li>No exclusions at all</li>
    </ul>
  </Prose>
);

export type TableNoteTopic = 'min' | 'mostLikely' | 'max' | 'average' | 'expected' | 'share' | 'warranty';

export interface TableNoteProps extends NoteProps {
  of: TableNoteTopic;
  /** In whole percent */
  warranty: number;
}

const ownChoice = <p>These limits are our choice, not a standard. They are the same in every project.</p>;

/** The text about a column of the table by area or about its warranty row. Content for `Prose` */
export function TableText({ of, projectId, warranty }: TableNoteProps): ReactNode {
  switch (of) {
    case 'min':
      return (
        <p>
          The effort if everything goes well: the sum of all optimistic numbers. All going well at once is unlikely, so this is not the lower end of the range.
        </p>
      );
    case 'mostLikely':
      return (
        <p>The sum of all most likely numbers. The real effort is usually higher, because work can overrun by more than it can finish early.</p>
      );
    case 'max':
      return (
        <p>
          The effort if most things go wrong: the sum of all pessimistic numbers. All going wrong at once is unlikely, so this is not the upper end of the range.
        </p>
      );
    case 'average':
      return (
        <>
          <p>
            <code>(Min + Most likely + Max) ÷ 3</code>
          </p>
          <p>For comparison only. Nothing else is calculated from it.</p>
        </>
      );
    case 'expected':
      return (
        <>
          <p>The effort to plan with. The final numbers are calculated from it.</p>
          <p>
            <code>(Min + 4 × Most likely + Max) ÷ 6</code>
          </p>
          <p>The most likely number counts four times, because it is the best guess of the three.</p>
          {settingsLink(projectId, 'calculation')}
        </>
      );
    case 'share':
      return (
        <>
          <p>How much of the project the area takes, compared with its target in Areas.</p>
          <p>
            <code>Expected effort of the area ÷ expected effort of all areas</code>, without the warranty
          </p>
          <p>The bar shows the share of the area, and the mark on it the target.</p>
          <ul>
            <li>
              <strong>On target</strong>: up to {formatNumber(onTargetPoints)} points off
            </li>
            <li>
              <strong>A bit off</strong>: more than {formatNumber(onTargetPoints)}, up to {formatNumber(bitOffPoints)} points
            </li>
            <li>
              <strong>Far off</strong>: more than {formatNumber(bitOffPoints)} points
            </li>
            <li>Points are the plain difference: 20.4 % with a target of 8 % is 12.4 points over.</li>
            <li>An area is not judged when nothing in it is estimated, or when the targets do not total 100 %.</li>
            <li>While estimates are missing, the shares can still shift.</li>
          </ul>
          {ownChoice}
          <p>
            <SectionLink projectId={projectId} to="areas" />
          </p>
        </>
      );
    case 'warranty':
      return (
        <>
          <p>{formatPercent(warranty)} of the total without warranty, in every column.</p>
          {settingsLink(projectId, 'warranty')}
        </>
      );
  }
}

export const TableNote = (props: TableNoteProps) => (
  <Prose size="sm">
    <TableText {...props} />
  </Prose>
);

const nothingCan = 'Nothing can stand out until the project has an expected effort.';

export interface StandoutWorkItemsNoteProps {
  unit: EffortUnit;
  /** Left out while they are not known */
  standouts?: Standouts<StandoutWorkItem>;
}

export function StandoutWorkItemsNote({ unit, standouts }: StandoutWorkItemsNoteProps) {
  const { limit = null, checkedCount = 0, entries = [] } = standouts ?? {};
  return (
    <Prose size="sm">
      <p>
        Work items whose estimate is so wide that it can move the whole project. The gap is the pessimistic minus the optimistic number. An item stands out when
        both are true:
      </p>
      <ul>
        <li>
          The gap is at least {formatPercent(workItemGapPercent)} of the project&apos;s expected effort
          {limit !== null && (
            <>
              : <strong>{effortWithUnit(unit, limit)}</strong> here
            </>
          )}
          . Smaller ones hardly change the total.
        </li>
        <li>The gap is at least as large as the item&apos;s own expected effort. Otherwise the item is only large, not uncertain.</li>
      </ul>
      <p>
        {limit === null
          ? nothingCan
          : `${formatNumber(entries.length)} of ${formatNumber(checkedCount)} estimated work ${wordFor(checkedCount, 'item', 'items')} ${wordFor(entries.length, 'stands', 'stand')} out.`}{' '}
        The list starts with the five widest gaps. Items without an estimate cannot be checked.
      </p>
      {ownChoice}
    </Prose>
  );
}

export interface StandoutRisksNoteProps extends NumberNoteProps {
  /** Left out while they are not known */
  standouts?: Standouts<StandoutRisk>;
}

export function StandoutRisksNote({ projectId, unit, standouts }: StandoutRisksNoteProps) {
  const { limit = null, checkedCount = 0, entries = [] } = standouts ?? {};
  return (
    <Prose size="sm">
      <p>
        Risks that cost the most on average. A risk stands out when its expected extra effort is at least {formatPercent(riskEffortPercent)} of the project&apos;s expected effort
        {limit !== null && (
          <>
            : <strong>{effortWithUnit(unit, limit)}</strong> here
          </>
        )}
        .
      </p>
      <p>
        <code>Expected extra effort = likelihood × impact</code>
      </p>
      <p>
        {limit === null
          ? nothingCan
          : `${formatNumber(entries.length)} of ${formatNumber(checkedCount)} rated ${wordFor(checkedCount, 'risk', 'risks')} ${wordFor(entries.length, 'stands', 'stand')} out.`}{' '}
        The list starts with the five highest. Risks that are not rated cannot be checked.
      </p>
      <p>The limit is our choice, not a standard. It is the same in every project.</p>
      {settingsLink(projectId, 'risks')}
    </Prose>
  );
}

export interface MatrixNoteProps extends NoteProps {
  notRatedCount: number;
}

export function MatrixNote({ projectId, notRatedCount }: MatrixNoteProps) {
  return (
    <Prose size="sm">
      <p>Each dot is one risk, and a + means more than five. Each risk stands in the cell picked for it in Risks.</p>
      <ul>
        <li>
          The level and its color follow from the cell alone: likelihood × impact is less than 1 % for Low, 1 to 3 % for Medium, more than 3 % for High.
        </li>
        <li>An impact entered in MH changes the expected extra effort, but not the cell.</li>
        {notRatedCount > 0 && (
          <li>
            {formatNumber(notRatedCount)} {wordFor(notRatedCount, 'risk is not rated, so it has', 'risks are not rated, so they have')} no dot.
          </li>
        )}
      </ul>
      <p>Likelihood, during this project:</p>
      <Steps steps={riskLikelihoods} />
      <p>Impact, as a share of the expected effort:</p>
      <Steps steps={riskImpacts} />
      {settingsLink(projectId, 'risks')}
    </Prose>
  );
}

const Steps = ({ steps }: { steps: readonly RiskScaleStep<string>[] }) => (
  <ul>
    {steps.map(({ value, name, percent, explanation }) => (
      <li key={value}>
        <strong>
          {name}, {formatPercent(percent)}
        </strong>
        : {explanation}
      </li>
    ))}
  </ul>
);

export interface ReservePointProps {
  unit: EffortUnit;
  reserve: number;
  projectEffort: number;
  /** In percent */
  share: number;
}

/** The point that the note about the risk reserve gets on this page */
export const ReservePoint = ({ unit, reserve, projectEffort, share }: ReservePointProps) => (
  <>
    Here it is {effortIn(unit, reserve)} ÷ {effortIn(unit, projectEffort)} = {withUnit(expectedText(share), '%')} of the expected effort.
  </>
);
