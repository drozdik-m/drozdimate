import type { ReactNode } from 'react';
import { ProseTable } from '@/components/ui/Prose';
import { sources, type SourceReference } from './sources';

// The exact texts of specs/008-pert-estimates/settings-texts.md. Change them there first: texts.test.tsx compares both.
// They are content for `Prose`

export interface SettingTexts {
  /** The name of the setting, shown as the label of its field */
  label: string;
  description: ReactNode;
  /** How to choose a value */
  guidance: ReactNode;
  example: ReactNode;
  sources: readonly SourceReference[];
}

export type EstimationSettingName = 'correlation' | 'spreadDivisor' | 'rangeConfidence';

export const introductionText = (
  <>
    <p>These numbers control how wide the ranges are. They never change your estimates or the expected effort.</p>
    <ul>
      <li>Not sure? Keep the defaults.</li>
      <li>Examples are written as optimistic / most likely / pessimistic, such as 1 / 2 / 6.</li>
    </ul>
  </>
);

interface ChoicesProps {
  label: string;
  /** The heading of the second column */
  when: string;
  rows: readonly (readonly [use: string, when: string])[];
}

function choices({ label, when, rows }: ChoicesProps) {
  return (
    <ProseTable label={label}>
      <thead>
        <tr>
          <th scope="col">Use</th>
          <th scope="col">{when}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([use, reason]) => (
          <tr key={use}>
            {/* Values such as "0.2 (default)" stay on one line */}
            <td>{use.replace(/ /g, '\u00a0')}</td>
            <td>{reason}</td>
          </tr>
        ))}
      </tbody>
    </ProseTable>
  );
}

const exampleOf = (ranges: readonly (readonly [value: string, range: string])[]) => (
  <>
    <p>100 items of 1 / 2 / 6, 250 MH expected:</p>
    <ul>
      {ranges.map(([value, range]) => (
        <li key={value}>
          <strong>{value}</strong>: {range} MH
        </li>
      ))}
    </ul>
  </>
);

/** Where the spread divisor goes in: shown with that setting and in the explanation of the calculation */
const uncertaintyFormula = (
  <p>
    <code>Uncertainty of an item = (pessimistic − optimistic) ÷ spread divisor</code>
  </p>
);

export const settingTexts: Readonly<Record<EstimationSettingName, SettingTexts>> = {
  correlation: {
    label: 'Correlation between items',
    description: (
      <>
        <p>How much your items tend to overrun together. If one turns out harder than expected, others probably will too.</p>
        <ul>
          <li>
            <strong>0</strong>: every item has its own luck. Good and bad surprises cancel out.
          </li>
          <li>
            <strong>1</strong>: everything goes well or badly at once.
          </li>
          <li>Higher number, wider ranges.</li>
        </ul>
      </>
    ),
    guidance: (
      <>
        {choices({
          label: 'Which correlation to use',
          when: 'When',
          rows: [
            ['0', 'Better not. Large projects look far more certain than they are'],
            ['0.2 (default)', 'You want the common rule of thumb'],
            ['0.3', 'You want the default of a handbook used by the US Department of Defense and NASA'],
            ['0.63', "You know nothing else. Christian Smart's advice, who finds 0.2 too low"],
          ],
        })}
        <p>These values come from space and defence projects. There is no established value for software.</p>
      </>
    ),
    example: exampleOf([
      ['0', '239 to 261'],
      ['0.2', '201 to 299'],
      ['0.3', '191 to 309'],
      ['0.63', '165 to 335'],
    ]),
    sources: [{ source: sources.S1 }, { source: sources.S2, page: 158 }],
  },
  spreadDivisor: {
    label: 'Spread divisor',
    description: (
      <>
        <p>How much you trust your optimistic and pessimistic numbers. Lower number, wider ranges.</p>
        <p>It turns the gap between these two numbers into the uncertainty of an item. Ranges are calculated from that:</p>
        {uncertaintyFormula}
        <ul>
          <li>Example 1 / 2 / 6 with 6: (6 − 1) ÷ 6 = 0.83 MH</li>
          <li>The same item with 2.6: (6 − 1) ÷ 2.6 = 1.92 MH</li>
          <li>The PERT formula has another 6, in the expected effort. That one never changes.</li>
        </ul>
      </>
    ),
    guidance: (
      <>
        <p>Think of finished work. How often did the actual effort land between the two numbers?</p>
        {choices({
          label: 'Which spread divisor to use',
          when: 'When it landed between them',
          rows: [
            ['6 (default)', 'Practically always. The classic PERT value'],
            ['3.3', '9 times out of 10'],
            ['2.6', '8 times out of 10'],
            ['2.1', '7 times out of 10'],
            ['1.4', 'Half of the time'],
          ],
        })}
        <p>
          Most people are too optimistic here. In software projects, ranges that people were 90 % sure of were right only 60 to 70 % of the
          time. That is about 2.
        </p>
      </>
    ),
    example: exampleOf([
      ['6', '201 to 299'],
      ['2.6', '138 to 362'],
    ]),
    sources: [{ source: sources.S3 }, { source: sources.S4 }],
  },
  rangeConfidence: {
    label: 'Range confidence',
    description: (
      <>
        <p>How sure you want to be that the actual effort ends inside the range. Higher number, wider ranges.</p>
        <p>At 80 %, if the estimates are good, out of 10 projects like this one:</p>
        <ul>
          <li>8 end inside the range</li>
          <li>1 ends below it</li>
          <li>1 ends above it</li>
        </ul>
      </>
    ),
    guidance: (
      <>
        {choices({
          label: 'Which range confidence to use',
          when: 'When',
          rows: [
            ['50 %', 'You compare options. The range is missed every second time'],
            ['80 % (default)', 'You do everyday planning'],
            ['90 or 95 %', 'An overrun would be expensive'],
          ],
        })}
        <p>No level is right for every project. It depends on how much risk you accept.</p>
      </>
    ),
    example: exampleOf([
      ['50 %', '224 to 276'],
      ['80 %', '201 to 299'],
      ['95 %', '176 to 324'],
    ]),
    sources: [{ source: sources.S2, page: 159 }],
  },
};

