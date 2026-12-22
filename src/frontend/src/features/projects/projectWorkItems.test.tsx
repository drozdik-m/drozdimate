import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { routeTree } from '@/app/router/routes';
import type { SortableTreeRootProps } from '@/components/ui/SortableTree';
import type { components } from '@/lib/api/schema';
import { setSignInNavigator } from '@/lib/api/signIn';
import { anonymousUser, currentUser, problem, projectList, server } from '@/test/msw';
import { renderWithRouter } from '@/test/renderWithRouter';
import { workItem, workItemsServer } from '@/test/workItemsServer';
import type { WorkItem } from './api';
import { flattenWorkItems, rowsOfArea } from './workItems/workItemTree';

// jsdom has no layout, so a drag cannot run here (the SortableTree stories drag in a browser).
// The real tree renders; this only records its props, so a test can make the drop happen
const tree = vi.hoisted(() => ({ root: undefined as SortableTreeRootProps | undefined }));
vi.mock('@/components/ui/SortableTree', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/ui/SortableTree')>();
  const { createElement } = await import('react');
  function RecordingRoot(props: SortableTreeRootProps) {
    if (props.groups[0]?.id !== 'lost') {
      tree.root = props;
    }
    return createElement(actual.SortableTree.Root, props);
  }
  return { ...actual, SortableTree: { ...actual.SortableTree, Root: RecordingRoot } };
});

// A request without an answer is repeated at once instead of after seconds
vi.mock('@/lib/api/idempotency', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/idempotency')>()),
  repeatDelays: [0, 0],
}));

const projectId = '0193f0b6-0000-7000-8000-000000000001';
const path = `/projects/${projectId}/work-items`;
const analysis = '0193f0d0-0000-7000-8000-0000000000a1';
const design = '0193f0d0-0000-7000-8000-0000000000a2';
const project: components['schemas']['ProjectModel'] = { id: projectId, name: 'Shop', description: '', version: 'v1' };

/** Login (Form (Fields), Reset), Report in Analysis; Sketches in Design */
function sample() {
  const login = workItem('Login', analysis);
  const form = workItem('Form', analysis, login.id, 'Two fields.\n\nAnd a button.');
  const fields = workItem('Fields', analysis, form.id);
  const reset = workItem('Reset', analysis, login.id);
  const report = workItem('Report', analysis);
  const sketches = workItem('Sketches', design);
  return [login, form, fields, reset, report, sketches];
}

interface StartOptions {
  areas?: { id: string; name: string }[];
  at?: string;
}

async function start(items: readonly WorkItem[] = [], { areas = [{ id: analysis, name: 'Analysis' }, { id: design, name: 'Design' }], at = path }: StartOptions = {}) {
  const fake = workItemsServer(items);
  const api = { areas, projectStatus: 200 };
  server.use(
    currentUser(),
    projectList(),
    http.get('*/api/projects/:id', () => (api.projectStatus === 200 ? HttpResponse.json(project) : problem(api.projectStatus))),
    http.get('*/api/projects/:id/areas', () =>
      api.projectStatus === 200
        ? HttpResponse.json({
            version: 'list-v1',
            shareTotal: 100,
            sharesComplete: true,
            items: api.areas.map((area, index) => ({ ...area, description: '', targetWorkloadShare: 100 / api.areas.length, position: index + 1, version: `${area.id}-v1` })),
          })
        : problem(api.projectStatus),
    ),
    ...fake.handlers,
  );
  const app = renderWithRouter(routeTree, { initialPath: at });
  await screen.findByRole('heading', { level: 1, name: 'Shop' });
  if (at === path) {
    await screen.findByRole('heading', { level: 2, name: 'Work items' });
    await waitFor(() => expect(screen.queryByText('Loading the work items…')).not.toBeInTheDocument());
  }
  return { ...app, fake, api: api };
}

const rowElement = (name: string) => {
  const row = screen.getByRole('button', { name: `Move ${name}` }).closest<HTMLElement>('[data-work-item]');
  if (!row) throw new Error(`No row ${name}`);
  return row;
};

/** The visible rows of an area with a dash per level below the first */
const shown = (area = 'Analysis') =>
  within(screen.queryByRole('list', { name: `Work items of ${area}` }) ?? document.createElement('ul'))
    .queryAllByRole('button', { name: /^Move / })
    .map((handle) => {
      const row = handle.closest<HTMLElement>('[data-work-item]');
      return '-'.repeat(Number(row?.dataset.level) - 1) + (handle.getAttribute('aria-label') ?? '').slice('Move '.length);
    });

/** The same for what the server holds */
const stored = (fake: ReturnType<typeof workItemsServer>, areaId = analysis) =>
  rowsOfArea(flattenWorkItems(fake.state.items, new Set()), areaId).rows.map(({ item, level }) => '-'.repeat(level - 1) + item.name);

// jsdom knows no container queries, so the actions of wide rows count as hidden
const action = (name: string) => screen.getByRole('button', { name, hidden: true });
const click = (name: string) => userEvent.click(action(name));

