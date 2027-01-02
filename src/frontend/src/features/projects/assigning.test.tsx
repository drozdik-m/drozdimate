import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { routeTree } from '@/app/router/routes';
import type { SortableTreeRootProps } from '@/components/ui/SortableTree';
import { anonymousUser, currentUser, problem, server } from '@/test/msw';
import { goToSection } from '@/test/projectMenu';
import { boundary } from '@/test/boundariesServer';
import { areaId, estimated, projectId, projectServers, type ProjectContent } from '@/test/projectServers';
import { renderWithRouter } from '@/test/renderWithRouter';
import { risk } from '@/test/risksServer';
import { module } from '@/test/variantsServer';

// jsdom has no layout, so a drag cannot run here (the SortableTree stories drag in a browser, also by keyboard).
// The real tree renders; this only records its props, so a test can make the drop happen
const tree = vi.hoisted(() => ({ root: undefined as SortableTreeRootProps | undefined }));
vi.mock('@/components/ui/SortableTree', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/ui/SortableTree')>();
  const { createElement } = await import('react');
  function RecordingRoot(props: SortableTreeRootProps) {
    tree.root = props;
    return createElement(actual.SortableTree.Root, props);
  }
  return { ...actual, SortableTree: { ...actual.SortableTree, Root: RecordingRoot } };
});

// A request without an answer is repeated at once instead of after seconds
vi.mock('@/lib/api/idempotency', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/idempotency')>()),
  repeatDelays: [0, 0],
}));

/** Login page (Sign-in), Help, and Photos with Upload (Sign-in) and Storage (Payments) below it */
function sample() {
  const signIn = module('Sign-in', { color: 'violet' });
  const payments = module('Payments', { color: 'indigo' });
  const photos = estimated('Photos', null, null);
  const items = {
    login: estimated('Login page', null, [1, 2, 3], signIn),
    help: estimated('Help', null, [1, 2, 3]),
    photos,
    upload: estimated('Upload', photos, [1, 2, 3], signIn),
    storage: estimated('Storage', photos, [1, 2, 3], payments),
  };
  return { signIn, payments, items, content: { modules: [signIn, payments], workItems: Object.values(items) } };
}

type Section = 'work-items' | 'risks' | 'boundaries';

async function start(content: ProjectContent, prepare?: () => void, section: Section = 'work-items', firstRow = 'Help') {
  const fake = projectServers(content);
  prepare?.();
  const app = renderWithRouter(routeTree, { initialPath: `/projects/${projectId}/${section}` });
  // The first page of this file also loads the app, which takes longer on a busy computer
  await screen.findByRole('button', { name: `Move ${firstRow}` }, { timeout: 4000 });
  return { ...app, fake };
}

// jsdom knows no container queries, so a chip counts as hidden and has no name there. Its row and its label tell which one it is
const chips = () => [...document.querySelectorAll<HTMLElement>('button[data-part="module"]')];
const labelOf = (button: HTMLElement) => button.getAttribute('aria-label') ?? '';
const chip = (entry: string) => {
  const found = chips().find((button) => labelOf(button).startsWith(`Module of ${entry}: `));
  if (!found) throw new Error(`No chip at ${entry}`);
  return found;
};
const findChip = (entry: string) => waitFor(() => chip(entry));
const moduleOf = (entry: string) => labelOf(chip(entry)).slice(`Module of ${entry}: `.length);
// By script, because a hidden button takes no click of a pointer
const open = async (entry: string) => {
  const button = await findChip(entry);
  act(() => button.click());
  // Toasts are dialogs too
  await screen.findByRole('dialog', { name: `Module of ${entry}` });
};
const choices = () => screen.getAllByRole('option').map((option) => option.textContent);
const drop = (id: string, parentId: string | null, afterId: string | null = null) => act(() => tree.root?.onMove({ id, groupId: areaId, parentId, afterId }));
const undo = async (title: string | RegExp) => {
  await screen.findByText(title);
  const buttons = screen.getAllByRole('button', { name: 'Undo', hidden: true });
  await userEvent.click(buttons[buttons.length - 1]);
};

