import type { Meta, StoryObj } from '@storybook/react-vite';
import { ArchiveX, Calculator, FileText, Files, Settings, ShieldAlert, SlidersHorizontal, Wrench } from 'lucide-react';
import { useState } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { cx } from '@/lib/cx';
import { SectionLayout } from './SectionLayout';
import styles from './SectionLayout.stories.module.scss';

interface DemoProps {
  items: string[];
  current: string;
}

function Demo({ items, current }: DemoProps) {
  return (
    <SectionLayout.Root>
      <SectionLayout.Nav aria-label="Project sections">
        {items.map((item) => (
          <SectionLayout.NavItem
            key={item}
            href={`#${item.toLowerCase()}`}
            current={item === current}
            icon={item === 'Settings' ? <Settings /> : <FileText />}
          >
            {item}
          </SectionLayout.NavItem>
        ))}
      </SectionLayout.Nav>
      <SectionLayout.Content>
        <div className={styles.Panel}>
          <h2>{current}</h2>
          <p>The selected section&apos;s content.</p>
        </div>
      </SectionLayout.Content>
    </SectionLayout.Root>
  );
}

const meta = {
  title: 'Layout/SectionLayout',
  component: Demo,
  tags: ['autodocs'],
  args: { items: ['Description', 'Settings'], current: 'Description' },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Desktop: Story = {};

export const Mobile: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};

type PlayContext = Parameters<NonNullable<Story['play']>>[0];

const boxes = (canvas: PlayContext['canvas']) => ({
  menu: canvas.getByRole('navigation').getBoundingClientRect(),
  content: canvas.getByRole('heading', { name: 'Description' }).getBoundingClientRect(),
});

const expectMenuAbove = async ({ canvas }: PlayContext) => {
  const { menu, content } = boxes(canvas);
  await expect(menu.bottom).toBeLessThanOrEqual(content.top);
  await expect(menu.left).toBeLessThanOrEqual(content.left);
};

/** A tablet held upright keeps the menu above, so the content has the whole width */
export const Width768: Story = {
  globals: { viewport: { value: 'width768', isRotated: false } },
  play: expectMenuAbove,
};

/** So does a window over half of a large screen */
export const Width960: Story = {
  globals: { viewport: { value: 'width960', isRotated: false } },
  play: expectMenuAbove,
};

export const Width1024: Story = {
  globals: { viewport: { value: 'width1024', isRotated: false } },
  play: async ({ canvas }) => {
    const { menu, content } = boxes(canvas);
    await expect(menu.right).toBeLessThanOrEqual(content.left);
    await expect(menu.top).toBeLessThanOrEqual(content.top);
  },
};

export const ManyItemsOnMobile: Story = {
  args: {
    items: ['Description', 'Settings', 'Members', 'Tasks', 'Calendar', 'Files', 'History', 'Integrations'],
    current: 'Settings',
  },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};

/** The row opens with the current section in sight, and the page stays where it is */
export const LateSectionMobile: Story = {
  args: {
    items: ['Description', 'Settings', 'Members', 'Tasks', 'Calendar', 'Files', 'History', 'Integrations'],
    current: 'Files',
  },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvas }) => {
    const menu = canvas.getByRole('navigation').getBoundingClientRect();
    const entry = canvas.getByRole('link', { name: 'Files' }).getBoundingClientRect();
    await expect(entry.left).toBeGreaterThanOrEqual(menu.left);
    await expect(entry.right).toBeLessThanOrEqual(menu.right);
  },
};

export const LongName: Story = {
  args: {
    items: ['Description', 'Settings for the south garden redesign and the shared allotment beds'],
    current: 'Description',
  },
};

export const KeyboardFocus: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'Settings' })).toHaveFocus();
  },
};

interface GroupDemoProps {
  documents: string[];
  /** The page shown: "Documents" itself, one of the documents, or another section */
  current: string;
  expanded: boolean;
  outdated?: string[];
}

