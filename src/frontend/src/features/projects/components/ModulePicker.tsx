import { Combobox } from '@base-ui/react/combobox';
import { Popover } from '@base-ui/react/popover';
import { Check, Plus } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { InlineInput } from '@/components/ui/InlineEdit';
import { formatNumber } from '@/lib/numbers';
import { maxModules } from '../limits';
import { moduleNameSchema } from '../schemas';
import type { ModuleColor } from '../variants/moduleColors';
import { ModuleDot } from './ModuleDot';
import styles from './ModulePicker.module.scss';
import { SectionLink } from './SectionLink';

export interface ModuleOption {
  id: string;
  name: string;
  color: ModuleColor;
}

/** The entry whose module is being chosen */
export interface ModuleTarget {
  /** Its name */
  entry: string;
  /** The pressed button. The choice opens beside it, and the focus returns to it */
  button: HTMLElement;
  /** The module the entry has now, its own or a followed one */
  moduleId: string | null;
  /** The work item whose module the entry follows. Then there is no choice, only a note */
  from?: { id: string; name: string };
}

export interface ModulePickerProps {
  projectId: string;
  /** Open while there is one */
  target: ModuleTarget | undefined;
  /** In their order */
  modules: readonly ModuleOption[];
  onAssign: (moduleId: string | null) => void;
  /** Adds a module and assigns it. Resolves with the reason when it was not added; the choice then stays open */
  onAdd: (name: string) => Promise<string | undefined>;
  onClose: () => void;
  /** The link to the followed work item was pressed in its own section, which then shows the row. Elsewhere the link opens the section */
  onShow?: (workItemId: string) => void;
}

/**
 * The choice of a module for one entry, found by typing any part of its name, or the note of a followed module (018 research R-13).
 * One for each list, because a list can have a thousand rows.
 */