beforeEach(() => {
  tree.root = undefined;
  window.localStorage.clear();
});

describe('a project without modules', () => {
  it('looks as before', async () => {
    await start({ workItems: [estimated('Help', null, [1, 2, 3])] });

    expect(chips()).toEqual([]);
    expect(screen.queryByRole('columnheader', { name: 'Module', hidden: true })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Help', hidden: true }));
    expect(screen.queryByRole('menuitem', { name: 'Module' })).not.toBeInTheDocument();
  });

  it('looks the same while the modules are not known, and the items stay usable', async () => {
    const { content, items } = sample();
    const { fake } = await start(content, () => server.use(http.get('*/api/projects/:id/modules', () => problem(500))));

    expect(chips()).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Help' }));
    await userEvent.keyboard('{Control>}a{/Control}Support{Enter}');
    await waitFor(() => expect(fake.workItems.find(items.help.id)?.name).toBe('Support'));
  });
});

describe('the chip of a work item', () => {
  it('shows an own module, a followed one and none', async () => {
    const { signIn, items, content } = sample();
    await start({ ...content, workItems: [{ ...items.photos, moduleId: signIn.id }, { ...items.upload, moduleId: null }, items.help] });

    await findChip('Photos');
    expect(moduleOf('Photos')).toBe('Sign-in');
    expect(moduleOf('Upload')).toBe('Sign-in, from Photos');
    expect(moduleOf('Help')).toBe('none');
    expect(screen.getByRole('columnheader', { name: 'Module', hidden: true })).toBeInTheDocument();
  });

  it('assigns at once by typing a part of the name, and gives the focus back', async () => {
    const { payments, items, content } = sample();
    const { fake } = await start(content);
    await open('Help');
    expect(choices()).toEqual(['Sign-in', 'Payments', 'No module', 'New module…']);
    await userEvent.keyboard('aym{Enter}');

    expect(moduleOf('Help')).toBe('Payments');
    await waitFor(() => expect(fake.workItems.find(items.help.id)?.moduleId).toBe(payments.id));
    await waitFor(() => expect(chip('Help')).toHaveFocus());
  });

  it('takes the module away with "No module"', async () => {
    const { items, content } = sample();
    const { fake } = await start(content);
    await open('Login page');
    expect(screen.getByRole('option', { name: 'Sign-in' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(screen.getByRole('option', { name: 'No module' }));

    expect(moduleOf('Login page')).toBe('none');
    await waitFor(() => expect(fake.workItems.find(items.login.id)?.moduleId).toBeNull());
  });

  it('leads from a followed module to the item it comes from', async () => {
    const { signIn, items, content } = sample();
    await start({ ...content, workItems: [{ ...items.photos, moduleId: signIn.id }, { ...items.upload, moduleId: null }, items.help] });
    await open('Upload');

    expect(screen.getByText('Comes from “Photos”. Change it there.')).toBeInTheDocument();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Show “Photos”' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Move Photos' })).toHaveFocus());
  });

  it('is in the menu of the row too', async () => {
    const { content } = sample();
    await start(content);
    await findChip('Help');
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Help', hidden: true }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Module' }));

    expect(await screen.findByRole('option', { name: 'Sign-in' })).toBeInTheDocument();
  });
});

