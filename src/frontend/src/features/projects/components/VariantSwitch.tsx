import { Fragment } from 'react';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import { SelectField, type SelectOption } from '@/components/ui/Field';
import type { Loadable } from '../api/loadable';
import type { ModuleColor } from '../variants/moduleColors';
import type { VariantItem } from '../variants/variantItem';
import { InfoNote } from './InfoNote';
import { ModuleDots } from './ModuleDots';
import { NameLabel } from './NameLabel';
import styles from './VariantSwitch.module.scss';

export interface VariantChoice extends Pick<VariantItem, 'id' | 'name'> {
  /** The colors of the modules it contains, in their order */
  colors: readonly ModuleColor[];
}

/** What there is to choose from, and what is chosen */
export interface VariantChoices {
  /** In their order; there is at least one */
  variants: readonly VariantChoice[];
  /** The colors of all modules, for "All work" */
  allColors: readonly ModuleColor[];
  /** `null` for "All work" */
  chosenId: string | null;
  /** The names of the modules that the chosen variant contains, in their order */
  moduleNames: readonly string[];
}

export interface VariantSwitchProps {
  choices: Loadable<VariantChoices>;
  onChoose: (id: string | null) => void;
  /** What the choice changes on this page, as a sentence for the (i) */
  effect?: string;
  /** What is said when the variants could not be loaded */
  failedMessage?: string;
}

/** Chooses the variant that all sections show (FR-023). It stands at the same place in each of them */
export function VariantSwitch({
  choices,
  onChoose,
  effect = 'All numbers on this page are of this choice.',
  failedMessage = 'The variants could not be loaded, so there are no totals.',
}: VariantSwitchProps) {
  if (choices.state === 'loading') {
    return <LoadingState label="Loading the variants…" />;
  }
  if (choices.state === 'failed') {
    return <InlineError message={failedMessage} onRetry={choices.onRetry} retrying={choices.retrying} />;
  }

  const { variants, allColors, chosenId, moduleNames } = choices;
  const options: SelectOption<string>[] = [
    ...variants.map(({ id, name, colors }) => ({ value: id, label: name, signs: <ModuleDots colors={colors} /> })),
    { value: null, label: 'All work', signs: <ModuleDots colors={allColors} /> },
  ];

  return (
    <div className={styles.Root}>
      <SelectField label="Variant" options={options} value={chosenId} onValueChange={onChoose} className={styles.Select} />
      <InfoNote label="About the chosen variant" className={styles.Info}>
        {chosenId === null ? 'Contains every module, also those that exclude each other.' : <ContentText moduleNames={moduleNames} />} {effect}
      </InfoNote>
    </div>
  );
}

/** What a variant contains, such as "Contains Sign-in, Meter photos and all work without a module." */
function ContentText({ moduleNames }: Pick<VariantChoices, 'moduleNames'>) {
  return (
    <>
      Contains{' '}
      {/* A project has each name once */}
      {moduleNames.map((name, index) => (
        <Fragment key={name}>
          {index > 0 && ', '}
          <NameLabel>{name}</NameLabel>
        </Fragment>
      ))}
      {moduleNames.length > 0 && ' and '}all work without a module.
    </>
  );
}