export function ModulePicker({ target, onClose, onShow, ...props }: ModulePickerProps) {
  // Kept while the popup fades out
  const last = useRef(target);
  last.current = target ?? last.current;
  const shown = last.current;
  const popupRef = useRef<HTMLDivElement>(null);
  /** The followed row gets the focus, not the button */
  const isShowing = useRef(false);

  const show = (workItemId: string) => {
    isShowing.current = onShow !== undefined;
    onShow?.(workItemId);
  };

  return (
    <Popover.Root open={target !== undefined} onOpenChange={(open) => !open && onClose()}>
      <Popover.Portal>
        <Popover.Positioner anchor={shown?.button} align="start" sideOffset={4} collisionPadding={8} className={styles.Positioner}>
          <Popover.Popup
            ref={popupRef}
            aria-label={shown ? `Module of ${shown.entry}` : undefined}
            initialFocus={() => popupRef.current?.querySelector<HTMLElement>('input, a') ?? true}
            finalFocus={() => {
              if (isShowing.current) {
                isShowing.current = false;
                return false;
              }
              return shown?.button ?? true;
            }}
            className={styles.Popup}
          >
            {shown && (shown.from ? <FollowedNote from={shown.from} projectId={props.projectId} onClose={onClose} onShow={show} /> : <Choice {...props} target={shown} onClose={onClose} />)}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

interface FollowedNoteProps {
  from: { id: string; name: string };
  projectId: string;
  onClose: () => void;
  onShow: (workItemId: string) => void;
}

/** A followed module is changed where it comes from (FR-020) */
function FollowedNote({ from, projectId, onClose, onShow }: FollowedNoteProps) {
  return (
    <div className={styles.Panel}>
      <p>Comes from “{from.name}”. Change it there.</p>
      <span
        onClickCapture={({ ctrlKey, metaKey, shiftKey }) => {
          // Another tab or window opens the section by its address
          if (!ctrlKey && !metaKey && !shiftKey) {
            onShow(from.id);
          }
          onClose();
        }}
      >
        <SectionLink projectId={projectId} to="workItems" hash={`item-${from.id}`}>
          Show “{from.name}”
        </SectionLink>
      </span>
    </div>
  );
}

type Option = { kind: 'module'; label: string; module: ModuleOption } | { kind: 'none' | 'new'; label: string };

const noModule: Option = { kind: 'none', label: 'No module' };
const newModule: Option = { kind: 'new', label: 'New module…' };

const isSame = (option: Option, other: Option) =>
  option.kind === 'module' ? other.kind === 'module' && option.module.id === other.module.id : option.kind === other.kind;

function Choice({ target, modules, onAssign, onAdd, onClose }: Omit<ModulePickerProps, 'target' | 'projectId'> & { target: ModuleTarget }) {
  const [query, setQuery] = useState('');
  /** The name to start with, once "New module…" is chosen */
  const [newName, setNewName] = useState<string>();
  const { contains } = Combobox.useFilter({ sensitivity: 'base' });
  const options = useMemo<Option[]>(() => [...modules.map((module): Option => ({ kind: 'module', label: module.name, module })), noModule, newModule], [modules]);

  const text = query.trim();
  const matches = options.filter((option) => option.kind === 'new' || contains(option, text, ({ label }) => label));
  const nothingMatches = matches.length === 1;
  const current = options.find((option) => (target.moduleId === null ? option.kind === 'none' : option.kind === 'module' && option.module.id === target.moduleId)) ?? null;
  const isFull = modules.length >= maxModules;

  if (newName !== undefined) {
    return <NewModule entry={target.entry} startName={newName} modules={modules} onAdd={onAdd} onClose={onClose} />;
  }

  const choose = (option: Option | null) => {
    if (option?.kind === 'new') {
      setNewName(nothingMatches ? text : '');
    } else if (option) {
      if (!current || !isSame(option, current)) {
        onAssign(option.kind === 'module' ? option.module.id : null);
      }
      onClose();
    }
  };

  return (
    <Combobox.Root<Option>
      inline
      open
      items={options}
      filteredItems={matches}
      value={current}
      isItemEqualToValue={isSame}
      onValueChange={choose}
      inputValue={query}
      onInputValueChange={(value, { reason }) => {
        // Base UI would also write the name of the choice into the input
        if (reason === 'input-change') {
          setQuery(value);
        }
      }}
      autoHighlight
    >
      <div className={styles.Search}>
        <Combobox.Input
          aria-label={`Module of ${target.entry}`}
          placeholder="Type to search…"
          // Escape closes the popover, and must not empty the input or remove the choice first
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventBaseUIHandler();
            }
          }}
        />
      </div>
      <Combobox.List className={styles.List}>
        {(option: Option) => (
          <Combobox.Item
            key={option.kind === 'module' ? option.module.id : option.kind}
            value={option}
            disabled={option.kind === 'new' && isFull}
            className={styles.Item}
            data-first-action={(option.kind === 'none' && !text) || undefined}
            // Base UI reports no change when the marked one is pressed again
            onClick={() => current && isSame(option, current) && onClose()}
          >
            {option.kind === 'module' ? (
              <ModuleDot color={option.module.color} size="lg" />
            ) : option.kind === 'new' ? (
              <Plus aria-hidden="true" />
            ) : (
              <span className={styles.Space} />
            )}
            <span className={styles.Text}>
              {option.kind === 'new' && nothingMatches ? `New module “${text}”…` : option.label}
              {option.kind === 'new' && isFull && <span className={styles.Note}>A project can have at most {formatNumber(maxModules)} modules.</span>}
            </span>
            <Combobox.ItemIndicator>
              <Check aria-hidden="true" />
            </Combobox.ItemIndicator>
          </Combobox.Item>
        )}
      </Combobox.List>
      <Combobox.Status className={styles.SrOnly}>
        {nothingMatches ? 'No module matches.' : text && (matches.length === 2 ? '1 result' : `${formatNumber(matches.length - 1)} results`)}
      </Combobox.Status>
    </Combobox.Root>
  );
}

interface NewModuleProps extends Pick<ModulePickerProps, 'modules' | 'onAdd' | 'onClose'> {
  entry: string;
  startName: string;
}

/** Adds a module by its name and assigns it in one step. A refused name stays, with the reason (R-11) */
function NewModule({ entry, startName, modules, onAdd, onClose }: NewModuleProps) {
  const [name, setName] = useState(startName);
  const [error, setError] = useState<string>();
  const [isAdding, setIsAdding] = useState(false);
  const schema = useMemo(() => moduleNameSchema(modules.map((module) => module.name)), [modules]);

  const add = async () => {
    const parsed = schema.safeParse(name);
    if (isAdding || !parsed.success) {
      setError(parsed.error?.issues[0]?.message);
      return;
    }
    setIsAdding(true);
    const refused = await onAdd(parsed.data);
    setIsAdding(false);
    if (refused === undefined) {
      onClose();
    } else {
      setError(refused);
    }
  };

  return (
    <div className={styles.Panel}>
      <span className={styles.Title}>New module</span>
      <InlineInput
        label={`Name of the new module for ${entry}`}
        placeholder="Name of the module"
        className={styles.NewName}
        value={name}
        onValueChange={(value) => {
          setName(value);
          setError((current) => current && schema.safeParse(value).error?.issues[0]?.message);
        }}
        onEnter={() => void add()}
        onEscape={onClose}
        focusOnMount
        error={error}
      />
      <Button size="sm" loading={isAdding} onClick={() => void add()}>
        Add and assign
      </Button>
    </div>
  );
}
