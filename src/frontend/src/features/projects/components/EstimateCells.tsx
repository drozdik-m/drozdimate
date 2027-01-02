import { useEffect, useRef, useState, type FocusEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { InlineInput } from '@/components/ui/InlineEdit';
import { Popover } from '@/components/ui/Popover';
import { cx } from '@/lib/cx';
import { formatNumber } from '@/lib/numbers';
import type { ThreePointEstimate, WorkItem } from '../api';
import { effortText, expectedEffort, expectedText, type EffortSums } from '../estimation/effort';
import {
  estimateFields,
  estimateLabels,
  isSameTexts,
  readEstimate,
  toEstimateTexts,
  type EstimateField,
  type EstimateReading,
  type EstimateTexts,
} from '../estimation/estimate';
import styles from './EstimateCells.module.scss';

export interface EstimateActions {
  /** Opens the inputs, with focus on this number */
  onEstimateOpen: (id: string, field: EstimateField) => void;
  /** Closes the inputs. `toNext`: Enter leads to the next leaf */
  onEstimateClose: (id: string, toNext: boolean) => void;
  /** Stores valid numbers, or removes the estimate when all three are empty. `version` is the estimate's when the person started to type */
  onEstimate: (id: string, texts: EstimateTexts, version: string) => void;
  /** The typed numbers while they are not stored, `undefined` once they are stored or dropped */
  onEstimateDraft: (item: WorkItem, texts: EstimateTexts | undefined, version: string) => void;
  /** The numbers that failed to store were replaced by the stored ones */
  onEstimateDrop: (id: string) => void;
}

export interface EstimateCellsProps {
  item: WorkItem;
  /** What the leaves below a branch add up to; a leaf has none. Pass the same object while the numbers stay the same */
  sums?: EffortSums | 'unknown';
  /** The inputs are open, and this number had the focus first */
  openAt?: EstimateField;
  /** The item is not stored yet, so it cannot be estimated */
  locked?: boolean;
  /** Typed numbers that could not be stored; they are shown instead of the stored ones */
  typed?: EstimateTexts;
  /** The id of the element that shows the problem below the row */
  problemId: string;
  /** Why the confirmed numbers cannot be stored, `undefined` once they can */
  onProblem: (message: string | undefined) => void;
  actions: EstimateActions;
  /** Nothing in it can be reached, as while several items are being assigned */
  inert?: boolean;
}

const inManHours = (text: string) => `${text} ${text === '1' ? 'man-hour' : 'man-hours'}`;

/** The effort of three typed numbers, `undefined` while they are no estimate */
function expectedOf(texts: EstimateTexts): number | undefined {
  const reading = readEstimate(texts, null);
  return reading.kind === 'estimate' ? expectedEffort(reading.estimate) : undefined;
}

/**
 * The cells O, M, P and E of a row: numbers to edit on a leaf, sums on a branch (FR-009, FR-010, FR-034).
 * One set of inputs for every width: a narrow list hides O, M and P, and shows them below the name while they are open (research R-10).
 * Closed cells are plain elements, because there can be a thousand rows (research R-17).
 */
export function EstimateCells({ item, sums, openAt, locked = false, typed, actions, inert, ...problem }: EstimateCellsProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  /** The number that had the focus when a key closed the inputs */
  const returnTo = useRef<EstimateField>(undefined);
  const isOpen = openAt !== undefined && !sums && !locked;

  // After Escape and after the last leaf, the keyboard continues from the number. The next leaf has taken the focus by now if there is one
  useEffect(() => {
    const field = returnTo.current;
    if (isOpen || !field) {
      return;
    }
    returnTo.current = undefined;
    if (document.activeElement !== document.body) {
      return;
    }
    // In a narrow list the numbers are hidden, and the expected effort is the button
    for (const button of rootRef.current?.querySelectorAll<HTMLElement>(`[data-estimate="${field}"] button, [data-estimate="expected"] button`) ?? []) {
      button.focus();
      if (document.activeElement === button) {
        break;
      }
    }
  }, [isOpen]);

  return (
    <div ref={rootRef} className={styles.Root} inert={inert} data-open={isOpen || undefined}>
      {sums === 'unknown' ? (
        <UnknownCells />
      ) : sums ? (
        <BranchCells item={item} sums={sums} />
      ) : isOpen ? (
        <OpenCells
          {...problem}
          item={item}
          openAt={openAt}
          typed={typed}
          actions={actions}
          onReturnTo={(field) => {
            returnTo.current = field;
          }}
        />
      ) : (
        <ClosedCells item={item} texts={typed ?? toEstimateTexts(item.estimate)} notStored={typed !== undefined} locked={locked} actions={actions} />
      )}
    </div>
  );
}

interface CellProps {
  column: EstimateField | 'expected';
  children: ReactNode;
}

function Cell({ column, children }: CellProps) {
  return (
    <div role="cell" className={column === 'expected' ? styles.Expected : styles.Number} data-estimate={column}>
      {children}
    </div>
  );
}

/** Stands for "no number", which is not the same as 0 */
function None({ text }: { text: string }) {
  return (
    <>
      <span aria-hidden="true">–</span>
      <span className={styles.SrOnly}>{text}</span>
    </>
  );
}

const expectedValue = (expected: number | undefined) => (expected === undefined ? <None text="not estimated" /> : expectedText(expected));

interface ClosedCellsProps {
  item: WorkItem;
  texts: EstimateTexts;
  notStored: boolean;
  locked: boolean;
  actions: Pick<EstimateActions, 'onEstimateOpen'>;
}

/** Three buttons that look like the inputs they become */
function ClosedCells({ item: { id, name }, texts, notStored, locked, actions }: ClosedCellsProps) {
  const isEmpty = estimateFields.every((field) => texts[field] === '');
  const expected = expectedOf(texts);
  const expectedName = expected === undefined ? 'not estimated' : `expected ${inManHours(expectedText(expected))}`;

  return (
    <>
      <div className={styles.Numbers}>
        {estimateFields.map((field) => (
          <Cell key={field} column={field}>
            <button
              type="button"
              className={styles.Input}
              disabled={locked}
              data-invalid={notStored || undefined}
              aria-label={`${estimateLabels[field]} of ${name}: ${texts[field] === '' ? 'empty' : inManHours(texts[field])}`}
              // Without an estimate, entering starts with the first number
              onClick={() => actions.onEstimateOpen(id, isEmpty ? 'optimistic' : field)}
            >
              {texts[field]}
            </button>
          </Cell>
        ))}
      </div>
      <Cell column="expected">
        <span className={styles.Wide}>{expectedValue(expected)}</span>
        {/* In a narrow list, where the three numbers are hidden */}
        <button
          type="button"
          className={styles.Open}
          disabled={locked}
          aria-label={`Estimate ${name}: ${expectedName}`}
          onClick={() => actions.onEstimateOpen(id, 'optimistic')}
        >
          {/* A dash with the underline of a button would look like a mistake */}
          {expected === undefined ? 'Estimate' : expectedText(expected)}
        </button>
      </Cell>
    </>
  );
}

interface OpenCellsProps extends Pick<EstimateCellsProps, 'item' | 'typed' | 'problemId' | 'onProblem' | 'actions'> {
  openAt: EstimateField;
  /** A key closed the inputs: this number should get the focus back */
  onReturnTo: (field: EstimateField) => void;
}

/** Mounted while editing, so a refreshed list never replaces the typed numbers */
function OpenCells({ item, openAt, typed, problemId, onProblem, onReturnTo, actions }: OpenCellsProps) {
  const { id, name } = item;
  const [start] = useState(() => ({ texts: typed ?? toEstimateTexts(item.estimate), stored: item.estimate, version: item.estimateVersion }));
  const [texts, setTexts] = useState(start.texts);
  const [problem, setProblem] = useState<Extract<EstimateReading, { message: string }>>();
  const rootRef = useRef<HTMLDivElement>(null);
  const focused = useRef<EstimateField>(openAt);
  const closed = useRef(false);

  const show = (reading: EstimateReading | undefined) => {
    const next = reading && 'message' in reading ? reading : undefined;
    setProblem(next);
    onProblem(next?.message);
  };

  // The row shows the problem, and forgets it with the inputs
  const forgetProblem = useRef(() => onProblem(undefined));
  useEffect(() => forgetProblem.current, []);

  const change = (field: EstimateField, text: string) => {
    const next = { ...texts, [field]: text };
    setTexts(next);
    // A problem goes, or changes, with the numbers; a new one waits until the person confirms them
    if (problem) {
      show(readEstimate(next, start.stored));
    }
    actions.onEstimateDraft(item, isSameTexts(next, start.texts) ? undefined : next, start.version);
  };

  const close = (by: 'enter' | 'button' | 'leaving') => {
    closed.current = true;
    if (by !== 'leaving') {
      onReturnTo(focused.current);
    }
    actions.onEstimateDraft(item, undefined, start.version);
    actions.onEstimateClose(id, by === 'enter');
  };

  const confirm = (by: 'enter' | 'button' | 'leaving') => {
    // Removing the focused input can report that focus left, after a key closed the inputs
    if (closed.current) {
      return;
    }
    if (!isSameTexts(texts, start.texts)) {
      const reading = readEstimate(texts, start.stored);
      if ('message' in reading) {
        show(reading);
        if (by === 'enter') {
          rootRef.current?.querySelector<HTMLElement>(`[data-estimate="${reading.field}"] input`)?.focus();
        }
        return;
      }
      if (reading.kind !== 'unchanged') {
        actions.onEstimate(id, texts, start.version);
      } else if (typed) {
        actions.onEstimateDrop(id);
      }
    }
    close(by);
  };

  return (
    <div
      ref={rootRef}
      className={styles.Editor}
      onBlur={({ currentTarget, relatedTarget }: FocusEvent<HTMLDivElement>) => {
        if (!currentTarget.contains(relatedTarget)) {
          confirm('leaving');
        }
      }}
    >
      <div className={styles.Numbers}>
        {estimateFields.map((field) => (
          <Cell key={field} column={field}>
            {/* The input has the full name */}
            <span className={styles.Label} aria-hidden="true">
              {estimateLabels[field]}
            </span>
            <InlineInput
              label={`${estimateLabels[field]} of ${name}`}
              value={texts[field]}
              onValueChange={(text) => change(field, text)}
              onFocus={() => {
                focused.current = field;
              }}
              onEnter={() => confirm('enter')}
              onEscape={() => close('button')}
              inputMode="decimal"
              focusOnMount={field === openAt}
              invalid={problem?.field === field}
              describedBy={problem && problemId}
              className={styles.Field}
            />
          </Cell>
        ))}
      </div>
      <Cell column="expected">{expectedValue(expectedOf(texts))}</Cell>
      {/* For keyboards without Escape, and sometimes without Enter. The focus stays in the input while they are pressed,
          because leaving it would store the numbers before "Cancel" is handled */}
      <div role="cell" className={styles.Buttons}>
        <Button size="sm" onMouseDown={(event) => event.preventDefault()} onClick={() => confirm('button')}>
          Done<span className={styles.SrOnly}> with the estimate of {name}</span>
        </Button>
        <Button size="sm" variant="ghost" onMouseDown={(event) => event.preventDefault()} onClick={() => close('button')}>
          Cancel<span className={styles.SrOnly}> the estimate of {name}</span>
        </Button>
      </div>
    </div>
  );
}

const estimateText = (estimate: ThreePointEstimate) => estimateFields.map((field) => effortText(estimate[field])).join(' / ');

/** A branch has sums, but nobody knows yet which of its items count */
function UnknownCells() {
  return (
    <>
      <div className={styles.Numbers}>
        {estimateFields.map((field) => (
          <Cell key={field} column={field}>
            <span className={styles.Sum}>
              <None text="not known" />
            </span>
          </Cell>
        ))}
      </div>
      <Cell column="expected">
        <span className={styles.Sum}>
          <None text="not known" />
        </span>
      </Cell>
    </>
  );
}

/** Grey sums that open no input. Missing and kept estimates have signs of their own, with a note */
function BranchCells({ item: { name, estimate }, sums }: { item: WorkItem; sums: EffortSums }) {
  const { leafCount, missingCount, expected } = sums;
  const isNothingEstimated = missingCount === leafCount;
  const missingText = isNothingEstimated ? 'Nothing estimated.' : missingCount > 0 ? `${formatNumber(missingCount)} of ${formatNumber(leafCount)} not estimated.` : undefined;
  const keptText =
    estimate &&
    `Own estimate ${estimateText(estimate)} (optimistic / most likely / pessimistic). It counts again once this item has no children.`;
  const shown = isNothingEstimated ? '–' : expectedText(expected);

  const value = isNothingEstimated ? (
    <None text="nothing estimated" />
  ) : (
    <>
      <span className={styles.SrOnly}>Sum </span>
      {shown}
    </>
  );

  return (
    <>
      <div className={styles.Numbers}>
        {estimateFields.map((field) => (
          <Cell key={field} column={field}>
            <span className={styles.Sum}>
              {isNothingEstimated ? (
                <None text="nothing estimated" />
              ) : (
                <>
                  <span className={styles.SrOnly}>Sum </span>
                  {effortText(sums[field])}
                </>
              )}
            </span>
          </Cell>
        ))}
      </div>
      <Cell column="expected">
        {missingText || keptText ? (
          <Popover
            label={`About the expected effort of ${name}`}
            trigger={
              <button
                type="button"
                className={cx(styles.Sum, styles.Signed)}
                data-missing={missingText !== undefined || undefined}
                data-kept={Boolean(keptText) || undefined}
                aria-label={[
                  `Expected of ${name}: ${isNothingEstimated ? 'nothing estimated' : `sum ${inManHours(shown)}`}`,
                  !isNothingEstimated && missingCount > 0 && `${formatNumber(missingCount)} of ${formatNumber(leafCount)} not estimated`,
                  keptText && 'has an own estimate',
                ]
                  .filter(Boolean)
                  .join(', ')}
              >
                <span className={styles.Value}>{shown}</span>
              </button>
            }
          >
            {[missingText, keptText].filter(Boolean).join('\n\n')}
          </Popover>
        ) : (
          <span className={styles.Sum}>{value}</span>
        )}
      </Cell>
    </>
  );
}