const handleOf = (name: string) => screen.getByRole('button', { name: `Move ${name}` });
const nameInput = (name: string) => screen.getByRole('textbox', { name: `Name of ${name}` });
const newInput = (place = 'Analysis') => screen.findByRole('textbox', { name: `New work item in ${place}` });
const toast = (text: string | RegExp) => screen.findByText(text);
const sentActions = (fake: ReturnType<typeof workItemsServer>) => fake.state.sent.map((request) => request.action);

async function rename(name: string, next: string) {
  await userEvent.click(screen.getByRole('button', { name: `Edit ${name}` }));
  const input = nameInput(name);
  await userEvent.clear(input);
  if (next !== '') {
    await userEvent.type(input, next);
  }
}

/** Further apart than two clicks that were meant as one */
const pause = () => new Promise((resolve) => setTimeout(resolve, 320));

const go = (name: string) => userEvent.click(within(screen.getByRole('navigation', { name: 'Project sections' })).getByRole('link', { name }));

beforeEach(() => {
  window.localStorage.clear();
  tree.root = undefined;
});

describe('User Story 1: listing work', () => {
  it('has its own section with every area, its count and its items', async () => {
    await start(sample());

    expect(within(screen.getByRole('navigation', { name: 'Project sections' })).getByRole('link', { name: 'Work items' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Analysis', 'Design']);
    expect(shown()).toEqual(['Login', '-Form', '--Fields', '-Reset', 'Report']);
    expect(screen.getByText('5 items')).toBeInTheDocument();
    expect(shown('Design')).toEqual(['Sketches']);
  });

  it('says that an area has no items', async () => {
    await start([], { areas: [{ id: analysis, name: 'Analysis' }] });
    expect(screen.getByText('No items yet')).toBeInTheDocument();
  });

  it('explains that items need areas and links there', async () => {
    const { router } = await start([], { areas: [] });

    expect(screen.getByRole('heading', { name: 'Add areas first' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Go to Areas' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${projectId}/areas`));
  });

  it('adds a list by keyboard without waiting for the server', async () => {
    const { fake } = await start(sample());
    const release = fake.hold();

    await click('Add work item to Analysis');
    expect(await newInput()).toHaveFocus();
    await userEvent.keyboard('One{Enter}Two{Enter}Three{Enter}');

    expect(await newInput()).toHaveFocus();
    expect(await newInput()).toHaveValue('');
    expect(shown()).toEqual(['Login', '-Form', '--Fields', '-Reset', 'Report', 'One', 'Two', 'Three']);
    // Only the name of an item that is not stored can be changed
    expect(action('Delete One')).toHaveAttribute('aria-disabled', 'true');
    expect(action('Add child to One')).toHaveAttribute('aria-disabled', 'true');
    release();

    await waitFor(() => expect(stored(fake)).toEqual(['Login', '-Form', '--Fields', '-Reset', 'Report', 'One', 'Two', 'Three']));
    await waitFor(() => expect(action('Delete One')).not.toHaveAttribute('aria-disabled', 'true'));
    expect(await newInput()).toHaveFocus();
  });

  it('closes an empty input and stores nothing; Escape drops the text, leaving stores it', async () => {
    const { fake } = await start(sample());
    await click('Add work item to Analysis');
    await userEvent.keyboard('{Enter}');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(action('Add work item to Analysis')).toHaveFocus();

    await click('Add work item to Analysis');
    await userEvent.keyboard('Dropped{Escape}');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(fake.state.sent).toHaveLength(0);

    await click('Add work item to Analysis');
    await userEvent.keyboard('Kept');
    await userEvent.click(screen.getByRole('heading', { level: 1 }));
    await waitFor(() => expect(stored(fake)).toContain('Kept'));
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('expands a collapsed area to add to it', async () => {
    await start(sample());
    const toggle = screen.getByRole('button', { name: 'Analysis' });
    await userEvent.click(toggle);
    expect(shown()).toEqual([]);
    expect(screen.getByText('5 items')).toBeInTheDocument();

    await click('Add work item to Analysis');

    expect(await newInput()).toHaveFocus();
    expect(shown()).toHaveLength(5);
  });

  it('remembers what is collapsed after a reload', async () => {
    const items = sample();
    const { unmount } = await start(items);
    await userEvent.click(screen.getByRole('button', { name: 'Design' }));
    await userEvent.click(screen.getByRole('button', { name: 'Items under Login' }));
    unmount();

    await start(items);

    expect(screen.getByRole('button', { name: 'Design' })).toHaveAttribute('aria-expanded', 'false');
    expect(shown()).toEqual(['Login', 'Report']);
  });

  it('remembers a branch that was collapsed in the visit that made it', async () => {
    const { fake, unmount } = await start([workItem('Login', analysis)]);
    await click('Add work item to Analysis');
    await userEvent.keyboard('Shop{Enter}{Enter}');
    await waitFor(() => expect(action('Add child to Shop')).not.toHaveAttribute('aria-disabled', 'true'));
    await click('Add child to Shop');
    await userEvent.keyboard('Cart{Enter}{Enter}');
    await userEvent.click(screen.getByRole('button', { name: 'Items under Shop' }));
    await waitFor(() => expect(stored(fake)).toEqual(['Login', 'Shop', '-Cart']));
    unmount();

    await start(fake.state.items);

    expect(shown()).toEqual(['Login', 'Shop']);
  });

  it('renames in place; Escape and an empty name bring the old one back', async () => {
    const { fake } = await start(sample());
    await rename('Report', 'Monthly report{Enter}');
    expect(shown()).toContain('Monthly report');
    expect(screen.getByRole('button', { name: 'Edit Monthly report' })).toHaveFocus();
    await waitFor(() => expect(stored(fake)).toContain('Monthly report'));

    await rename('Reset', 'Nothing{Escape}');
    expect(shown()).toContain('-Reset');
    await rename('Reset', '{Enter}');
    expect(await toast('A name is required')).toBeInTheDocument();
    expect(shown()).toContain('-Reset');
    expect(sentActions(fake)).toEqual(['rename']);
  });

  it('renames an item that is not stored yet, in one request more', async () => {
    const { fake } = await start([]);
    const release = fake.hold();
    await click('Add work item to Analysis');
    await userEvent.keyboard('Logn{Enter}{Enter}');
    await rename('Logn', 'Login{Enter}');
    release();

    await waitFor(() => expect(stored(fake)).toEqual(['Login']));
    expect(shown()).toEqual(['Login']);
    expect(sentActions(fake)).toEqual(['add', 'rename']);
  });

  it('keeps text of a failed add with Retry and Discard, and the others are not affected', async () => {
    const { fake } = await start([]);
    fake.fail('add', { status: 400, code: 'WorkItemLimitReached' }, { status: 400, code: 'WorkItemLimitReached' });
    await click('Add work item to Analysis');
    await userEvent.keyboard('One{Enter}Two{Enter}Three{Enter}{Enter}');

    await waitFor(() => expect(screen.getAllByText('Not saved.')).toHaveLength(2));
    expect(screen.getAllByText(/at most 1,000 work items/).length).toBeGreaterThan(0);
    expect(shown().sort()).toEqual(['One', 'Three', 'Two']);

    await click('Retry the name One');
    await waitFor(() => expect(stored(fake).sort()).toEqual(['One', 'Three']));
    await click('Discard the name Two');
    expect(shown().sort()).toEqual(['One', 'Three']);
    expect(document.activeElement).not.toBe(document.body);
  });

  it('stores an add once when its answer is lost, also with text edited afterwards', async () => {
    const { fake } = await start([]);
    fake.fail('add', 'lost', 'offline', 'offline');
    await click('Add work item to Analysis');
    await userEvent.keyboard('Login{Enter}{Enter}');
    expect(await screen.findByText('Not saved.')).toBeInTheDocument();

    await rename('Login', 'Login form{Enter}');

    await waitFor(() => expect(stored(fake)).toEqual(['Login form']));
    expect(shown()).toEqual(['Login form']);
    expect(new Set(fake.state.sent.filter((request) => request.action === 'add').map((request) => request.key)).size).toBe(1);
  });

  it('repeats after a server error that followed the store', async () => {
    const { fake } = await start([]);
    fake.fail('add', { status: 500 });
    await click('Add work item to Analysis');
    await userEvent.keyboard('Login{Enter}{Enter}');

    await waitFor(() => expect(stored(fake)).toEqual(['Login']));
    expect(screen.queryByText('Not saved.')).not.toBeInTheDocument();
  });

  it('keeps a name that someone else changed meanwhile, and loads the latest', async () => {
    const items = sample();
    const { fake } = await start(items);
    fake.state.items = fake.state.items.map((item) => (item.name === 'Report' ? { ...item, name: 'Their report', version: 'theirs' } : item));
    await rename('Report', 'My report{Enter}');

    expect(await screen.findByRole('button', { name: 'Load latest the name My report' })).toBeInTheDocument();
    expect(shown()).toContain('My report');
    await click('Load latest the name My report');

    await waitFor(() => expect(shown()).toContain('Their report'));
    expect(screen.queryByText('Not saved.')).not.toBeInTheDocument();
  });

  it('says that others are busy, keeps the text and stores it on retry', async () => {
    const { fake } = await start(sample());
    fake.fail('rename', { status: 409, code: 'WorkBreakdownBusy' });
    await rename('Report', 'My report{Enter}');

    await waitFor(() => expect(screen.getAllByText(/Others are changing the work items right now/).length).toBeGreaterThan(0));
    await click('Retry the name My report');
    await waitFor(() => expect(stored(fake)).toContain('My report'));
  });

  it('keeps the text of an item that someone else deleted, and saves it as a new one', async () => {
    const { fake } = await start(sample());
    const form = fake.byName('Form');
    fake.state.items = fake.state.items.filter((item) => item.name !== 'Form' && item.parentWorkItemId !== form?.id);
    await rename('Form', 'Login form{Enter}');

    expect(await screen.findByText(/This item was deleted by someone else\. Your text was not saved/)).toBeInTheDocument();
    await click('Save as new item');

    await waitFor(() => expect(stored(fake)).toEqual(['Login', '-Reset', 'Report', 'Login form']));
    // The part that was not being edited comes along
    await waitFor(() => expect(fake.byName('Login form')?.description).toBe('Two fields.\n\nAnd a button.'));
    await waitFor(() => expect(handleOf('Login form')).toHaveFocus());
  });

  it('never closes an open input when a new list arrives', async () => {
    const { fake, queryClient } = await start(sample());
    await rename('Report', 'Half typ');
    fake.state.items = [...fake.state.items, workItem('From a colleague', analysis)];
    await act(() => queryClient.invalidateQueries());

    await waitFor(() => expect(shown()).toContain('From a colleague'));
    expect(nameInput('Report')).toHaveValue('Half typ');
    expect(nameInput('Report')).toHaveFocus();
  });

  it('turns an open name into unsaved text when its item disappears, and offers only Discard without its area', async () => {
    const { fake, api, queryClient } = await start(sample());
    await rename('Sketches', 'Wireframes');
    fake.state.items = fake.state.items.filter((item) => item.areaId !== design);
    api.areas = api.areas.filter((area) => area.id !== design);
    await act(() => queryClient.invalidateQueries());

    expect(await screen.findByText(/This item was deleted by someone else/)).toBeInTheDocument();
    expect(screen.getAllByText('Wireframes').length).toBeGreaterThan(0);
    await waitFor(() => expect(screen.getByRole('heading', { name: 'From an area that no longer exists' })).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Save as new item' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Discard Wireframes' }));
    await waitFor(() => expect(screen.queryByText('Wireframes')).not.toBeInTheDocument());
  });

  it('does not hide a name that is too long to store', async () => {
    await start(sample());
    await userEvent.click(screen.getByRole('button', { name: 'Edit Form' }));
    fireEvent.change(nameInput('Form'), { target: { value: 'x'.repeat(203) } });
    await userEvent.click(screen.getByRole('button', { name: 'Items under Login' }));

    expect(await toast('Finish the open text first')).toBeInTheDocument();
    expect(nameInput('Form')).toHaveValue('x'.repeat(203));
    await userEvent.click(screen.getByRole('button', { name: 'Analysis' }));
    expect(nameInput('Form')).toBeInTheDocument();
  });

  it('shows an error with a retry when the list cannot be loaded', async () => {
    const fake = workItemsServer(sample());
    fake.state.readStatus = 500;
    server.use(
      currentUser(),
      http.get('*/api/projects/:id', () => HttpResponse.json(project)),
      http.get('*/api/projects/:id/areas', () =>
        HttpResponse.json({ version: 'v', shareTotal: 0, sharesComplete: false, items: [{ id: analysis, name: 'Analysis', description: '', targetWorkloadShare: 0, position: 1, version: 'v' }] }),
      ),
      ...fake.handlers,
    );
    renderWithRouter(routeTree, { initialPath: path });

    const retry = await screen.findByRole('button', { name: /try again/i });
    fake.state.readStatus = undefined;
    await userEvent.click(retry);

    await waitFor(() => expect(shown()).toHaveLength(5));
  });
});

describe('leaving with changes on the way', () => {
  it('waits for a running change and leaves without asking', async () => {
    const { fake, router } = await start(sample());
    const release = fake.hold();
    await rename('Report', 'Monthly report');
    await go('Settings');
    expect(router.state.location.pathname).toBe(path);
    release();

    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${projectId}/settings`));
    expect(stored(fake)).toContain('Monthly report');
  });

  it('asks after two seconds, and staying keeps the text', async () => {
    const { fake, router } = await start(sample());
    const release = fake.hold();
    await rename('Report', 'Monthly report');
    await go('Settings');

    expect(await screen.findByRole('alertdialog', { name: 'Leave without saving?' }, { timeout: 3000 })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Stay' }));
    release();
    await waitFor(() => expect(stored(fake)).toContain('Monthly report'));
    expect(router.state.location.pathname).toBe(path);
  });

  it('asks at once when a change failed, and leaving drops it', async () => {
    const { fake, router } = await start(sample());
    fake.fail('rename', { status: 400 });
    await rename('Report', 'Monthly report{Enter}');
    await screen.findByText('Not saved.');
    await go('Settings');

    await userEvent.click(await screen.findByRole('button', { name: 'Leave without saving' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${projectId}/settings`));
    await go('Work items');
    await waitFor(() => expect(shown()).toContain('Report'));
  });
});

describe('a project that is gone', () => {
  it('says so and keeps the typed text', async () => {
    const { fake, api } = await start(sample());
    api.projectStatus = 404;
    fake.state.readStatus = 404;
    fake.fail('rename', { status: 404 });
    await rename('Report', 'Monthly report{Enter}');

    expect(await screen.findByText(/This project no longer exists/)).toBeInTheDocument();
    expect(screen.getByText('Monthly report')).toBeInTheDocument();
  });
});

describe('User Story 2: a tree', () => {
  it('adds children after the last one, expanding the branch, and marks the parent as a branch', async () => {
    const { fake } = await start(sample());
    await userEvent.click(screen.getByRole('button', { name: 'Items under Login' }));
    await click('Add child to Login');
    expect(await newInput('Login')).toHaveFocus();
    await userEvent.keyboard('Logout{Enter}Lock{Enter}{Enter}');
    expect(shown()).toEqual(['Login', '-Form', '--Fields', '-Reset', '-Logout', '-Lock', 'Report']);
    expect(handleOf('Login')).toHaveFocus();

    await click('Add child to Report');
    await userEvent.keyboard('Charts{Enter}{Enter}');
    expect(screen.getByRole('button', { name: 'Items under Report' })).toBeInTheDocument();
    await waitFor(() => expect(stored(fake)).toEqual(['Login', '-Form', '--Fields', '-Reset', '-Logout', '-Lock', 'Report', '-Charts']));
  });

  it('shows the input at the end of the subtree, one level deeper', async () => {
    await start(sample());
    await click('Add child to Login');
    const input = await newInput('Login');
    const rows = within(screen.getByRole('list', { name: 'Work items of Analysis' })).getAllByRole('listitem');
    const at = rows.findIndex((row) => row.contains(input));
    expect(within(rows[at - 1]).getByRole('button', { name: 'Move Reset' })).toBeInTheDocument();
    expect(within(rows[at + 1]).getByRole('button', { name: 'Move Report' })).toBeInTheDocument();
  });

  it('counts hidden items on all levels', async () => {
    await start(sample());
    await userEvent.click(screen.getByRole('button', { name: 'Items under Login' }));
    expect(rowElement('Login')).toHaveTextContent('3 items hidden');
    expect(screen.getByText('5 items')).toBeInTheDocument();
  });

  it('offers no child on the last level', async () => {
    const chain: WorkItem[] = [];
    for (let level = 1; level <= 8; level++) {
      chain.push(workItem(`L${level}`, analysis, chain[level - 2]?.id ?? null));
    }
    await start(chain);
    expect(action('Add child to L8')).toHaveAttribute('aria-disabled', 'true');
    await click('Add child to L8');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(action('Add child to L7')).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('shows a branch without children as a leaf again', async () => {
    await start(sample());
    await click('Delete Fields');
    expect(screen.queryByRole('button', { name: 'Items under Form' })).not.toBeInTheDocument();
  });
});

describe('User Story 3: deleting', () => {
  const undoInToast = async () => userEvent.click((await screen.findAllByRole('button', { name: 'Undo' }))[0]);

  it('deletes a branch at once, says what went, and undoes it identically', async () => {
    const items = sample();
    const { fake } = await start(items);
    await click('Delete Login');
    expect(shown()).toEqual(['Report']);
    expect(await toast('Deleted "Login" and 3 items under it')).toBeInTheDocument();
    expect(handleOf('Report')).toHaveFocus();
    await waitFor(() => expect(stored(fake)).toEqual(['Report']));

    await undoInToast();
    expect(shown()).toEqual(['Login', '-Form', '--Fields', '-Reset', 'Report']);
    await waitFor(() => expect(handleOf('Login')).toHaveFocus());
    await waitFor(() => expect(stored(fake)).toEqual(['Login', '-Form', '--Fields', '-Reset', 'Report']));
    expect(fake.byName('Form')?.description).toBe('Two fields.\n\nAnd a button.');
    expect(await toast('Restored "Login" and 3 items under it')).toBeInTheDocument();
  });

  it('undoes while the delete is still on its way', async () => {
    const { fake } = await start(sample());
    const release = fake.hold();
    await click('Delete Reset');
    await undoInToast();
    expect(shown()).toContain('-Reset');
    release();
    await waitFor(() => expect(sentActions(fake)).toEqual(['remove', 'restore']));
    await waitFor(() => expect(stored(fake)).toEqual(['Login', '-Form', '--Fields', '-Reset', 'Report']));
  });

  it('moves focus to the next row, else the previous one, else "Add work item"', async () => {
    await start([workItem('One', analysis), workItem('Two', analysis)]);
    await click('Delete Two');
    expect(handleOf('One')).toHaveFocus();
    await pause();
    await click('Delete One');
    expect(action('Add work item to Analysis')).toHaveFocus();
  });

  it('takes a repeated click for one', async () => {
    const { fake } = await start([workItem('One', analysis), workItem('Two', analysis), workItem('Three', analysis)]);
    await click('Delete One');
    await click('Delete Two');
    expect(shown()).toEqual(['Two', 'Three']);
    await pause();
    await click('Delete Two');
    await waitFor(() => expect(stored(fake)).toEqual(['Three']));
  });

  it('lists the deletes of the visit, newest first, and restores each on its own, also after switching sections', async () => {
    const { fake, router } = await start(sample());
    expect(screen.getByRole('button', { name: 'Undo delete' })).toHaveAttribute('aria-disabled', 'true');
    await click('Delete Fields');
    await pause();
    const release = fake.hold();
    await click('Delete Report');
    // The delete goes on without the section
    await go('Settings');
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${projectId}/settings`));
    release();
    await waitFor(() => expect(stored(fake)).toEqual(['Login', '-Form', '-Reset']));
    await go('Work items');

    await userEvent.click(await screen.findByRole('button', { name: 'Undo delete (2)' }));
    const entries = await screen.findAllByRole('menuitem');
    expect(entries.map((entry) => entry.textContent)).toEqual(['"Report"', '"Fields"']);
    await userEvent.click(entries[1]);

    await waitFor(() => expect(stored(fake)).toEqual(['Login', '-Form', '--Fields', '-Reset']));
    expect(await screen.findByRole('button', { name: 'Undo delete (1)' })).toBeInTheDocument();
    await waitFor(() => expect(handleOf('Fields')).toHaveFocus());
  });

  it('undoes from the message in another section', async () => {
    const { fake } = await start(sample());
    await click('Delete Report');
    await go('Settings');
    await undoInToast();
    await waitFor(() => expect(sentActions(fake)).toEqual(['remove', 'restore']));
    await go('Work items');
    await waitFor(() => expect(shown()).toContain('Report'));
  });

  it('expands collapsed branches above a restored item', async () => {
    await start(sample());
    await click('Delete Fields');
    await userEvent.click(screen.getByRole('button', { name: 'Items under Login' }));
    await undoInToast();
    await waitFor(() => expect(handleOf('Fields')).toHaveFocus());
  });

  it('can still undo a delete whose answer was lost', async () => {
    const { fake } = await start(sample());
    fake.fail('remove', 'lost');
    await click('Delete Report');
    await waitFor(() => expect(sentActions(fake)).toEqual(['remove', 'remove']));
    fake.fail('restore', 'lost');
    await undoInToast();
    await waitFor(() => expect(sentActions(fake)).toEqual(['remove', 'remove', 'restore', 'restore']));
    await waitFor(() => expect(stored(fake).filter((name) => name === 'Report')).toHaveLength(1));
  });

  it('brings the item back when the delete is refused, and says why', async () => {
    const { fake } = await start(sample());
    fake.fail('remove', { status: 409, code: 'WorkBreakdownBusy' });
    await click('Delete Report');
    expect(await toast('"Report" was not deleted')).toBeInTheDocument();
    expect(shown()).toContain('Report');
  });

  it('keeps a failed undo for another try, and lists one without its area as unavailable', async () => {
    const { fake, api } = await start(sample());
    await click('Delete Sketches');
    await waitFor(() => expect(sentActions(fake)).toEqual(['remove']));
    api.areas = api.areas.filter((area) => area.id !== design);
    fake.fail('restore', { status: 404 });
    await undoInToast();
    expect(await toast('"Sketches" was not restored')).toBeInTheDocument();

    await userEvent.click(await screen.findByRole('button', { name: 'Undo delete (1)' }));
    const entry = await screen.findByRole('menuitem');
    await waitFor(() => expect(entry).toHaveTextContent('Its area no longer exists.'));
    expect(entry).toHaveAttribute('aria-disabled', 'true');
  });
});

describe('User Story 4: moving', () => {
  const drop = (move: Parameters<SortableTreeRootProps['onMove']>[0]) =>
    act(() => {
      tree.root?.onDraggingChange?.(true);
      tree.root?.onDraggingChange?.(false);
      tree.root?.onMove(move);
    });
  const idOf = (fake: ReturnType<typeof workItemsServer>, name: string) => fake.byName(name)?.id ?? '';

  it('moves a subtree into another area, expands it and focuses the handle, without a message', async () => {
    const { fake } = await start(sample());
    await userEvent.click(screen.getByRole('button', { name: 'Design' }));
    drop({ id: idOf(fake, 'Form'), groupId: design, parentId: null, afterId: idOf(fake, 'Sketches') });

    expect(shown()).toEqual(['Login', '-Reset', 'Report']);
    await waitFor(() => expect(shown('Design')).toEqual(['Sketches', 'Form', '-Fields']));
    await waitFor(() => expect(handleOf('Form')).toHaveFocus());
    expect(screen.getAllByText('3 items')).toHaveLength(2);
    await waitFor(() => expect(stored(fake, design)).toEqual(['Sketches', 'Form', '-Fields']));

    expect(screen.queryByText(/^Moved/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
  });

  it('focuses the handle in the new place, not the row that the drag still holds', async () => {
    const { fake } = await start(sample());
    act(() => tree.root?.onDraggingChange?.(true));
    // A browser renders the move before the end of the drag
    act(() => tree.root?.onMove({ id: idOf(fake, 'Report'), groupId: design, parentId: null, afterId: null }));
    expect(handleOf('Report')).not.toHaveFocus();

    act(() => tree.root?.onDraggingChange?.(false));
    expect(shown('Design')).toEqual(['Report', 'Sketches']);
    await waitFor(() => expect(handleOf('Report')).toHaveFocus());
  });

  it('puts the item back when the move is refused', async () => {
    const { fake } = await start(sample());
    fake.fail('move', { status: 409, code: 'WorkItemMoveTargetChanged' });
    drop({ id: idOf(fake, 'Report'), groupId: analysis, parentId: null, afterId: null });
    expect(shown()[0]).toBe('Report');

    expect(await toast('"Report" was not moved')).toBeInTheDocument();
    expect(screen.getByText('Someone changed the place the item was moved to.')).toBeInTheDocument();
    expect(shown()).toEqual(['Login', '-Form', '--Fields', '-Reset', 'Report']);
  });

  it('holds back a new list until the drag has ended', async () => {
    const { fake, queryClient } = await start(sample());
    act(() => tree.root?.onDraggingChange?.(true));
    fake.state.items = [...fake.state.items, workItem('From a colleague', analysis)];
    await act(() => queryClient.invalidateQueries());
    expect(shown()).not.toContain('From a colleague');

    act(() => tree.root?.onDraggingChange?.(false));
    expect(shown()).toContain('From a colleague');
  });

  it('expands a collapsed branch that a drag rests on, and never offers an item that is not stored', async () => {
    const { fake } = await start(sample());
    await userEvent.click(screen.getByRole('button', { name: 'Items under Login' }));
    act(() => tree.root?.onExpand?.(idOf(fake, 'Login')));
    expect(shown()).toContain('-Form');

    fake.hold();
    await click('Add work item to Analysis');
    await userEvent.keyboard('New{Enter}{Enter}');
    expect(tree.root?.groups[0].rows.find((row) => row.label === 'New')).toMatchObject({ disabled: true, childless: true });
  });
});

describe('User Story 5: descriptions', () => {
  const box = (name: string) => screen.findByRole('textbox', { name: new RegExp(`^Description.*${name}`) });

  it('unfolds below the row, stores on Escape and shows the icon', async () => {
    const { fake } = await start(sample());
    expect(screen.queryByRole('button', { name: 'Show the description of Report' })).not.toBeInTheDocument();
    await click('Description of Report');
    expect(await box('Report')).toHaveFocus();
    await userEvent.keyboard('One.{Enter}{Enter}Two.{Escape}');

    await waitFor(() => expect(screen.queryByRole('textbox')).not.toBeInTheDocument());
    // The list has no width here, so the row is narrow and its actions are in the menu
    await waitFor(() => expect(action('Actions for Report')).toHaveFocus());
    await waitFor(() => expect(fake.byName('Report')?.description).toBe('One.\n\nTwo.'));

    await userEvent.hover(screen.getByRole('button', { name: 'Show the description of Report' }));
    expect(await screen.findByRole('dialog', { name: 'Description of Report' })).toHaveTextContent('One. Two.');
  });

  it('stores when focus leaves and stays open', async () => {
    const { fake } = await start(sample());
    await click('Description of Report');
    await userEvent.type(await box('Report'), 'Text');
    await userEvent.click(screen.getByRole('heading', { level: 1 }));
    await waitFor(() => expect(fake.byName('Report')?.description).toBe('Text'));
    expect(await box('Report')).toHaveValue('Text');
  });

  it('stays open over the limit, and leaving asks', async () => {
    const { fake } = await start(sample());
    await click('Description of Report');
    fireEvent.change(await box('Report'), { target: { value: 'x'.repeat(5001) } });
    await userEvent.keyboard('{Escape}');
    expect(await box('Report')).toBeInvalid();
    await go('Settings');
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(fake.state.sent).toHaveLength(0);
  });

  it('opens again with the text and a retry when storing fails, without taking focus', async () => {
    const { fake } = await start(sample());
    fake.fail('describe', { status: 400 });
    await click('Description of Report');
    await userEvent.keyboard('Text{Escape}');

    expect(await box('Report')).toHaveValue('Text');
    expect(await box('Report')).not.toHaveFocus();
    await click('Retry the description of Report');
    await waitFor(() => expect(fake.byName('Report')?.description).toBe('Text'));
  });

  it('keeps text over an outdated description, and loads the latest', async () => {
    const { fake } = await start(sample());
    fake.state.items = fake.state.items.map((item) => (item.name === 'Report' ? { ...item, description: 'Theirs', version: 'theirs' } : item));
    await click('Description of Report');
    await userEvent.keyboard('Mine{Escape}');
    expect(await box('Report')).toHaveValue('Mine');
    await click('Load latest the description of Report');
    await waitFor(async () => expect(await box('Report')).toHaveValue('Theirs'));
  });

  it('keeps the text of an item that someone else deleted, and saves it as a new one with its name', async () => {
    const { fake } = await start(sample());
    fake.state.items = fake.state.items.filter((item) => item.name !== 'Report');
    await click('Description of Report');
    await userEvent.keyboard('Mine{Escape}');
    await userEvent.click(await screen.findByRole('button', { name: 'Save as new item' }));
    await waitFor(() => expect(fake.byName('Report')?.description).toBe('Mine'));
  });

  it('stores a rename followed at once by a description without a conflict', async () => {
    const { fake } = await start(sample());
    const release = fake.hold();
    await rename('Report', 'Monthly{Enter}');
    await click('Description of Monthly');
    await userEvent.keyboard('Text{Escape}');
    release();
    await waitFor(() => expect(fake.byName('Monthly')?.description).toBe('Text'));
    expect(screen.queryByText('Not saved.')).not.toBeInTheDocument();
  });
});

describe('User Story 6: duplicating', () => {
  it('copies a subtree below the original with the name open and selected', async () => {
    const { fake } = await start(sample());
    await click('Duplicate Login');
    const input = nameInput('Login') as HTMLInputElement;
    expect(input).toHaveFocus();
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 'Login'.length]);
    await userEvent.keyboard('Sign-up{Enter}');

    expect(shown()).toEqual(['Login', '-Form', '--Fields', '-Reset', 'Sign-up', '-Form', '--Fields', '-Reset', 'Report']);
    expect(await toast('Duplicated "Login"')).toBeInTheDocument();
    await waitFor(() => expect(stored(fake)).toEqual(shown()));
  });

  it('makes one copy for repeated clicks', async () => {
    const { fake } = await start(sample());
    const release = fake.hold();
    await userEvent.dblClick(action('Duplicate Report'));
    release();
    await waitFor(() => expect(stored(fake).filter((name) => name === 'Report')).toHaveLength(2));
    expect(sentActions(fake)).toEqual(['duplicate']);
  });

  it('says why nothing was copied', async () => {
    const { fake } = await start(sample());
    fake.fail('duplicate', { status: 400, code: 'WorkItemLimitReached' });
    await click('Duplicate Report');
    expect(await toast('"Report" was not duplicated')).toBeInTheDocument();
    expect(screen.getByText('A project can have at most 1,000 work items.')).toBeInTheDocument();
    expect(shown().filter((name) => name === 'Report')).toHaveLength(1);
  });
});

describe('the end of the session', () => {
  it('keeps the page and stores the change after the same person signed in again', async () => {
    const navigate = vi.fn();
    setSignInNavigator(navigate);
    const { fake } = await start(sample());
    server.use(anonymousUser());
    fake.fail('rename', { status: 401 });
    await rename('Report', 'Monthly report{Enter}');

    const banner = await screen.findByRole('region', { name: 'Session ended' });
    expect(banner).toHaveTextContent('Your session has ended.');
    expect(within(banner).getByRole('link', { name: /Sign in/ })).toHaveAttribute('target', '_blank');
    expect(navigate).not.toHaveBeenCalled();
    expect(shown()).toContain('Monthly report');

    server.use(currentUser());
    await userEvent.click(within(banner).getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(stored(fake)).toContain('Monthly report'));
    expect(screen.queryByRole('region', { name: 'Session ended' })).not.toBeInTheDocument();
  });

  it('sends nothing for another person and keeps the text', async () => {
    const { fake } = await start(sample());
    fake.fail('rename', { status: 401 });
    server.use(anonymousUser());
    await rename('Report', 'Monthly report{Enter}');
    await screen.findByRole('region', { name: 'Session ended' });

    server.use(currentUser({ id: '0193f0a8-0000-7000-8000-000000000002', displayName: 'Petr' }));
    act(() => void window.dispatchEvent(new Event('focus')));

    expect(await screen.findByText('Someone else is signed in now.')).toBeInTheDocument();
    expect(screen.getByText(/Sign in as Jana Nováková/)).toBeInTheDocument();
    expect(shown()).toContain('Monthly report');
    expect(sentActions(fake)).toEqual(['rename']);
  });

  it('keeps deletes that can be undone', async () => {
    const { fake } = await start(sample());
    await click('Delete Report');
    await waitFor(() => expect(stored(fake)).not.toContain('Report'));
    server.use(anonymousUser());
    fake.fail('restore', { status: 401 });
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    const banner = await screen.findByRole('region', { name: 'Session ended' });

    server.use(currentUser());
    await userEvent.click(within(banner).getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(stored(fake)).toContain('Report'));
  });

  it('starts sign-in as usual with nothing to lose', async () => {
    const navigate = vi.fn();
    setSignInNavigator(navigate);
    const { fake, queryClient } = await start(sample());
    fake.state.readStatus = 401;
    void act(() => void queryClient.invalidateQueries());
    await waitFor(() => expect(navigate).toHaveBeenCalledOnce());
  });
});
