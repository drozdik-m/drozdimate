import { useMemo } from 'react';
import { formatNumber } from '@/lib/numbers';
import { maxModules } from '../limits';
import { moduleNameSchema } from '../schemas';
import { NewTextRow, type NewTextRowHandlers } from './NewTextRow';

export interface NewModuleRowProps extends NewTextRowHandlers {
  /** The names of all modules of the project */
  names: readonly string[];
}

const limitMessage = `A project can have at most ${formatNumber(maxModules)} modules.`;

/** The input for new modules at the end of the list. A taken name is refused while it is typed (FR-001) */
export function NewModuleRow({ names, ...handlers }: NewModuleRowProps) {
  const schema = useMemo(() => moduleNameSchema(names).refine(() => names.length < maxModules, limitMessage), [names]);
  return (
    <NewTextRow
      {...handlers}
      label="New module"
      placeholder="Name of the module, such as “Profile picture”"
      schema={schema}
    />
  );
}