describe('"New module…"', () => {
  const openNew = async (entry: string, name: string) => {
    await open(entry);
    await userEvent.click(screen.getByRole('option', { name: 'New module…' }));
    await userEvent.type(await screen.findByRole('textbox', { name: `Name of the new module for ${entry}` }), name);
  };

  it('adds the module and assigns it in one step', async () => {
    const { items, content } = sample();
    const { fake } = await start(content);
    await openNew('Help', 'Support');
    await userEvent.keyboard('{Enter}');

    await waitFor(() => expect(moduleOf('Help')).toBe('Support'));
    await waitFor(() => expect(fake.workItems.find(items.help.id)?.moduleId).toBe(fake.variants.byName('Support').id));
    expect(screen.queryByRole('textbox', { name: /Name of the new module/ })).not.toBeInTheDocument();
  });

  it('refuses a name that is taken', async () => {
    const { content } = sample();
    const { fake } = await start(content);
    await openNew('Help', 'sign-IN{Enter}');

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(fake.variants.state.sent).toEqual([]);
  });

  it('stays open with the reason when the server refuses the name, and leaves no module behind', async () => {
    const { content } = sample();
    const { fake } = await start(content);
    fake.variants.fail('add', { status: 400, code: 'ModuleNameTaken' });
    await openNew('Help', 'Support{Enter}');

    expect(await screen.findByText('Another module has this name.', { selector: '[role="alert"], [role="alert"] *' })).toBeInTheDocument();
    expect(moduleOf('Help')).toBe('none');
    expect(fake.workItems.state.sent).toEqual([]);
    await userEvent.keyboard('{Escape}');
    await open('Help');
    expect(choices()).toEqual(['Sign-in', 'Payments', 'No module', 'New module…']);
  });

  it('goes on when the section is left', async () => {
    const { items, content } = sample();
    const { fake } = await start(content);
    const release = fake.variants.hold();
    await openNew('Help', 'Support{Enter}');
    await userEvent.keyboard('{Escape}');
    void goToSection('Risks');
    release();

    await waitFor(() => expect(fake.workItems.find(items.help.id)?.moduleId).toBe(fake.variants.byName('Support').id));
  });

  it('says when the module was added, but not assigned, and tries again', async () => {
    const { items, content } = sample();
    const { fake } = await start(content);
    fake.workItems.fail('assign', { status: 409, code: 'ProjectBusy' });
    await openNew('Help', 'Support{Enter}');

    expect(await screen.findByText('“Support” was added, but not assigned.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again', hidden: true }));
    await waitFor(() => expect(fake.workItems.find(items.help.id)?.moduleId).toBe(fake.variants.byName('Support').id));
  });
});

describe('a branch', () => {
  it('takes over the items below it, and "Undo" gives them back their modules', async () => {
    const { content } = sample();
    const { fake } = await start(content);
    await open('Photos');
    await userEvent.click(screen.getByRole('option', { name: 'Payments' }));

    expect(moduleOf('Upload')).toBe('Payments, from Photos');
    await undo('2 items below now follow “Payments”.');
    expect([moduleOf('Photos'), moduleOf('Upload'), moduleOf('Storage')]).toEqual(['none', 'Sign-in', 'Payments']);
    await waitFor(() => expect(fake.workItems.state.items.filter(({ moduleId }) => moduleId !== null)).toHaveLength(3));
  });

  it('says how many items the undo left as they are', async () => {
    const { content } = sample();
    const { fake } = await start(content);
    await open('Photos');
    await userEvent.click(screen.getByRole('option', { name: 'Payments' }));
    await screen.findByText('2 items below now follow “Payments”.');
    fake.variants.byOther.remove('Sign-in');
    await undo('2 items below now follow “Payments”.');

    expect(await screen.findByText('1 item was changed meanwhile and stays as it is.')).toBeInTheDocument();
  });
});

describe('a move', () => {
  it('says which module the item has now, and brings all back with "Undo"', async () => {
    const { items, content } = sample();
    const { fake } = await start(content);
    await findChip('Help');
    drop(items.photos.id, items.login.id);

    expect(moduleOf('Storage')).toBe('Sign-in, from Login page');
    expect(await screen.findByText('2 items lost their own module.')).toBeInTheDocument();
    await undo('“Photos” now belongs to “Sign-in”.');
    await waitFor(() => expect([moduleOf('Photos'), moduleOf('Upload'), moduleOf('Storage')]).toEqual(['none', 'Sign-in', 'Payments']));
    await waitFor(() => expect(fake.workItems.find(items.photos.id)?.parentWorkItemId).toBeNull());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Move Photos' })).toHaveFocus());
  });

  it('says so when the former place is gone', async () => {
    const { items, content } = sample();
    const { fake } = await start(content);
    await findChip('Help');
    drop(items.storage.id, items.login.id);
    await screen.findByText('1 item lost its own module.');
    fake.workItems.state.items = fake.workItems.state.items.filter(({ id }) => id !== items.photos.id && id !== items.upload.id);
    await undo('“Storage” now belongs to “Sign-in”.');

    expect(await screen.findByText('“Storage” was not moved')).toBeInTheDocument();
    await waitFor(() => expect(moduleOf('Storage')).toBe('Sign-in, from Login page'));
    expect(fake.workItems.state.sent.map(({ action }) => action)).not.toContain('restoreModules');
  });
});

