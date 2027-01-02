import type { ReactNode } from 'react';
import { Prose } from '@/components/ui/Prose';
import { SettingsLink } from '../components/SettingsLink';

// The exact texts of specs/012-project-risks/risk-texts.md. Change them there first: riskTexts.test.tsx compares both.
// Except for the note, they are content for `Prose`

/** `risks` leads to the risks of the project */
export const introductionText = (risks: ReactNode) => (
  <>
    <p>A risk is something that may or may not happen. In the project&apos;s {risks}, you place each one in a matrix instead of guessing hours directly.</p>
    <p>The scales are the same in every project and cannot be changed.</p>
  </>
);

export const likelihoodText = <p>How probable it is that the risk happens during this project. Pick the closest one.</p>;

export const certainText = <p>Practically certain? Then it is not a risk. Add it to the work items.</p>;

export const impactText = <p>How much extra effort it would cost if it happened, as a share of the project&apos;s expected effort.</p>;

export const nothingEstimatedText = <p>Estimate some work items to see the impact in MH.</p>;

export const levelsText = (
  <>
    <p>The level says how much a risk deserves your attention. It follows from likelihood × impact:</p>
    <ul>
      <li>
        <strong>Low</strong>: less than 1 % of the expected effort. Keep it on the list.
      </li>
      <li>
        <strong>Medium</strong>: 1 to 3 %. Decide on a response.
      </li>
      <li>
        <strong>High</strong>: more than 3 %. Decide on a response before you promise a price or a date.
      </li>
    </ul>
  </>
);

export const calculationText = (
  <>
    <p>
      <code>Expected extra effort = likelihood × impact</code>
    </p>
    <ul>
      <li>A project expects 1,000 MH. A risk is Possible (40 %) and Major (10 %).</li>
      <li>Impact: 10 % of 1,000 = 100 MH</li>
      <li>
        Expected extra effort: 40 % of 100 = <strong>40 MH</strong>
      </li>
    </ul>
    <p>
      Do you know the impact in MH? Enter it below the matrix, and it is used instead of the share. With 120 MH, the same risk has 40 % of 120 ={' '}
      <strong>48 MH</strong>. The level stays, because it follows from the cell alone.
    </p>
  </>
);

export const reserveText = (
  <>
    <p>
      <code>Reserve = sum of the expected extra effort of all risks</code>
    </p>
    <ul>
      <li>It is effort to keep aside. It is not added to your estimates.</li>
      <li>
        It is an average. A single large risk that happens can cost far more than the whole reserve, so look at the largest ones by themselves.
      </li>
      <li>Risks that are not rated do not count.</li>
    </ul>
  </>
);

/** What to do while no risk counts for the reserve */
export const noReserveAdvice = (withoutImpactCount: number) =>
  withoutImpactCount > 0 ? 'Estimate some work items, or enter an impact in MH.' : 'Rate a risk to see it.';

export const noReserveText = (withoutImpactCount: number) => `No risk reserve yet. ${noReserveAdvice(withoutImpactCount)}`;

/** What the reserve means, opened from the (i) icon beside it (FR-017). The Summary adds the calculation of its percentage as a last point */
export const reserveNote = (projectId: string, lastPoint?: ReactNode) => (
  <Prose size="sm">
    <p>The extra effort to keep aside for risks. It is not part of the expected effort of the project.</p>
    <p>
      <code>Reserve = sum of (likelihood × impact) of all risks</code>
    </p>
    <ul>
      <li>
        It is an average. A single large risk that happens can cost far more than the whole reserve, so look at the largest ones by themselves.
      </li>
      <li>
        Usual ups and downs of the work belong in the optimistic and pessimistic numbers. Counting them here too would count them twice.
      </li>
      <li>Risks that are not rated do not count.</li>
      {lastPoint && <li>{lastPoint}</li>}
    </ul>
    <p>
      <SettingsLink projectId={projectId} to="risks" />
    </p>
  </Prose>
);