// Owns the current page and the folding, as the menu of a project does
function GroupDemo({ documents, current: initial, expanded: startExpanded, outdated = [] }: GroupDemoProps) {
  const [current, setCurrent] = useState(initial);
  const [expanded, setExpanded] = useState(startExpanded);
  const open = (page: string) => (event: React.MouseEvent) => {
    event.preventDefault();
    setCurrent(page);
    setExpanded((value) => value || page === 'Documents');
  };

  return (
    <SectionLayout.Root>
      <SectionLayout.Nav aria-label="Project sections">
        <SectionLayout.NavGroup
          label="Documents"
          href="#documents"
          icon={<Files />}
          current={current === 'Documents'}
          containsCurrent={documents.includes(current)}
          onClick={open('Documents')}
          expanded={expanded}
          onExpandedChange={setExpanded}
          toggleLabel={expanded ? 'Hide documents' : 'Show documents'}
        >
          {documents.map((name) => (
            <SectionLayout.NavSubItem
              key={name}
              href="#document"
              current={current === name}
              onClick={open(name)}
              mark={outdated.includes(name) ? { icon: <ArchiveX />, text: 'outdated' } : undefined}
            >
              {name}
            </SectionLayout.NavSubItem>
          ))}
        </SectionLayout.NavGroup>
        {['Areas', 'Work items', 'Settings'].map((name) => (
          <SectionLayout.NavItem key={name} href="#section" icon={<FileText />} current={current === name} onClick={open(name)}>
            {name}
          </SectionLayout.NavItem>
        ))}
      </SectionLayout.Nav>
      <SectionLayout.Content>
        <div className={styles.Panel}>
          <h2>{current}</h2>
          <p>The selected page.</p>
        </div>
      </SectionLayout.Content>
    </SectionLayout.Root>
  );
}

const documents = ['Client brief', 'Requirements v1', 'Requirements v2', 'Technical constraints', 'Glossary'];

type GroupStory = StoryObj<GroupDemoProps>;

const groupStory = (args: Partial<GroupDemoProps>, viewport = 'width1280'): GroupStory => ({
  args: { documents, current: 'Areas', expanded: true, ...args },
  render: (props) => <GroupDemo {...props} />,
  globals: { viewport: { value: viewport, isRotated: false } },
});

type GroupPlayContext = Parameters<NonNullable<GroupStory['play']>>[0];

const listOf = (canvas: GroupPlayContext['canvas']) => within(canvas.getByRole('navigation')).getAllByRole('list')[1];

export const GroupFolded: GroupStory = {
  ...groupStory({ expanded: false }),
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.queryByRole('link', { name: 'Glossary' })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: 'Show documents' }));
    await expect(canvas.getByRole('link', { name: 'Glossary' })).toBeVisible();
    // The page stays the same
    await expect(canvas.getByRole('heading', { name: 'Areas' })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Hide documents' }));
    await expect(canvas.queryByRole('link', { name: 'Glossary' })).not.toBeInTheDocument();
  },
};

export const GroupUnfolded: GroupStory = groupStory({});

/** The overview of the section is open */
export const GroupCurrent: GroupStory = groupStory({ current: 'Documents' });

export const GroupEntryCurrent: GroupStory = groupStory({ current: 'Requirements v2' });

/** The section carries a mark of its own, weaker than that of the current page */
export const GroupEntryCurrentWhileFolded: GroupStory = {
  ...groupStory({ current: 'Requirements v2', expanded: false }),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'Documents' })).toHaveAttribute('aria-current', 'true');
  },
};

const longName = 'Requirements for the customer portal, billing, metering and the migration of all existing contracts';

export const GroupLongNames: GroupStory = {
  ...groupStory({ documents: ['Client brief', longName, `${longName} (2)`], current: longName, outdated: [longName] }),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const entry = canvas.getByRole('link', { name: `${longName} outdated` });
    await expect(entry.getBoundingClientRect().height).toBeLessThan(60);
    canvas.getByRole('button', { name: 'Hide documents' }).focus();
    await userEvent.tab();
    await userEvent.tab();
    await expect(entry).toHaveFocus();
    await waitFor(() => expect(within(canvasElement.ownerDocument.body).getByRole('tooltip')).toHaveTextContent(longName));
  },
};