describe('someone else, and the session', () => {
  it('takes the choice back when the module is gone, and offers the modules that are left', async () => {
    const { content } = sample();
    const { fake } = await start(content);
    await findChip('Help');
    fake.variants.byOther.remove('Payments');
    await open('Help');
    await userEvent.click(screen.getByRole('option', { name: 'Payments' }));

    expect(await screen.findByText('This module no longer exists.')).toBeInTheDocument();
    expect(moduleOf('Help')).toBe('none');
    await open('Help');
    await waitFor(() => expect(choices()).toEqual(['Sign-in', 'No module', 'New module…']));
  });

  it('loads the modules again when an item has one that is not known', async () => {
    const { items, content } = sample();
    const { fake } = await start(content);
    await findChip('Help');
    const added = module('Reports');
    fake.variants.state.modules = [...fake.variants.state.modules, added];
    fake.workItems.byOther.assign('Login page', added.id);
    // A conflict loads the items again
    await open('Login page');
    await userEvent.click(screen.getByRole('option', { name: 'No module' }));

    await waitFor(() => expect(moduleOf('Login page')).toBe('Reports'));
    expect(fake.workItems.find(items.login.id)?.moduleId).toBe(added.id);
  });

  it('waits for the same person after the end of the session', async () => {
    const { payments, items, content } = sample();
    const { fake } = await start(content);
    await findChip('Help');
    server.use(anonymousUser());
    fake.workItems.fail('assign', { status: 401 });
    await open('Help');
    await userEvent.click(screen.getByRole('option', { name: 'Payments' }));

    const banner = await screen.findByRole('region', { name: 'Session ended' });
    expect(moduleOf('Help')).toBe('Payments');
    server.use(currentUser());
    await userEvent.click(within(banner).getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(fake.workItems.find(items.help.id)?.moduleId).toBe(payments.id));
  });
});

