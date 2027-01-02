import { Link as RouterLink } from '@tanstack/react-router';
import { memo, type ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Link } from '@/components/ui/Link';
import { cx } from '@/lib/cx';
import { withUnit } from '@/lib/numbers';
import type { Risk } from '../api';
import { effortText, expectedText } from '../estimation/effort';
import type { RiskField, RiskStatus } from '../risks/pendingRisks';
import { levelOf, riskLevelNames, riskResponses } from '../risks/riskScales';
import { riskTextSchema } from '../schemas';
import { projectSections } from '../sections';
import { shortText } from '../textList/shortText';
import type { RowModule } from './ModuleChip';
import styles from './RiskRow.module.scss';
import { TextRow, TextRowModule, type TextRowActions, type TextRowKind } from './TextRow';

export type RiskRowActions = TextRowActions<Risk, RiskField>;

/** An entry a risk is linked to. Its name is `undefined` until it is known */
export interface RiskLinkTarget {
  id: string;
  name: string | undefined;
}

export interface RiskRowProps {
  risk: Risk;
  projectId: string;
  /** The expected extra effort in man-hours, `null` when it is not known */
  effort: number | null;
  /** Pass the same object while the entry and its name stay the same */
  workItem: RiskLinkTarget | undefined;
  boundary: RiskLinkTarget | undefined;
  /** The module of the risk, `null` for none. Missing in a project without modules, whose rows have no place for one. Pass the same object while nothing in it changes */
  module?: RowModule | null;
  /** Several entries are being assigned: the row is one button for that, instead of its controls. Only in a project with modules */
  assigning?: boolean;
  /** The name of the chosen variant when it does not contain the risk, which is then dimmed */
  outsideOf?: string;
  status: RiskStatus;
  actions: RiskRowActions;
  /** The text is open because the page asked for it, as after a duplicate */
  textOpen?: boolean;
  /** The details are open below the row */
  detailsOpen: boolean;
  /** Below the row, such as the open details */
  children?: ReactNode;
}

const kind: TextRowKind<RiskField> = {
  noun: 'risk',
  plural: 'risks',
  schema: riskTextSchema,
  fields: ['text', 'description', 'impactMh', 'responseNote'],
};

/** One risk, with its level, expected extra effort, response and links (R-16) */
export const RiskRow = memo(function RiskRow({ risk, projectId, effort, workItem, boundary, module, ...row }: RiskRowProps) {
  const level = risk.rating && levelOf(risk.rating);
  const { impactMhFailure, responseNoteFailure, textFailure, descriptionFailure } = row.status;

  return (
    <TextRow<Risk, RiskField>
      {...row}
      item={risk}
      kind={kind}
      className={cx(styles.Row, module !== undefined && styles.withModules)}
      hasModules={module !== undefined}
      columns={
        <>
          <div className={styles.Values}>
            {module !== undefined && <TextRowModule id={risk.id} text={risk.text} module={module} onModule={row.actions.onModule} />}
            <span className={styles.Level} data-part="level">
              {level === null ? (
                <Badge tone="muted">Not rated</Badge>
              ) : (
                <Badge tone={level}>
                  <span className={styles.SrOnly}>Level: </span>
                  {riskLevelNames[level]}
                </Badge>
              )}
            </span>
            <span className={styles.Effort} data-part="effort">
              <span className={styles.SrOnly}>Expected extra effort: </span>
              {effort === null ? (
                <>
                  <span aria-hidden="true">–</span>
                  <span className={styles.SrOnly}>not known</span>
                </>
              ) : (
                withUnit(expectedText(effort), 'MH')
              )}
            </span>
            {risk.response && (
              <span className={styles.Response} data-part="response">
                <span className={styles.SrOnly}>Response: </span>
                {riskResponses.find(({ value }) => value === risk.response)?.name}
              </span>
            )}
          </div>
          {(workItem || boundary) && (
            <div className={styles.Links} data-part="links">
              {workItem && <EntryLink kind="workItem" target={workItem} projectId={projectId} />}
              {boundary && <EntryLink kind="boundary" target={boundary} projectId={projectId} />}
            </div>
          )}
        </>
      }
      goneMessage={(textFailure ?? descriptionFailure ?? impactMhFailure ?? responseNoteFailure)?.message}
      goneDetails={
        <>
          {impactMhFailure && <p className={styles.GoneValue}>Impact: {risk.impactMh === null ? 'none' : withUnit(effortText(risk.impactMh), 'MH')}</p>}
          {responseNoteFailure && <p className={styles.GoneValue}>{risk.responseNote}</p>}
        </>
      }
    />
  );
});

/** Leads to the linked entry in its own section, which scrolls to it */
function EntryLink({ kind: entry, target: { id, name }, projectId }: { kind: 'workItem' | 'boundary'; target: RiskLinkTarget; projectId: string }) {
  const isWorkItem = entry === 'workItem';
  const { icon: Icon } = isWorkItem ? projectSections.workItems : projectSections.boundaries;
  const words = isWorkItem ? 'work item' : 'boundary';
  const page = isWorkItem ? 'work-items' : 'boundaries';
  const hash = `${isWorkItem ? 'item' : 'boundary'}-${id}`;

  return (
    <Link
      href={`/projects/${projectId}/${page}#${hash}`}
      render={<RouterLink to={isWorkItem ? '/projects/$projectId/work-items' : '/projects/$projectId/boundaries'} params={{ projectId }} hash={hash} />}
      className={styles.Link}
    >
      <Icon aria-hidden="true" />
      <span>
        {name === undefined ? (
          `Linked ${words}`
        ) : (
          <>
            <span className={styles.SrOnly}>Linked {words}: </span>
            {shortText(name)}
          </>
        )}
      </span>
    </Link>
  );
}