export const calculationTitle = 'How it is calculated';

/** Its headings stand one level below the title, which is an `h3` */
export const calculationText = (
  <>
    <h4>1. One item</h4>
    <p>
      <code>Expected = (optimistic + 4 × most likely + pessimistic) ÷ 6</code>
    </p>
    <ul>
      <li>The classic PERT formula. Its 6 is fixed and is not the spread divisor.</li>
      <li>
        Example 1 / 2 / 6: (1 + 4 × 2 + 6) ÷ 6 = <strong>2.5 MH</strong>
      </li>
    </ul>
    <h4>2. Many items</h4>
    <p>
      <code>Total = sum of the expected numbers</code>
    </p>
    <ul>
      <li>
        Ten such items: 10 × 2.5 = <strong>25 MH</strong>
      </li>
    </ul>
    <h4>3. The uncertainty of an item</h4>
    {uncertaintyFormula}
    <ul>
      <li>Your spread divisor goes in here. Classic PERT always divides by 6, the default.</li>
      <li>
        Example 1 / 2 / 6 with 6: (6 − 1) ÷ 6 = <strong>0.83 MH</strong>
      </li>
      <li>
        The same item with 2.6: (6 − 1) ÷ 2.6 = <strong>1.92 MH</strong>
      </li>
    </ul>
    <h4>4. The range</h4>
    <p>
      <code>Range = total ± factor × combined uncertainty</code>
    </p>
    <ul>
      <li>The factor follows from the range confidence: 0.67 for 50 %, 1.28 for 80 %, 1.65 for 90 % and 1.96 for 95 %</li>
      <li>Ten such items combined, with a spread divisor of 6 and a correlation of 0.2: 4.4 MH</li>
      <li>
        Range at 80 %: 25 ± 1.28 × 4.4 = <strong>19 to 31 MH</strong>
      </li>
      <li>
        The same ten items with a spread divisor of 2.6: <strong>12 to 38 MH</strong>
      </li>
      <li>Never below 0. With only a few items, it is a rough guide.</li>
    </ul>
    <h4>How uncertainties are combined</h4>
    <p>
      <code>√( (1 − correlation) × sum of the squared uncertainties + correlation × (sum of the uncertainties)² )</code>
    </p>
    <ul>
      <li>Correlation 0: they partly cancel out.</li>
      <li>Correlation 1: they add up in full.</li>
    </ul>
  </>
);

export const furtherReadingTitle = 'Further reading';

export const furtherReadingText = <p>The book behind this way of estimating:</p>;

export const furtherReadingSources: readonly SourceReference[] = [{ source: sources.S5 }];