/** What the lists of risks and boundaries have in common */
describe.each(['risks', 'boundaries'] as const)('the chip in the list of %s', (section) => {
  const sampleOf = () => {
    const { signIn, payments, content } = sample();
    const entries = [
      { text: 'Own', moduleId: signIn.id },
      { text: 'Free', moduleId: null },
    ];
    return {
      signIn,
      payments,
      content: {
        ...content,
        risks: entries.map(({ text, moduleId }) => risk(text, { moduleId })),
        boundaries: entries.map(({ text, moduleId }) => boundary('assumption', text, { moduleId })),
      },
    };
  };
  const startList = async (content: ProjectContent) => {
    const { fake, ...app } = await start(content, undefined, section, 'Own');
    return { ...app, fake, list: fake[section] };
  };

  it('is missing without modules', async () => {
    const { content } = sampleOf();
    await startList({ ...content, modules: [] });

    expect(chips()).toEqual([]);
  });

  it('shows an own module and none, assigns at once and gives the focus back', async () => {
    const { payments, content } = sampleOf();
    const { list } = await startList(content);
    await findChip('Own');
    expect([moduleOf('Own'), moduleOf('Free')]).toEqual(['Sign-in', 'none']);
    await open('Free');
    await userEvent.keyboard('aym{Enter}');

    await waitFor(() => expect(moduleOf('Free')).toBe('Payments'));
    await waitFor(() => expect(list.byText('Free').moduleId).toBe(payments.id));
    await waitFor(() => expect(chip('Free')).toHaveFocus());
  });

  it('is in the menu of the row too, and takes the module away', async () => {
    const { content } = sampleOf();
    const { list } = await startList(content);
    await findChip('Own');
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Own', hidden: true }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Module' }));
    await userEvent.click(await screen.findByRole('option', { name: 'No module' }));

    expect(moduleOf('Own')).toBe('none');
    await waitFor(() => expect(list.byText('Own').moduleId).toBeNull());
  });

  it('adds a module and assigns it in one step', async () => {
    const { content } = sampleOf();
    const { fake, list } = await startList(content);
    await open('Free');
    await userEvent.click(screen.getByRole('option', { name: 'New module…' }));
    await userEvent.type(await screen.findByRole('textbox', { name: 'Name of the new module for Free' }), 'Support{Enter}');

    await waitFor(() => expect(moduleOf('Free')).toBe('Support'));
    await waitFor(() => expect(list.byText('Free').moduleId).toBe(fake.variants.byName('Support').id));
  });

  it('takes a refused assignment back and says why', async () => {
    const { payments, content } = sampleOf();
    const { list } = await startList(content);
    await findChip('Own');
    list.byOther.assign('Own', payments.id);
    await open('Own');
    await userEvent.click(screen.getByRole('option', { name: 'No module' }));

    expect(await screen.findByText('Someone else has changed the module meanwhile.')).toBeInTheDocument();
    await waitFor(() => expect(moduleOf('Own')).toBe('Payments'));
  });

  it.each([
    ['comes back with the undo of a delete', false, 'Sign-in'],
    ['does not come back when the module is gone by then', true, 'none'],
  ])('%s', async (_, isModuleGone, expected) => {
    const { content } = sampleOf();
    const { fake, list } = await startList(content);
    await findChip('Own');
    await userEvent.click(screen.getByRole('button', { name: 'Delete Own', hidden: true }));
    await waitFor(() => expect(list.state.items).toHaveLength(1));
    if (isModuleGone) {
      fake.variants.byOther.remove('Sign-in');
    }
    await undo('Deleted “Own”');

    await screen.findByText('Restored “Own”');
    expect(moduleOf('Own')).toBe(expected);
    expect(screen.queryAllByText('Restored without its module, which no longer exists.')).toHaveLength(isModuleGone ? 1 : 0);
  });
});