const manyDocuments = Array.from({ length: 50 }, (_, index) => `Document ${index + 1}`);

/** The list scrolls inside itself, the sections below it stay in sight, and the current entry is brought into sight */
export const GroupFiftyEntries: GroupStory = {
  ...groupStory({ documents: manyDocuments, current: 'Document 40' }),
  play: async ({ canvas, canvasElement }) => {
    const view = canvasElement.ownerDocument.defaultView as Window;
    const list = listOf(canvas) as HTMLElement;
    const box = list.getBoundingClientRect();
    const entry = canvas.getByRole('link', { name: 'Document 40' }).getBoundingClientRect();
    await expect(box.height).toBeLessThanOrEqual(view.innerHeight / 2 + 1);
    await expect(entry.top).toBeGreaterThanOrEqual(box.top);
    await expect(entry.bottom).toBeLessThanOrEqual(box.bottom + 1);
    await expect(view.scrollY).toBe(0);
    await expect(canvas.getByRole('link', { name: 'Settings' }).getBoundingClientRect().bottom).toBeLessThanOrEqual(view.innerHeight);
  },
};

export const GroupEntryWithMark: GroupStory = {
  ...groupStory({ outdated: ['Requirements v1'] }),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'Requirements v1 outdated' })).toBeVisible();
  },
};

export const GroupKeyboardFocus: GroupStory = {
  ...groupStory({}),
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'Documents' })).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Hide documents' })).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'Client brief' })).toHaveFocus();
  },
};

const expectNoSecondLevel = async ({ canvas }: GroupPlayContext) => {
  await expect(canvas.getByRole('link', { name: 'Documents' })).toHaveAttribute('aria-current', 'true');
  await expect(canvas.queryByRole('button')).not.toBeInTheDocument();
  await expect(canvas.queryByRole('link', { name: 'Glossary' })).not.toBeInTheDocument();
};

/** Below 1024 points the menu is a row without a second level, and the section carries the mark */
export const GroupWidth960: GroupStory = { ...groupStory({ current: 'Glossary' }, 'width960'), play: expectNoSecondLevel };

export const GroupMobile: GroupStory = { ...groupStory({ current: 'Glossary' }, 'mobile1'), play: expectNoSecondLevel };

interface TwoGroupsDemoProps {
  documents: string[];
  current: string;
  /** Something above the menu and a long page, as around a project */
  inPage?: boolean;
}

const settings = [
  { name: 'General', icon: <SlidersHorizontal /> },
  { name: 'Estimation', icon: <Calculator /> },
  { name: 'Risk rating', icon: <ShieldAlert /> },
  { name: 'Warranty', icon: <Wrench /> },
];

function TwoGroupsDemo({ documents: names, current: initial, inPage = false }: TwoGroupsDemoProps) {
  const [current, setCurrent] = useState(initial);
  const [folded, setFolded] = useState<readonly string[]>([]);
  const open = (page: string) => (event: React.MouseEvent) => {
    event.preventDefault();
    setCurrent(page);
  };
  const groupProps = (label: string, entries: readonly string[]) => ({
    label,
    href: '#section',
    current: current === label,
    containsCurrent: entries.includes(current),
    onClick: open(label),
    expanded: !folded.includes(label),
    onExpandedChange: (expanded: boolean) => setFolded((all) => (expanded ? all.filter((other) => other !== label) : [...all, label])),
    toggleLabel: `${folded.includes(label) ? 'Show' : 'Hide'} ${label.toLowerCase()}`,
  });

  return (
    <>
      {inPage && <div className={styles.Above} />}
      <SectionLayout.Root>
        <SectionLayout.Nav aria-label="Project sections">
          <SectionLayout.NavGroup {...groupProps('Documents', names)} icon={<Files />}>
            {names.map((name) => (
              <SectionLayout.NavSubItem key={name} href="#document" current={current === name} onClick={open(name)}>
                {name}
              </SectionLayout.NavSubItem>
            ))}
          </SectionLayout.NavGroup>
          {['Boundaries', 'Areas', 'Work items', 'Risks'].map((name) => (
            <SectionLayout.NavItem key={name} href="#section" icon={<FileText />} current={current === name} onClick={open(name)}>
              {name}
            </SectionLayout.NavItem>
          ))}
          <SectionLayout.NavGroup
            {...groupProps(
              'Settings',
              settings.map(({ name }) => name),
            )}
            icon={<Settings />}
          >
            {settings.map(({ name, icon }) => (
              <SectionLayout.NavSubItem key={name} href="#page" icon={icon} current={current === name} onClick={open(name)}>
                {name}
              </SectionLayout.NavSubItem>
            ))}
          </SectionLayout.NavGroup>
        </SectionLayout.Nav>
        <SectionLayout.Content>
          <div className={cx(styles.Panel, inPage && styles.Tall)}>
            <h2>{current}</h2>
            <p>The selected page.</p>
          </div>
        </SectionLayout.Content>
      </SectionLayout.Root>
    </>
  );
}

