import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { routeTree } from '@/app/router/routes';
import type { SortableTreeRootProps } from '@/components/ui/SortableTree';
import type { components } from '@/lib/api/schema';
import { setSignInNavigator } from '@/lib/api/signIn';
import { anonymousUser, currentUser, defaultEstimationModel, defaultWarrantyModel, noDocuments, problem, projectList, server } from '@/test/msw';
import { plainSpaces } from '@/test/plainSpaces';
import { goToSection } from '@/test/projectMenu';
import { renderWithRouter } from '@/test/renderWithRouter';
import { risk, risksServer, type LinkedRisks } from '@/test/risksServer';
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
const project: components['schemas']['ProjectModel'] = {
  id: projectId,
  name: 'Shop',
  version: 'v1',
  estimation: defaultEstimationModel,
  ...defaultWarrantyModel,
};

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
  estimation?: typeof defaultEstimationModel;
  risks?: LinkedRisks;
}

async function start(items: readonly WorkItem[] = [], { areas = [{ id: analysis, name: 'Analysis' }, { id: design, name: 'Design' }], at = path, estimation = defaultEstimationModel, risks }: StartOptions = {}) {
  const fake = workItemsServer(items, risks);
  const api = { areas, projectStatus: 200 };
  server.use(
    currentUser(),
    projectList(),
    noDocuments(),
    http.get('*/api/projects/:id', () => (api.projectStatus === 200 ? HttpResponse.json({ ...project, estimation }) : problem(api.projectStatus))),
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
  if (at.startsWith(path)) {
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
  within(screen.queryByRole('table', { name: `Work items of ${area}` }) ?? document.createElement('div'))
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


beforeEach(() => {
  window.localStorage.clear();
  tree.root = undefined;
});

describe('User Story 1: listing work', () => {
  it('gives the focus to its heading when a link asks for it', async () => {
    const { router } = await start(sample());
    await screen.findByRole('heading', { level: 2, name: 'Work items' });

    await act(() => router.navigate({ to: '/projects/$projectId/documents', params: { projectId } }));
    await act(() => router.navigate({ to: '/projects/$projectId/work-items', params: { projectId }, state: { focusHeading: true } }));

    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'Work items' })).toHaveFocus());
  });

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
    fake.fail('rename', { status: 409, code: 'ProjectBusy' });
    await rename('Report', 'My report{Enter}');

    await waitFor(() => expect(screen.getAllByText(/Others are changing this project right now/).length).toBeGreaterThan(0));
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
    await goToSection('Settings');
    expect(router.state.location.pathname).toBe(path);
    release();

    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${projectId}/settings`));
    expect(stored(fake)).toContain('Monthly report');
  });

  it('asks after two seconds, and staying keeps the text', async () => {
    const { fake, router } = await start(sample());
    const release = fake.hold();
    await rename('Report', 'Monthly report');
    await goToSection('Settings');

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
    await goToSection('Settings');

    await userEvent.click(await screen.findByRole('button', { name: 'Leave without saving' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${projectId}/settings`));
    await goToSection('Work items');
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
    const rows = within(screen.getByRole('table', { name: 'Work items of Analysis' })).getAllByRole('rowgroup');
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
    await goToSection('Settings');
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${projectId}/settings`));
    release();
    await waitFor(() => expect(stored(fake)).toEqual(['Login', '-Form', '-Reset']));
    await goToSection('Work items');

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
    await goToSection('Settings');
    await undoInToast();
    await waitFor(() => expect(sentActions(fake)).toEqual(['remove', 'restore']));
    await goToSection('Work items');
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
    fake.fail('remove', { status: 409, code: 'ProjectBusy' });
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

describe('risks linked to work items (feature 012)', () => {
  const riskId = '0193f0e0-0000-7000-8000-000000000001';

  it('sends the links of a deleted branch with the undo', async () => {
    const items = sample();
    const fields = items[2];
    const risks = { unlink: vi.fn((_: string, id: string) => (id === fields.id ? [riskId] : [])), relink: vi.fn() };
    const { fake } = await start(items, { risks });
    await click('Delete Login');
    await userEvent.click((await screen.findAllByRole('button', { name: 'Undo' }))[0]);
    await waitFor(() => expect(fake.byName('Fields')).toBeDefined());

    // The server has given the item a new id, and links the risk to that one
    expect(fake.byName('Fields')?.id).not.toBe(fields.id);
    expect(risks.relink.mock.calls).toEqual([['workItemId', riskId, fake.byName('Fields')?.id]]);
  });

  it('opens at the item in the address, also inside something collapsed, and only once', async () => {
    const items = sample();
    window.localStorage.setItem(`drozdimate.collapsed-work-items.${projectId}`, JSON.stringify([analysis, items[0].id]));
    await start(items, { at: `${path}#item-${items[2].id}` });
    await waitFor(() => expect(handleOf('Fields')).toHaveFocus());
    expect(shown()).toEqual(['Login', '-Form', '--Fields', '-Reset', 'Report']);

    // What the person does next is not undone by the address
    await userEvent.click(screen.getByRole('button', { name: 'Items under Login' }));
    await click('Delete Report');
    await waitFor(() => expect(shown()).toEqual(['Login']));
  });

  it('opens at the area in the address, also a collapsed one, and only once', async () => {
    window.localStorage.setItem(`drozdimate.collapsed-work-items.${projectId}`, JSON.stringify([design]));
    await start(sample(), { at: `${path}#area-${design}` });
    const heading = screen.getByRole('button', { name: 'Design' });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(heading).toHaveAttribute('aria-expanded', 'true');
    await waitFor(() => expect(shown('Design')).toEqual(['Sketches']));

    await userEvent.click(heading);
    await click('Delete Report');
    expect(heading).toHaveAttribute('aria-expanded', 'false');
  });

  it.each(['#item-0193f0d0-0000-7000-8000-ffffffffffff', '#item-', '#boundary-x', '#area-0193f0d0-0000-7000-8000-ffffffffffff', '#area-'])('ignores the address part %s', async (hash) => {
    await start(sample(), { at: path + hash });
    expect(shown()).toHaveLength(5);
    expect(document.body).toHaveFocus();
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
    await goToSection('Settings');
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

describe('estimating leaves', () => {
  const estimate = (optimistic: number, mostLikely: number, pessimistic: number) => ({ optimistic, mostLikely, pessimistic });

  /** The sample with estimates by name */
  const estimated = (estimates: Record<string, WorkItem['estimate']>) =>
    sample().map((item) => ({ ...item, estimate: estimates[item.name] ?? null }));

  // jsdom shows the narrow list, where the expected effort is the button that opens the numbers
  const estimateButton = (name: string) => screen.getByRole('button', { name: new RegExp(`^Estimate ${name}: `) });
  const open = (name: string) => userEvent.click(estimateButton(name));
  const number = (label: string, name: string) => screen.getByRole('textbox', { name: `${label} of ${name}` });
  const openNumbers = () => screen.queryAllByRole('textbox').map((input) => input.getAttribute('aria-label'));
  const storedEstimate = (fake: ReturnType<typeof workItemsServer>, name: string) => fake.byName(name)?.estimate;
  const changeOnServer = (fake: ReturnType<typeof workItemsServer>, name: string, change: Partial<WorkItem>) => {
    fake.state.items = fake.state.items.map((item) => (item.name === name ? { ...item, ...change } : item));
  };

  describe('User Story 1: entering numbers', () => {
    it('stores twenty estimates by keyboard alone, across branches and areas', async () => {
      const group = workItem('Group', analysis);
      const names = Array.from({ length: 20 }, (_, index) => `Leaf ${index + 1}`);
      const { fake } = await start([
        ...names.slice(0, 5).map((name) => workItem(name, analysis)),
        group,
        ...names.slice(5, 12).map((name) => workItem(name, analysis, group.id)),
        ...names.slice(12).map((name) => workItem(name, design)),
      ]);
      const release = fake.hold();

      estimateButton('Leaf 1').focus();
      await userEvent.keyboard('{Enter}');
      for (const [index, name] of names.entries()) {
        expect(number('Optimistic', name)).toHaveFocus();
        await userEvent.keyboard(`${index}{Tab}${index + 2}.5{Tab}${index + 9}{Enter}`);
      }

      // Nothing waited for the server, and after the last leaf the keyboard goes on from it
      expect(openNumbers()).toEqual([]);
      expect(estimateButton('Leaf 20')).toHaveFocus();
      expect(estimateButton('Leaf 1')).toHaveAccessibleName('Estimate Leaf 1: expected 3.2 man-hours');
      release();
      await waitFor(() => expect(sentActions(fake)).toHaveLength(20), { timeout: 5000 });
      await waitFor(() => names.forEach((name, index) => expect(storedEstimate(fake, name)).toEqual(estimate(index, index + 2.5, index + 9))));
    }, 20_000);

    it('skips what is hidden and what is not stored yet, and stores nothing for unchanged numbers', async () => {
      const { fake } = await start(estimated({ Report: estimate(1, 2, 6) }));
      const release = fake.hold();
      await click('Add work item to Analysis');
      await userEvent.type(await newInput(), 'Later{Enter}{Escape}');
      await userEvent.click(screen.getByRole('button', { name: 'Items under Login' }));
      expect(shown()).toEqual(['Login', 'Report', 'Later']);
      expect(estimateButton('Later')).toBeDisabled();

      await open('Report');
      expect(number('Optimistic', 'Report')).toHaveValue('1');
      await userEvent.keyboard('{Enter}');

      expect(openNumbers()).toEqual(['Optimistic of Sketches', 'Most likely of Sketches', 'Pessimistic of Sketches']);
      expect(number('Optimistic', 'Sketches')).toHaveFocus();
      release();
      await waitFor(() => expect(stored(fake)).toContain('Later'));
      expect(sentActions(fake)).toEqual(['add']);
    });

    it('stores when focus leaves the three inputs, not between them', async () => {
      const { fake } = await start(sample());
      await open('Report');
      await userEvent.keyboard('0,5{Tab}2{Tab}6');
      expect(sentActions(fake)).toEqual([]);

      await userEvent.click(screen.getByRole('heading', { level: 1, name: 'Shop' }));

      await waitFor(() => expect(storedEstimate(fake, 'Report')).toEqual(estimate(0.5, 2, 6)));
      expect(openNumbers()).toEqual([]);
    });

    it('removes an estimate with three empty inputs', async () => {
      const { fake } = await start(estimated({ Sketches: estimate(1, 2, 6) }));
      await open('Sketches');
      await userEvent.keyboard('{Delete}{Tab}{Delete}{Tab}{Delete}{Enter}');

      expect(estimateButton('Sketches')).toHaveAccessibleName('Estimate Sketches: not estimated');
      await waitFor(() => expect(storedEstimate(fake, 'Sketches')).toBeNull());
    });

    it('brings the old numbers back on Escape', async () => {
      const { fake } = await start(estimated({ Report: estimate(1, 2, 6) }));
      await open('Report');
      await userEvent.keyboard('5{Tab}80{Escape}');

      expect(openNumbers()).toEqual([]);
      expect(estimateButton('Report')).toHaveAccessibleName('Estimate Report: expected 2.5 man-hours');
      expect(estimateButton('Report')).toHaveFocus();
      expect(sentActions(fake)).toEqual([]);
    });

    it.each([
      ['5{Enter}', 'Enter the most likely and pessimistic effort too.', 'Most likely'],
      ['5{Tab}3{Tab}8{Enter}', 'The most likely effort must be between 5 and 8.', 'Most likely'],
      ['8{Tab}6{Tab}5{Enter}', 'The pessimistic effort cannot be below the optimistic one.', 'Pessimistic'],
    ])('stays with a message and focus after "%s"', async (keys, message, field) => {
      const { fake } = await start(sample());
      await open('Report');
      await userEvent.keyboard(keys);

      expect(screen.getByRole('alert')).toHaveTextContent(`Not saved. ${message}`);
      expect(number(field, 'Report')).toHaveFocus();
      expect(number(field, 'Report')).toHaveAccessibleDescription(`Not saved. ${message}`);
      expect(sentActions(fake)).toEqual([]);
    });

    it('keeps incomplete numbers open when focus leaves, and Enter in the leaf above leads back to them', async () => {
      const { fake } = await start(sample());
      await open('Report');
      await userEvent.keyboard('5');
      await open('Reset');
      expect(screen.getByRole('alert')).toHaveTextContent('Enter the most likely and pessimistic effort too.');

      await userEvent.keyboard('1{Tab}2{Tab}6{Enter}');

      expect(number('Optimistic', 'Report')).toHaveFocus();
      expect(number('Optimistic', 'Report')).toHaveValue('5');
      await waitFor(() => expect(storedEstimate(fake, 'Reset')).toEqual(estimate(1, 2, 6)));
    });

    it('does not hide incomplete numbers', async () => {
      await start(sample());
      await open('Reset');
      await userEvent.keyboard('5');
      await userEvent.click(screen.getByRole('button', { name: 'Items under Login' }));

      expect(await toast('Finish the open text first')).toBeInTheDocument();
      expect(number('Optimistic', 'Reset')).toHaveValue('5');
    });

    it('never closes open numbers when a new list arrives', async () => {
      const { fake, queryClient } = await start(sample());
      await open('Report');
      await userEvent.keyboard('5');
      changeOnServer(fake, 'Report', { name: 'Monthly report', version: 'v2' });
      await act(() => queryClient.invalidateQueries());

      await waitFor(() => expect(shown()).toContain('Monthly report'));
      expect(number('Optimistic', 'Monthly report')).toHaveValue('5');
      expect(number('Optimistic', 'Monthly report')).toHaveFocus();
    });
  });

  describe('User Story 1: numbers that are not stored', () => {
    it('keeps them in the row with a retry', async () => {
      const { fake } = await start(estimated({ Report: estimate(1, 1, 1) }));
      fake.fail('estimate', { status: 409, code: 'ProjectBusy' });
      await open('Report');
      await userEvent.keyboard('1{Tab}2{Tab}6{Enter}');

      expect(await screen.findByText('Not saved.')).toBeInTheDocument();
      expect(estimateButton('Report')).toHaveAccessibleName('Estimate Report: expected 2.5 man-hours');
      expect(storedEstimate(fake, 'Report')).toEqual(estimate(1, 1, 1));

      await userEvent.click(screen.getByRole('button', { name: 'Retry the estimate of Report' }));
      await waitFor(() => expect(storedEstimate(fake, 'Report')).toEqual(estimate(1, 2, 6)));
      expect(screen.queryByText('Not saved.')).not.toBeInTheDocument();
      expect(estimateButton('Report')).toHaveFocus();
    });

    it('opens with the failed numbers, and drops them when the stored ones are typed', async () => {
      const { fake } = await start(estimated({ Report: estimate(1, 1, 1) }));
      fake.fail('estimate', { status: 409, code: 'ProjectBusy' });
      await open('Report');
      await userEvent.keyboard('1{Tab}2{Tab}6{Enter}');
      await screen.findByText('Not saved.');

      await open('Report');
      expect(number('Pessimistic', 'Report')).toHaveValue('6');
      await userEvent.keyboard('1{Tab}1{Tab}1{Enter}');

      await waitFor(() => expect(screen.queryByText('Not saved.')).not.toBeInTheDocument());
      expect(estimateButton('Report')).toHaveAccessibleName('Estimate Report: expected 1.0 man-hours');
      expect(sentActions(fake)).toEqual(['estimate']);
    });

    it('explains that someone else changed the estimate, and loads theirs', async () => {
      const { fake } = await start(sample());
      await open('Report');
      changeOnServer(fake, 'Report', { estimate: estimate(4, 6, 14), estimateVersion: 'e2' });
      await userEvent.keyboard('1{Tab}2{Tab}6{Enter}');

      const loadLatest = await screen.findByRole('button', { name: 'Load latest the estimate of Report' });
      expect(loadLatest.parentElement).toHaveTextContent('Not saved. Someone changed this estimate after you opened it');
      expect(estimateButton('Report')).toHaveAccessibleName('Estimate Report: expected 2.5 man-hours');
      await userEvent.click(loadLatest);

      await waitFor(() => expect(estimateButton('Report')).toHaveAccessibleName('Estimate Report: expected 7.0 man-hours'));
      await waitFor(() => expect(estimateButton('Report')).toHaveFocus());
    });

    it('shows typed numbers as text when the item gets children meanwhile', async () => {
      const { fake, queryClient } = await start(sample());
      await open('Report');
      await userEvent.keyboard('5');
      fake.state.items = [...fake.state.items, workItem('Chart', analysis, fake.byName('Report')?.id)];
      await act(() => queryClient.invalidateQueries());

      expect(await screen.findByText('This item has children now, so it is not estimated itself.', { exact: false })).toBeInTheDocument();
      expect(screen.getByText(/Your numbers: 5 \/ – \/ –/)).toBeInTheDocument();
      expect(openNumbers()).toEqual([]);
      expect(screen.queryByRole('button', { name: 'Retry the estimate of Report' })).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Discard the estimate of Report' }));
      expect(screen.queryByText(/Your numbers/)).not.toBeInTheDocument();
    });

    it('keeps incomplete numbers of an item the person gives a child, and asks for the rest when it is a leaf again', async () => {
      const { fake } = await start(sample());
      await open('Report');
      await userEvent.keyboard('5');
      await click('Add child to Report');
      await userEvent.type(await newInput('Report'), 'Chart{Enter}{Escape}');
      expect(await screen.findByText(/Your numbers: 5 \/ – \/ –/)).toBeInTheDocument();
      await waitFor(() => expect(stored(fake)).toContain('-Chart'));

      await click('Delete Chart');
      await userEvent.click(await screen.findByRole('button', { name: 'Retry the estimate of Report' }));

      expect(number('Optimistic', 'Report')).toHaveValue('5');
      expect(screen.getByText(/Enter the most likely and pessimistic effort too/)).toBeInTheDocument();
      await userEvent.keyboard('{Tab}6{Tab}8{Enter}');
      await waitFor(() => expect(storedEstimate(fake, 'Report')).toEqual(estimate(5, 6, 8)));
    });

    it.each([
      ['a valid estimate', '1{Tab}2{Tab}6', '1 / 2 / 6', estimate(1, 2, 6)],
      ['incomplete numbers', '1{Tab}2', '1 / 2 / –', null],
    ])('keeps %s of an item that someone else deleted, and saves it as a new one', async (_, keys, line, expected) => {
      const { fake, queryClient } = await start(sample());
      await open('Report');
      await userEvent.keyboard(keys);
      const formerId = fake.byName('Report')?.id;
      fake.state.items = fake.state.items.filter((item) => item.id !== formerId);
      await act(() => queryClient.invalidateQueries());

      expect(await screen.findByText(`Your numbers: ${line} (optimistic / most likely / pessimistic)`)).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Save as new item' }));

      await waitFor(() => expect(fake.byName('Report')).toBeDefined());
      await waitFor(() => expect(storedEstimate(fake, 'Report')).toEqual(expected));
      expect(fake.byName('Report')?.id).not.toBe(formerId);
    });

    it('asks before leaving with incomplete numbers, and staying keeps them', async () => {
      const { router } = await start(sample());
      await open('Report');
      await userEvent.keyboard('5');
      await goToSection('Settings');

      await userEvent.click(await screen.findByRole('button', { name: 'Stay' }, { timeout: 3000 }));
      expect(router.state.location.pathname).toBe(path);
      expect(number('Optimistic', 'Report')).toHaveValue('5');
    });

    it('waits for the same person after the end of the session', async () => {
      const { fake } = await start(sample());
      server.use(anonymousUser());
      fake.fail('estimate', { status: 401 });
      await open('Report');
      await userEvent.keyboard('1{Tab}2{Tab}6{Enter}');

      const banner = await screen.findByRole('region', { name: 'Session ended' });
      expect(estimateButton('Report')).toHaveAccessibleName('Estimate Report: expected 2.5 man-hours');
      server.use(currentUser());
      await userEvent.click(within(banner).getByRole('button', { name: 'Continue' }));
      await waitFor(() => expect(storedEstimate(fake, 'Report')).toEqual(estimate(1, 2, 6)));
    });
  });

  describe('User Story 1: column headings', () => {
    const headings = (area: string) =>
      within(screen.queryByRole('table', { name: `Work items of ${area}` }) ?? document.createElement('div'))
        .queryAllByRole('columnheader', { hidden: true })
        .map((heading) => heading.getAttribute('aria-label') ?? heading.textContent);

    it('names the columns and their unit in every expanded area with items', async () => {
      await start(sample().filter((item) => item.areaId === analysis));

      expect(headings('Analysis')).toEqual([
        'Work item',
        'Optimistic, in man-hours',
        'Most likely, in man-hours',
        'Pessimistic, in man-hours',
        'Expected, in man-hours',
        'Actions',
      ]);
      expect(headings('Design')).toEqual([]);
    });

    it('goes with the rows of a collapsed area', async () => {
      await start(sample());
      await userEvent.click(screen.getByRole('button', { name: 'Analysis' }));

      await waitFor(() => expect(headings('Analysis')).toEqual([]));
      expect(headings('Design')).toHaveLength(6);
    });
  });

  describe('User Story 2: totals', () => {
    const areaTotal = (areaId: string) => plainSpaces(document.querySelector(`[data-area="${areaId}"]`)?.textContent);
    /** The line above the areas */
    const projectTotal = () =>
      Array.from(screen.getByRole('region', { name: 'Work items' }).querySelectorAll('span'))
        .filter((element) => /MH expected$|^Nothing estimated$|not estimated$/.test(element.textContent) && !element.closest('[data-area], [role="table"]'))
        .filter((element, _, all) => !all.some((other) => other !== element && element.contains(other)))
        .map((element) => plainSpaces(element.textContent));
    const sums = (name: string) =>
      Array.from(rowElement(name).querySelectorAll('[data-estimate]')).map((cell) => cell.textContent.replace(/^Sum /, ''));

    it('are the same with and without risks (012 FR-016)', async () => {
      const items = estimated({ Fields: estimate(1, 2, 6), Report: estimate(1, 1, 1) });
      await start(items);
      const without = [projectTotal(), areaTotal(analysis), sums('Login')];
      const risks = risksServer([risk('Late', { rating: { likelihood: 'likely', impact: 'severe' }, impactMh: 500, workItemId: items[0].id })]);
      server.use(...risks.handlers);
      await goToSection('Risks');
      expect(await screen.findByText('350.0 MH risk reserve')).toBeInTheDocument();

      await goToSection('Work items');
      await waitFor(() => expect(projectTotal()).toHaveLength(2));
      expect([projectTotal(), areaTotal(analysis), sums('Login')]).toEqual(without);
    });

    it('follow right after Enter, and count the stored estimate again when the store fails', async () => {
      const { fake } = await start(estimated({ Fields: estimate(1, 2, 6), Report: estimate(1, 1, 1) }));
      expect(sums('Login')).toEqual(['1', '2', '6', '2.5']);
      expect(projectTotal()).toEqual(['3.5 MH expected', '2 of 4 not estimated']);
      fake.fail('estimate', { status: 409, code: 'ProjectBusy' });
      const release = fake.hold();

      await open('Reset');
      await userEvent.keyboard('2{Tab}3{Tab}5');
      expect(sums('Login')[3]).toBe('2.5');
      await userEvent.keyboard('{Enter}');

      expect(sums('Login')).toEqual(['3', '5', '11', '5.7']);
      expect(sums('Form')).toEqual(['1', '2', '6', '2.5']);
      expect(areaTotal(analysis)).toContain('6.7 MH expected');
      expect(projectTotal()).toEqual(['6.7 MH expected', '1 of 4 not estimated']);

      release();
      await screen.findByText('Not saved.');
      expect(sums('Login')).toEqual(['1', '2', '6', '2.5']);
      expect(projectTotal()).toEqual(['3.5 MH expected', '2 of 4 not estimated']);
    });

    it('say that nothing is estimated instead of 0', async () => {
      await start(sample());

      expect(projectTotal()).toEqual(['Nothing estimated']);
      expect(areaTotal(design)).toContain('Nothing estimated');
      expect(rowElement('Login')).toHaveTextContent('nothing estimated');
      expect(rowElement('Login')).not.toHaveTextContent(/\b0\b/);
    });

    it('are missing without items', async () => {
      await start([]);

      expect(projectTotal()).toEqual([]);
      expect(areaTotal(analysis)).not.toMatch(/MH|estimated/);
    });

    it('open no input on a branch, and say how many leaves are missing', async () => {
      await start(estimated({ Fields: estimate(1, 2, 6) }));
      expect(within(rowElement('Login')).queryByRole('button', { name: /^(Estimate|Optimistic|Most likely|Pessimistic)/, hidden: true })).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Expected of Login: sum 2.5 man-hours, 1 of 2 not estimated' }));

      expect(await screen.findByRole('dialog', { name: 'About the expected effort of Login' })).toHaveTextContent('1 of 2 not estimated.');
      expect(openNumbers()).toEqual([]);
    });

    it('stay while a branch or an area is collapsed', async () => {
      await start(estimated({ Fields: estimate(1, 2, 6), Reset: estimate(2, 3, 5) }));
      await userEvent.click(screen.getByRole('button', { name: 'Items under Login' }));
      expect(sums('Login')).toEqual(['3', '5', '11', '5.7']);

      await userEvent.click(screen.getByRole('button', { name: 'Analysis' }));
      await waitFor(() => expect(shown()).toEqual([]));
      expect(areaTotal(analysis)).toContain('5.7 MH expected');
      expect(areaTotal(analysis)).toContain('1 of 3 not estimated');
    });
  });
});

describe('what assistive technology hears about estimates (FR-025)', () => {
  // Problems of the page are alerts in the row; refusals of the server arrive as messages, which are announced too
  const live = () =>
    Array.from(document.querySelectorAll('[role="alert"], [role="status"], [role="alertdialog"], [aria-live]'))
      .map((element) => element.textContent)
      .filter(Boolean);
  const type = async (keys: string) => {
    await userEvent.click(screen.getByRole('button', { name: /^Estimate Report: / }));
    await userEvent.keyboard(keys);
  };

  it('is nothing for a stored estimate and new totals', async () => {
    const { fake } = await start(sample());
    await type('1{Tab}2{Tab}6{Enter}{Escape}');
    await waitFor(() => expect(fake.byName('Report')?.estimate).toEqual({ optimistic: 1, mostLikely: 2, pessimistic: 6 }));

    expect(screen.getByText('1.4 to 3.6 MH at 80 %')).toBeInTheDocument();
    expect(live()).toEqual([]);
  });

  it('is the reason when numbers are refused, by the page and by the server', async () => {
    const { fake } = await start(sample());
    await type('8{Enter}');
    await waitFor(() => expect(live().join()).toContain('Enter the most likely and pessimistic effort too.'));
    expect(screen.getByRole('textbox', { name: 'Most likely of Report' })).toHaveAccessibleDescription(/Enter the most likely/);

    fake.fail('estimate', { status: 409, code: 'WorkItemEstimateChanged' });
    await userEvent.keyboard('8{Tab}9{Enter}{Escape}');
    await waitFor(() => expect(live().join()).toContain('Someone changed this estimate after you opened it'));
  });
});

describe('User Story 6: estimating on a phone', () => {
  const button = (name: string) => screen.getByRole('button', { name });
  const input = (label: string) => screen.getByRole('textbox', { name: `${label} of Report` });
  const chooseEstimate = async () => {
    await userEvent.click(button('Actions for Report'));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Estimate' }));
    await waitFor(() => expect(input('Optimistic')).toHaveFocus());
  };

  it('opens the numbers from the menu, stores them with "Done" and returns the focus', async () => {
    const { fake } = await start(sample());
    await chooseEstimate();
    expect(input('Optimistic')).toHaveAttribute('inputmode', 'decimal');
    await userEvent.keyboard('1{Tab}2{Tab}6');
    await userEvent.click(button('Done with the estimate of Report'));

    await waitFor(() => expect(button('Estimate Report: expected 2.5 man-hours')).toHaveFocus());
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    await waitFor(() => expect(fake.byName('Report')?.estimate).toEqual({ optimistic: 1, mostLikely: 2, pessimistic: 6 }));
  });

  it('stores nothing with "Cancel" and shows the stored numbers again', async () => {
    const { fake } = await start(sample().map((item) => ({ ...item, estimate: item.name === 'Report' ? { optimistic: 1, mostLikely: 2, pessimistic: 6 } : null })));
    await userEvent.click(button('Estimate Report: expected 2.5 man-hours'));
    await userEvent.keyboard('5');
    await userEvent.click(button('Cancel the estimate of Report'));

    await waitFor(() => expect(button('Estimate Report: expected 2.5 man-hours')).toHaveFocus());
    expect(sentActions(fake)).toEqual([]);
  });

  it('leads back to numbers that are open because they cannot be stored', async () => {
    await start(sample());
    await chooseEstimate();
    await userEvent.keyboard('8');
    await userEvent.click(button('Done with the estimate of Report'));
    await screen.findByText(/Enter the most likely and pessimistic effort too/);

    await chooseEstimate();
    expect(input('Optimistic')).toHaveValue('8');
  });

  it('offers no "Estimate" for a branch', async () => {
    await start(sample());
    await userEvent.click(button('Actions for Login'));

    expect(await screen.findByRole('menuitem', { name: 'Description' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Estimate' })).not.toBeInTheDocument();
  });
});

describe('User Story 4: ranges', () => {
  /** Ten items of 1 / 2 / 6 in Analysis, and one without an estimate in Design */
  const ten = () => [
    ...Array.from({ length: 10 }, (_, index) => ({
      ...workItem(`Item ${index + 1}`, analysis),
      estimate: { optimistic: 1, mostLikely: 2, pessimistic: 6 },
    })),
    workItem('Sketches', design),
  ];
  const estimationPath = `/projects/${projectId}/settings/estimation`;
  const areaTotal = (areaId: string) => plainSpaces(document.querySelector(`[data-area="${areaId}"]`)?.textContent);
  const openNote = async (name: string) => {
    await userEvent.click(screen.getByRole('button', { name: `About the total of ${name}` }));
    return screen.findByRole('dialog', { name: `About the total of ${name}` });
  };

  it('stand beside the expected effort, and the project names the confidence', async () => {
    await start(ten());

    expect(areaTotal(analysis)).toContain('25.0 MH expected');
    expect(areaTotal(analysis)).toContain('19 to 31 MH');
    expect(areaTotal(analysis)).not.toContain('80 %');
    expect(areaTotal(design)).toContain('Nothing estimated');
    expect(areaTotal(design)).not.toMatch(/\d to \d/);
    expect(screen.getByText('19 to 31 MH at 80 %')).toBeInTheDocument();
    expect(screen.getByText('1 of 11 not estimated')).toBeInTheDocument();
  });

  it('follow the settings of the project, which the notes name', async () => {
    await start(ten(), { estimation: { ...defaultEstimationModel, correlation: 0, spreadDivisor: 2.6, rangeConfidence: 95 } });
    // 1.96 × √10 × 5 ÷ 2.6
    expect(screen.getByText('13 to 37 MH at 95 %')).toBeInTheDocument();

    const ofProject = await openNote('the project');
    expect(ofProject).toHaveTextContent('Items without an estimate are not included.');
    expect(ofProject).toHaveTextContent('Do not add up the ranges of areas.');
    expect(ofProject).toHaveTextContent('In use: confidence 95 %, correlation 0, spread divisor 2.6');
    await userEvent.keyboard('{Escape}');

    const ofArea = await openNote('Analysis');
    expect(ofArea).toHaveTextContent('In use: confidence 95 %, correlation 0, spread divisor 2.6');
    expect(ofArea).not.toHaveTextContent('Do not add up');
  });

  it('follow an estimate at once', async () => {
    const { fake } = await start(ten());
    const release = fake.hold();
    await userEvent.click(screen.getByRole('button', { name: /^Estimate Sketches: / }));
    await userEvent.keyboard('10{Tab}10{Tab}10{Enter}');

    expect(screen.getByText('29 to 41 MH at 80 %')).toBeInTheDocument();
    expect(areaTotal(design)).toContain('10 to 10 MH');
    release();
  });

  it('link to the settings, with the keyboard too', async () => {
    const { router } = await start(ten());
    // The note opens on focus
    act(() => screen.getByRole('button', { name: 'About the total of the project' }).focus());
    const note = await screen.findByRole('dialog', { name: 'About the total of the project' });
    // The way there with Tab needs a real browser: see the story LinksByKeyboard of Popover
    act(() => within(note).getByRole('link', { name: 'Estimation settings' }).focus());
    await userEvent.keyboard('{Enter}');

    await waitFor(() => expect(router.state.location).toMatchObject({ pathname: estimationPath, hash: '' }));
    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'Estimation' })).toHaveFocus());
    expect(screen.getByRole('button', { name: 'How it is calculated' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('link to the opened calculation', async () => {
    const { router } = await start(ten());
    await userEvent.click(within(await openNote('Analysis')).getByRole('link', { name: 'How it is calculated' }));

    const title = await screen.findByRole('button', { name: 'How it is calculated' });
    await waitFor(() => expect(title).toHaveFocus());
    expect(title).toHaveAttribute('aria-expanded', 'true');
    expect(router.state.location.pathname).toBe(estimationPath);
  });

  it('ask before a link leaves typed numbers that are not stored', async () => {
    const { fake, router } = await start(ten());
    await userEvent.click(screen.getByRole('button', { name: /^Estimate Sketches: / }));
    await userEvent.keyboard('4');
    await userEvent.click(within(await openNote('the project')).getByRole('link', { name: 'Estimation settings' }));

    expect(await screen.findByRole('alertdialog', { name: 'Leave without saving?' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Stay' }));
    expect(router.state.location.pathname).toBe(path);
    expect(screen.getByRole('textbox', { name: 'Optimistic of Sketches' })).toHaveValue('4');
    expect(sentActions(fake)).toEqual([]);
  });
});

describe('estimates in a changing tree', () => {
  const kept = { optimistic: 10, mostLikely: 20, pessimistic: 30 };
  const own = { optimistic: 1, mostLikely: 2, pessimistic: 6 };
  /** Form keeps an estimate from the time before Fields, which has one too. Reset has none */
  const estimated = () => sample().map((item) => ({ ...item, estimate: item.name === 'Form' ? kept : item.name === 'Fields' ? own : null }));

  /** The four numbers of a row; the last one is the expected effort */
  const numbers = (name: string, index = 0) => {
    const row = screen.getAllByRole('button', { name: `Move ${name}` })[index]?.closest('[data-work-item]');
    return Array.from(row?.querySelectorAll('[data-estimate]') ?? []).map((cell) => (cell.querySelector('span') ?? cell).textContent.replace(/^Sum /, ''));
  };
  const leaf = (name: string) => screen.getByRole('button', { name: new RegExp(`^Estimate ${name}: `) }).getAttribute('aria-label');
  const type = async (name: string, keys: string) => {
    await userEvent.click(screen.getByRole('button', { name: new RegExp(`^Estimate ${name}: `) }));
    await userEvent.keyboard(keys);
  };
  const branchButton = (name: string) => screen.getByRole('button', { name: new RegExp(`^Expected of ${name}: `) });

  it('keeps the estimate of an item that gets its first child, and says so', async () => {
    const { fake } = await start(sample());
    await type('Report', '1{Tab}2{Tab}6{Enter}{Escape}');
    await click('Add child to Report');
    await userEvent.type(await newInput('Report'), 'Chart{Enter}{Escape}');

    expect(branchButton('Report')).toHaveAccessibleName('Expected of Report: nothing estimated, has an own estimate');
    await userEvent.click(branchButton('Report'));
    const note = await screen.findByRole('dialog', { name: 'About the expected effort of Report' });
    expect(note).toHaveTextContent('Nothing estimated.');
    expect(note).toHaveTextContent('Own estimate 1 / 2 / 6 (optimistic / most likely / pessimistic). It counts again once this item has no children.');
    await waitFor(() => expect(stored(fake)).toContain('-Chart'));
    expect(fake.byName('Report')?.estimate).toEqual(own);
  });

  it('counts the kept estimate again once the last child is deleted, and not after the undo', async () => {
    await start(estimated());
    expect(numbers('Login')[3]).toBe('2.5');

    await click('Delete Fields');
    expect(leaf('Form')).toBe('Estimate Form: expected 20.0 man-hours');
    expect(numbers('Login')).toEqual(['10', '20', '30', '20.0']);

    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    expect(leaf('Fields')).toBe('Estimate Fields: expected 2.5 man-hours');
    expect(numbers('Login')[3]).toBe('2.5');
  });

  it('moves the numbers with the last child into another area', async () => {
    const { fake } = await start(estimated());
    act(() => tree.root?.onMove({ id: fake.byName('Fields')?.id ?? '', groupId: design, parentId: null, afterId: null }));

    expect(leaf('Form')).toBe('Estimate Form: expected 20.0 man-hours');
    expect(leaf('Fields')).toBe('Estimate Fields: expected 2.5 man-hours');
    expect(document.querySelector(`[data-area="${analysis}"]`)).toHaveTextContent('20.0 MH expected');
    expect(document.querySelector(`[data-area="${design}"]`)).toHaveTextContent('2.5 MH expected');
    await waitFor(() => expect(stored(fake, design)).toEqual(['Fields', 'Sketches']));
    expect(fake.byName('Fields')?.estimate).toEqual(own);
  });

  it('deletes a branch and brings back every estimate, kept ones included', async () => {
    const { fake } = await start(estimated());
    await click('Delete Login');
    expect(screen.queryByText('2.5 MH')).not.toBeInTheDocument();
    await waitFor(() => expect(stored(fake)).toEqual(['Report']));

    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    expect(numbers('Login')).toEqual(['1', '2', '6', '2.5']);
    await waitFor(() => expect(stored(fake)).toContain('Login'));
    expect(['Login', 'Form', 'Fields', 'Reset'].map((name) => fake.byName(name)?.estimate)).toEqual([null, kept, own, null]);
  });

  it('counts the estimates of a copy at once', async () => {
    const { fake } = await start(estimated());
    const release = fake.hold();
    await click('Duplicate Login');
    await userEvent.keyboard('Logout{Enter}');

    expect(numbers('Logout')).toEqual(['1', '2', '6', '2.5']);
    expect(document.querySelector(`[data-area="${analysis}"]`)).toHaveTextContent('5.0 MH expected');
    release();
    await waitFor(() => expect(fake.state.items.filter((item) => item.name === 'Form').map((item) => item.estimate)).toEqual([kept, kept]));
  });

  it('copies the stored estimate and leaves typed numbers with their item, also through a delete and its undo', async () => {
    const { fake } = await start(estimated());
    fake.fail('estimate', { status: 409, code: 'ProjectBusy' });
    await type('Fields', '2{Tab}3{Tab}7{Enter}{Escape}');
    await screen.findByText('Not saved.');

    await click('Duplicate Fields');
    await userEvent.keyboard('Copy{Enter}');
    expect(leaf('Copy')).toBe('Estimate Copy: expected 2.5 man-hours');
    expect(leaf('Fields')).toBe('Estimate Fields: expected 3.5 man-hours');

    await click('Delete Fields');
    expect(screen.queryByText('Not saved.')).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Retry the estimate of Fields' }));
    await waitFor(() => expect(fake.byName('Fields')?.estimate).toEqual({ optimistic: 2, mostLikely: 3, pessimistic: 7 }));
    expect(fake.byName('Copy')?.estimate).toEqual(own);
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
