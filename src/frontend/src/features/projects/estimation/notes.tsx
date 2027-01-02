import { Prose } from '@/components/ui/Prose';
import { NameLabel } from '../components/NameLabel';
import { SettingsLink } from '../components/SettingsLink';
import { settingsText, type SettingsInUse } from './effort';
import type { EstimateField } from './estimate';

// The exact notes of specs/008-pert-estimates/settings-texts.md, opened from the (i) icons in Work items (FR-038).
// Change them there first: texts.test.tsx compares both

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
      {column === 'mostLikely' && (
        <>
          <p>The effort you consider the most probable, within your range.</p>
          <ul>
            <li>On a branch: the sum of its items.</li>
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
            <SettingsLink projectId={projectId} to="calculation" />
          </p>
        </>
      )}
    </Prose>
  );
}

export interface TotalNoteProps {
  of: 'area' | 'project';
  /** The chosen variant. Left out for all work */
  variantName?: string;
  projectId: string;
  settings: SettingsInUse;
}

/** What a total and its range mean, and which settings are in use */
export function TotalNote({ of, variantName, projectId, settings }: TotalNoteProps) {
  return (
    <Prose size="sm">
      <p>
        The expected effort of {of === 'area' ? 'this area' : 'the project'}
        {variantName !== undefined && (
          <>
            {' '}
            in <NameLabel>{variantName}</NameLabel>
          </>
        )}
        , and the target range.
      </p>
      <ul>
        <li>Only items without children are estimated and counted.</li>
        <li>Items without an estimate are not included.</li>
        {of === 'project' && <li>Do not add up the ranges of areas. Surprises in different areas partly cancel out.</li>}
        <li>
          In use: {settingsText(settings)}
        </li>
      </ul>
      <p>
        <SettingsLink projectId={projectId} to="estimation" />
      </p>
      <p>
        <SettingsLink projectId={projectId} to="calculation" />
      </p>
    </Prose>
  );
}