type TwoGroupsStory = StoryObj<TwoGroupsDemoProps>;

const twoGroupsStory = (args: Partial<TwoGroupsDemoProps>, viewport = 'width1280'): TwoGroupsStory => ({
  args: { documents: documents.slice(0, 3), current: 'Warranty', ...args },
  render: (props) => <TwoGroupsDemo {...props} />,
  globals: { viewport: { value: viewport, isRotated: false } },
});

/** Entries of a fixed kind have icons, documents have none */
export const GroupWithIcons: TwoGroupsStory = {
  ...twoGroupsStory({}),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'Warranty' })).toHaveAttribute('aria-current', 'page');
    const menu = canvas.getByRole('navigation');
    // Everything fits, so nothing scrolls
    await expect(menu.scrollHeight).toBe(menu.clientHeight);
  },
};

export const GroupWithIconsMobile: TwoGroupsStory = {
  ...twoGroupsStory({}, 'mobile1'),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'Settings' })).toHaveAttribute('aria-current', 'true');
    await expect(canvas.queryByRole('link', { name: 'Warranty' })).not.toBeInTheDocument();
  },
};

/** The menu takes the room below its top edge, scrolls inside itself, and opens with the current entry in sight */
export const TallerThanRoom: TwoGroupsStory = {
  ...twoGroupsStory({ documents: manyDocuments, inPage: true }),
  play: async ({ canvas, canvasElement }) => {
    const view = canvasElement.ownerDocument.defaultView as Window;
    const menu = canvas.getByRole('navigation');
    const box = () => menu.getBoundingClientRect();
    const entry = canvas.getByRole('link', { name: 'Warranty' }).getBoundingClientRect();
    await expect(view.scrollY).toBe(0);
    await expect(menu.scrollHeight).toBeGreaterThan(menu.clientHeight);
    await expect(box().bottom).toBeLessThan(view.innerHeight);
    await expect(entry.top).toBeGreaterThanOrEqual(box().top);
    await expect(entry.bottom).toBeLessThanOrEqual(box().bottom);
  },
};

/** The menu grows while the page is scrolled down, and shrinks on the way back */
export const TallerThanRoomScrolled: TwoGroupsStory = {
  ...twoGroupsStory({ documents: manyDocuments, inPage: true }),
  play: async ({ canvas, canvasElement }) => {
    const view = canvasElement.ownerDocument.defaultView as Window;
    const box = () => canvas.getByRole('navigation').getBoundingClientRect();
    const heightAtTop = box().height;

    // In the middle of the page and at its end
    for (const position of [view.innerHeight / 2, view.document.documentElement.scrollHeight]) {
      view.scrollTo(0, position);
      await waitFor(() => expect(box().height).toBeGreaterThan(heightAtTop));
      await expect(box().top).toBeGreaterThanOrEqual(0);
      await expect(box().bottom).toBeLessThan(view.innerHeight);
    }

    view.scrollTo(0, 0);
    await waitFor(() => expect(box().height).toBe(heightAtTop));
  },
};