describe('a risk that is linked to a work item', () => {
  const linked = () => {
    const { signIn, payments, items, content } = sample();
    const photos = { ...items.photos, moduleId: signIn.id };
    const upload = { ...items.upload, moduleId: null };
    return {
      signIn,
      payments,
      upload,
      content: {
        ...content,
        workItems: [photos, upload, items.help],
        risks: [
          risk('Abuse', { workItemId: upload.id, moduleId: payments.id }),
          risk('Questions', { workItemId: items.help.id, moduleId: payments.id }),
        ],
      },
    };
  };

  it('follows the module of the item, or the one the item follows, and else has its own', async () => {
    await start(linked().content, undefined, 'risks', 'Abuse');
    await findChip('Abuse');

    expect(moduleOf('Abuse')).toBe('Sign-in, from Photos');
    expect(moduleOf('Questions')).toBe('Payments');
  });

  it('leads to the work item its module comes from', async () => {
    const { router } = await start(linked().content, undefined, 'risks', 'Abuse');
    await open('Abuse');
    expect(screen.getByText('Comes from “Photos”. Change it there.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Show “Photos”' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${projectId}/work-items`));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Move Photos' })).toHaveFocus());
  });

  it('has its own module again when the link is removed', async () => {
    const { content } = linked();
    const { fake } = await start(content, undefined, 'risks', 'Abuse');
    await findChip('Abuse');
    fake.risks.byOther.edit('Abuse', { workItemId: null });
    // Any refused change loads the list again
    fake.risks.fail('move', { status: 409, code: 'RiskMoveTargetChanged' });
    act(() => tree.root?.onMove({ id: fake.risks.byText('Abuse').id, groupId: 'risks', parentId: null, afterId: null }));

    await waitFor(() => expect(moduleOf('Abuse')).toBe('Payments'));
  });

  it('says which work item it follows by then', async () => {
    const { content } = linked();
    const { fake } = await start(content, undefined, 'risks', 'Abuse');
    await findChip('Questions');
    fake.workItems.byOther.assign('Help', fake.variants.byName('Sign-in').id);
    await open('Questions');
    await userEvent.click(screen.getByRole('option', { name: 'No module' }));

    expect(await screen.findByText('Its module now comes from “Help”.')).toBeInTheDocument();
    await waitFor(() => expect(moduleOf('Questions')).toBe('Sign-in, from Help'));
  });
});

/** The rows of the mode, and the bar above them */
const target = (entry: string) => screen.getByRole('button', { name: new RegExp(`^(Assign .+ to|Remove the module of) ${entry}$`) });
const startSeveral = async () => userEvent.click(await screen.findByRole('button', { name: 'Assign several' }));
const pick = (module: string) => userEvent.click(screen.getByRole('radio', { name: module, hidden: true }));
const bar = () => screen.queryByRole('toolbar', { name: 'Assign several' });
const isPicked = (module: string) => screen.getByRole('radio', { name: module, hidden: true }).getAttribute('aria-checked') === 'true';

describe.each(['work-items', 'risks', 'boundaries'] as const)('"Assign several" in %s', (section) => {
  const entries = Array.from({ length: 20 }, (_, index) => `Entry ${index + 1}`);
  const startList = async (modules = true) => {
    const { signIn, payments } = sample();
    const own = (index: number) => (index === 0 ? signIn.id : null);
    const { fake, ...app } = await start(
      {
        modules: modules ? [signIn, payments] : [],
        workItems: entries.map((name, index) => ({ ...estimated(name, null, [1, 2, 3]), moduleId: own(index) })),
        risks: entries.map((text, index) => risk(text, { moduleId: own(index) })),
        boundaries: entries.map((text, index) => boundary('assumption', text, { moduleId: own(index) })),
      },
      undefined,
      section,
      'Entry 1',
    );
    const list = fake[section === 'work-items' ? 'workItems' : section];
    return { ...app, signIn, payments, list, sent: () => list.state.sent.filter((request) => request.action === 'assign').length };
  };

  it('is missing without modules', async () => {
    await startList(false);
    expect(screen.queryByRole('button', { name: 'Assign several' })).not.toBeInTheDocument();
  });

  it('assigns 20 entries with one press each, by mouse and by keyboard', async () => {
    const { payments, list, sent } = await startList();
    await startSeveral();
    expect(isPicked('Sign-in')).toBe(true);
    await pick('Payments');

    for (const entry of entries.slice(0, 10)) {
      await userEvent.click(target(entry));
    }
    expect(moduleOf('Entry 10')).toBe('Payments');
    // Goes on from the row that was pressed last
    for (let index = 10; index < 20; index++) {
      await userEvent.keyboard(index % 2 === 0 ? '{ArrowDown}{Enter}' : '{ArrowDown} ');
    }
    expect(screen.getByText('Entry 20: Payments', { selector: '[role="status"]' })).toBeInTheDocument();
    await waitFor(() => expect(list.state.items.every(({ moduleId }) => moduleId === payments.id)).toBe(true), { timeout: 4000 });
    expect(sent()).toBe(20);
  }, 20_000);

  it('leaves an entry alone that has the module already, and takes modules away with "No module"', async () => {
    const { list, sent } = await startList();
    await startSeveral();
    await userEvent.click(target('Entry 1'));
    expect(screen.getByText('Entry 1: Sign-in', { selector: '[role="status"]' })).toBeInTheDocument();
    expect(sent()).toBe(0);

    await pick('No module');
    await userEvent.click(target('Entry 1'));
    expect(moduleOf('Entry 1')).toBe('none');
    expect(screen.getByText('Entry 1: no module', { selector: '[role="status"]' })).toBeInTheDocument();
    await waitFor(() => expect(list.state.items[0].moduleId).toBeNull());
  });

  it('offers no editing, dragging and actions until "Done" or Escape, which give the focus back', async () => {
    await startList();
    await startSeveral();
    const usable = () => [...(target('Entry 2').closest('[data-work-item], [data-text-row]')?.querySelectorAll('button') ?? [])].filter((button) => !button.closest('[inert]'));
    // The chip, the handle and everything else of the row are off
    expect(usable()).toEqual([target('Entry 2')]);

    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(bar()).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Assign several' })).toHaveFocus());

    await startSeveral();
    await userEvent.click(target('Entry 2'));
    await userEvent.keyboard('{Escape}');
    expect(bar()).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Move Entry 2' })).toHaveFocus());
  });

  it('stores an open text first, and does not start while one is too long', async () => {
    const { list } = await startList();
    await findChip('Entry 1');
    await userEvent.click(screen.getByRole('button', { name: 'Edit Entry 2' }));
    await userEvent.keyboard('{Control>}a{/Control}');
    await userEvent.paste('x'.repeat(501));
    await startSeveral();
    expect(await screen.findByText('Finish the open text first')).toBeInTheDocument();
    expect(bar()).not.toBeInTheDocument();

    await userEvent.click(document.querySelector<HTMLElement>('textarea, input[maxlength], [data-part="name"] input') as HTMLElement);
    await userEvent.keyboard('{Control>}a{/Control}Changed');
    await startSeveral();
    expect(bar()).toBeInTheDocument();
    await waitFor(() => expect(JSON.stringify(list.state.items[1])).toContain('Changed'));
  });

  it('goes on storing when the section is left', async () => {
    const { list, signIn } = await startList();
    await startSeveral();
    const release = list.hold();
    await userEvent.click(target('Entry 2'));
    await userEvent.click(target('Entry 3'));
    void goToSection('Summary');
    await waitFor(() => expect(bar()).not.toBeInTheDocument());
    release();

    await waitFor(() => expect(list.state.items.slice(0, 3).map(({ moduleId }) => moduleId)).toEqual([signIn.id, signIn.id, signIn.id]));
  });
});

describe('"Assign several" and entries that follow', () => {
  it('says where the module of an item comes from, and changes nothing', async () => {
    const { signIn, items, content } = sample();
    const { fake } = await start({ ...content, workItems: [{ ...items.photos, moduleId: signIn.id }, { ...items.upload, moduleId: null }, items.help] });
    await startSeveral();
    await pick('Payments');
    await userEvent.click(target('Upload'));

    expect(await screen.findByText('Upload follows “Photos”.')).toBeInTheDocument();
    expect(moduleOf('Upload')).toBe('Sign-in, from Photos');
    expect(fake.workItems.state.sent).toEqual([]);
  });

  it('says it for a risk too', async () => {
    const { items, content } = sample();
    const { fake } = await start({ ...content, risks: [risk('Abuse', { workItemId: items.login.id })] }, undefined, 'risks', 'Abuse');
    await startSeveral();
    await userEvent.click(target('Abuse'));

    expect(await screen.findByText('Abuse follows “Login page”.')).toBeInTheDocument();
    expect(fake.risks.state.sent).toEqual([]);
  });

  it('takes over the items below a branch, with "Undo", and still folds it', async () => {
    const { content } = sample();
    await start(content);
    await startSeveral();
    await pick('Payments');
    await userEvent.click(target('Photos'));
    expect(moduleOf('Upload')).toBe('Payments, from Photos');
    await undo('2 items below now follow “Payments”.');
    expect([moduleOf('Photos'), moduleOf('Upload'), moduleOf('Storage')]).toEqual(['none', 'Sign-in', 'Payments']);

    act(() => target('Photos').focus());
    await userEvent.keyboard('{ArrowLeft}');
    await waitFor(() => expect(screen.queryByRole('button', { name: /Upload$/ })).not.toBeInTheDocument());
    await userEvent.keyboard('{ArrowRight}');
    expect(await screen.findByRole('button', { name: 'Assign Payments to Upload' })).toBeInTheDocument();
    expect(bar()).toBeInTheDocument();
  });
});
