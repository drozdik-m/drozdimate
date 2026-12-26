import { Link as RouterLink } from '@tanstack/react-router';
import { Link } from '@/components/ui/Link';
import { Prose } from '@/components/ui/Prose';
import type { SettingsInUse } from './effort';
import type { EstimateField } from './estimate';

// The exact notes of specs/008-pert-estimates/settings-texts.md, opened from the (i) icons in Work items (FR-038).
// Change them there first: texts.test.tsx compares both

interface SettingsLinkProps {
  projectId: string;
  /** The part of Settings it leads to */
  part: 'estimation' | 'calculation';
}

function SettingsLink({ projectId, part }: SettingsLinkProps) {
  return (
    <Link
      href={`/projects/${projectId}/settings#${part}`}
      render={<RouterLink to="/projects/$projectId/settings" params={{ projectId }} hash={part} />}
    >
      {part === 'estimation' ? 'Estimation settings' : 'How it is calculated'}
    </Link>
  );
}

export interface ColumnNoteProps {
  column: EstimateField | 'expected';
  projectId: string;
}

/** What a number column means, and what it shows on a branch */
export function ColumnNote({ column, projectId }: ColumnNoteProps) {
  return (
    <Prose size="sm">
      {column === 'optimistic' && (
        <>
          <p>The effort if everything goes well.</p>
          <ul>
            <li>On a branch: the sum of its items. All going well at once is unlikely.</li>
          </ul>
        </>
      )}
      {column === 'pessimistic' && (
        <>
          <p>The effort if most things go wrong, short of a disaster.</p>
          <ul>
            <li>On a branch: the sum of its items. All going wrong at once is unlikely.</li>
          </ul>
        </>
      )}
      {column === 'mostLikely' && (
        <>
          <p>The effort you consider the most probable, within your range.</p>
          <ul>
            <li>On a branch: the sum of its items.</li>
          </ul>
        </>
      )}
      {column === 'expected' && (
        <>
          <p>The effort to plan with, calculated from your three numbers.</p>
          <p>
            <code>(optimistic + 4 × most likely + pessimistic) ÷ 6</code>
          </p>
          <ul>
            <li>On a branch: the sum of its items.</li>
          </ul>
          <p>
            <SettingsLink projectId={projectId} part="calculation" />
          </p>
        </>
      )}
    </Prose>
  );
}

export interface TotalNoteProps {
  of: 'area' | 'project';
  projectId: string;
  settings: SettingsInUse;
}

/** What a total and its range mean, and which settings are in use */
export function TotalNote({ of, projectId, settings: { correlation, spreadDivisor, rangeConfidence } }: TotalNoteProps) {
  return (
    <Prose size="sm">
      <p>The expected effort of {of === 'area' ? 'this area' : 'the project'}, and the target range.</p>
      <ul>
        <li>Only items without children are estimated and counted.</li>
        <li>Items without an estimate are not included.</li>
        {of === 'project' && <li>Do not add up the ranges of areas. Surprises in different areas partly cancel out.</li>}
        <li>
          In use: confidence {rangeConfidence} %, correlation {correlation}, spread divisor {spreadDivisor}
        </li>
      </ul>
      <p>
        <SettingsLink projectId={projectId} part="estimation" />
      </p>
      <p>
        <SettingsLink projectId={projectId} part="calculation" />
      </p>
    </Prose>
  );
}
