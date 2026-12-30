import type { QueryClient } from '@tanstack/react-query';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it, vi } from 'vitest';
import { routeTree } from '@/app/router/routes';
import type { SortableMove } from '@/components/ui/SortableList';
import type { components } from '@/lib/api/schema';
import { holdSession } from '@/lib/api/sessionHold';
import { setSignInNavigator } from '@/lib/api/signIn';
import { anonymousUser, currentUser, defaultCurrentUser, defaultEstimationModel, defaultWarrantyModel, noDocuments, problem, server } from '@/test/msw';
import { renderWithRouter } from '@/test/renderWithRouter';
import { risk } from '@/test/risksServer';
import { workItem } from '@/test/workItemsServer';
import type { Risk } from './api';
import { areaTemplates } from './areaTemplates';

// jsdom has no layout, so a drag cannot run here (the SortableList stories drag in a browser).
// The real list renders; this only records its props, so a test can make the drop happen
const sortable = vi.hoisted(() => ({ root: undefined as { onMove: (move: SortableMove) => void; disabled?: boolean } | undefined }));
vi.mock('@/components/ui/SortableList', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/ui/SortableList')>();
  const { createElement } = await import('react');
  type RootProps = Parameters<typeof actual.SortableList.Root>[0];
  function RecordingRoot(props: RootProps) {
    sortable.root = props;
    return createElement(actual.SortableList.Root, props);
  }
  return { ...actual, SortableList: { ...actual.SortableList, Root: RecordingRoot } };
});

type Project = components['schemas']['ProjectModel'];
type AreaModel = components['schemas']['ProjectAreaModel'];
type AreasModel = components['schemas']['ProjectAreasModel'];
type SetUpRequest = components['schemas']['SetUpProjectAreasRequest'];
type ContentRequest = components['schemas']['ProjectAreaContentRequest'];
type UpdateRequest = components['schemas']['UpdateProjectAreaRequest'];
type MoveRequest = components['schemas']['MoveProjectAreaRequest'];

/** A request a test may check: what was sent where */
interface Sent {
  method: string;
  areaId?: string;
  body?: unknown;
  version?: string | null;
  workItemCount?: number;
}

const gardenId = '0193f0b6-0000-7000-8000-000000000001';
const areasPath = `/projects/${gardenId}/areas`;

const garden: Project = {
  id: gardenId,
  name: 'Garden',
  version: '0193f0c2-0000-7000-8000-000000000001',
  estimation: defaultEstimationModel,
  ...defaultWarrantyModel,
};

let nextId = 1;

/** A stored area with fresh ids */
function area(name: string, targetWorkloadShare: number, description = ''): AreaModel {
  const id = `0193f0d0-0000-7000-8000-${String(nextId++).padStart(12, '0')}`;
  return { id, name, description, targetWorkloadShare, position: 0, version: `${id}-v1` };
}

/**
 * The project and its areas as the server holds them. Each test changes `areas` or the handlers it needs;
 * answers are built from the current state, like the server's.
 */
function areasServer(initial: AreaModel[] = []) {
  const state = { areas: initial, version: 'list-v1', setUps: [] as SetUpRequest[], sent: [] as Sent[], workItems: [] as ReturnType<typeof workItem>[], risks: [] as Risk[], risksStatus: 200 };
  let listVersion = 1;
  const changed = () => {
    state.version = `list-v${++listVersion}`;
  };
  const isTaken = (name: string, exceptId?: string) =>
    state.areas.some((item) => item.id !== exceptId && item.name.toLowerCase() === name.trim().toLowerCase());
  const nameTaken = () =>
    problem(400, { code: 'ProjectAreaNameTaken', errors: { Name: ['Another area of this project already has this name.'] } });

  const model = (): AreasModel => {
    const shareTotal = state.areas.reduce((total, item) => total + Number(item.targetWorkloadShare), 0);
    return {
      version: state.version,
      shareTotal,
      sharesComplete: state.areas.length > 0 && shareTotal === 100,
      items: state.areas.map((item, index) => ({ ...item, position: index + 1 })),
    };
  };

  const handlers = [
    noDocuments(),
    http.get('*/api/projects/:id/work-items', () =>
      HttpResponse.json({ items: state.workItems.map((item, index) => ({ ...item, position: index + 1, isBranch: false })) }),
    ),
    http.get('*/api/projects/:id/risks', () =>
      state.risksStatus === 200 ? HttpResponse.json({ items: state.risks.map((item, index) => ({ ...item, position: index + 1 })) }) : problem(state.risksStatus),
    ),
    http.get('*/api/projects/:id', ({ params }) => (params.id === gardenId ? HttpResponse.json(garden) : problem(404))),
    http.get('*/api/projects/:id/areas', () => HttpResponse.json(model())),
    http.post('*/api/projects/:id/areas/setup', async ({ request }) => {
      const body = (await request.json()) as SetUpRequest;
      state.setUps.push(body);
      if (state.areas.length > 0) {
        return problem(409, { code: 'ProjectAreasNotEmpty' });
      }
      state.areas = body.areas.map((entry) => area(entry.name, Number(entry.targetWorkloadShare), entry.description));
      changed();
      return HttpResponse.json(model());
    }),
    http.post('*/api/projects/:id/areas', async ({ request }) => {
      const body = (await request.json()) as ContentRequest;
      state.sent.push({ method: 'POST', body });
      if (isTaken(body.name)) {
        return nameTaken();
      }
      state.areas = [...state.areas, area(body.name.trim(), Number(body.targetWorkloadShare), body.description)];
      changed();
      return HttpResponse.json(model());
    }),
    http.put('*/api/projects/:id/areas/:areaId', async ({ params, request }) => {
      const body = (await request.json()) as UpdateRequest;
      state.sent.push({ method: 'PUT', areaId: String(params.areaId), body });
      const index = state.areas.findIndex((item) => item.id === params.areaId);
      if (index < 0) {
        return problem(404);
      }
      const current = state.areas[index];
      if (current.version !== body.version) {
        return problem(409, { code: 'ProjectAreaChanged' });
      }
      if (isTaken(body.name, current.id)) {
        return nameTaken();
      }
      const revision = Number(current.version.slice(current.version.lastIndexOf('-v') + 2)) + 1;
      state.areas = state.areas.map((item, at) =>
        at === index
          ? {
              ...item,
              name: body.name.trim(),
              description: body.description,
              targetWorkloadShare: Number(body.targetWorkloadShare),
              version: `${item.id}-v${revision}`,
            }
          : item,
      );
      changed();
      return HttpResponse.json(model());
    }),
    http.put('*/api/projects/:id/areas/:areaId/position', async ({ params, request }) => {
      const body = (await request.json()) as MoveRequest;
      state.sent.push({ method: 'MOVE', areaId: String(params.areaId), body });
      if (body.version !== state.version) {
        return problem(409, { code: 'ProjectAreasChanged' });
      }
      const moved = state.areas.find((item) => item.id === params.areaId);
      if (!moved) {
        return problem(404);
      }
      const rest = state.areas.filter((item) => item !== moved);
      state.areas = [...rest.slice(0, Number(body.position) - 1), moved, ...rest.slice(Number(body.position) - 1)];
      changed();
      return HttpResponse.json(model());
    }),
    http.delete('*/api/projects/:id/areas/:areaId', ({ params, request }) => {
      const query = new URL(request.url).searchParams;
      const version = query.get('version');
      const workItemCount = Number(query.get('workItemCount'));
      state.sent.push({ method: 'DELETE', areaId: String(params.areaId), version, workItemCount });
      const current = state.areas.find((item) => item.id === params.areaId);
      if (!current) {
        return problem(404);
      }
      if (current.version !== version) {
        return problem(409, { code: 'ProjectAreaChanged' });
      }
      if (state.workItems.filter((item) => item.areaId === current.id).length > workItemCount) {
        return problem(409, { code: 'ProjectAreaWorkItemsChanged' });
      }
      state.areas = state.areas.filter((item) => item.id !== current.id);
      state.workItems = state.workItems.filter((item) => item.areaId !== current.id);
      changed();
      return HttpResponse.json(model());
    }),
  ];

  return { state, handlers, model };
}

function renderAreas(fake: ReturnType<typeof areasServer>, path = areasPath) {
  server.use(currentUser(), ...fake.handlers);
  return renderWithRouter(routeTree, { initialPath: path });
}

async function rowNames() {
  const list = await screen.findByRole('list', { name: 'Areas' });
  return within(list)
    .getAllByRole('textbox', { name: /^Name/ })
    .map((input) => (input as HTMLInputElement).value);
}

/** The share total; the drag and drop live region is a status too */
function shareTotal() {
  const total = screen.getAllByRole('status').find((element) => element.textContent?.startsWith('Shares total'));
  expect(total).toBeDefined();
  return total as HTMLElement;
}

describe('the Areas section', () => {
  it('gives the focus to its heading when a link asks for it', async () => {
    const { router } = renderAreas(areasServer());
    await screen.findByRole('heading', { level: 2, name: 'Areas' });

    await act(() => router.navigate({ to: '/projects/$projectId/documents', params: { projectId: gardenId } }));
    await act(() => router.navigate({ to: '/projects/$projectId/areas', params: { projectId: gardenId }, state: { focusHeading: true } }));

    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'Areas' })).toHaveFocus());
  });

  it('sits between Boundaries and Work items in the project menu and has its own address', async () => {
    const fake = areasServer();
    const { router } = renderAreas(fake, `/projects/${gardenId}/documents`);

    const nav = await screen.findByRole('navigation', { name: 'Project sections' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(['Summary', 'Documents', 'Boundaries', 'Areas', 'Work items', 'Risks', 'Export', 'Settings']);

    await userEvent.click(within(nav).getByRole('link', { name: 'Areas' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(areasPath));
    expect(within(nav).getByRole('link', { name: 'Areas' })).toHaveAttribute('aria-current', 'page');
    expect(await screen.findByRole('heading', { level: 2, name: 'Areas' })).toBeInTheDocument();
  });
});

describe('a project without areas', () => {
  it('explains areas and offers both templates', async () => {
    renderAreas(areasServer());

    expect(await screen.findByRole('heading', { name: 'This project has no areas yet' })).toBeInTheDocument();
    expect(screen.getByText(/Areas split a project into large parts of work/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Apply Full Software Development' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Apply Only Implementation' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add an area yourself' })).toBeInTheDocument();
  });

  it.each(areaTemplates.map((template) => [template.name, template] as const))(
    'applying %s sends its exact content and shows its rows with a complete total',
    async (name, template) => {
      const fake = areasServer();
      renderAreas(fake);

      await userEvent.click(await screen.findByRole('button', { name: `Apply ${name}` }));

      expect(await rowNames()).toEqual(template.areas.map((entry) => entry.name));
      expect(shareTotal()).toHaveTextContent('Shares total 100 %');
      expect(fake.state.setUps).toEqual([
        { areas: template.areas.map(({ name: n, description, targetWorkloadShare }) => ({ name: n, description, targetWorkloadShare })) },
      ]);
    },
  );

  it('disables the templates while one applies and sends it once', async () => {
    const fake = areasServer();
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    renderAreas(fake);
    // Later handlers win, so this one replaces the fake's
    server.use(
      http.post('*/api/projects/:id/areas/setup', async ({ request }) => {
        fake.state.setUps.push((await request.json()) as SetUpRequest);
        await held;
        fake.state.areas = [area('Implementation', 100), area('Others', 0)];
        return HttpResponse.json(fake.model());
      }),
    );

    const apply = await screen.findByRole('button', { name: 'Apply Only Implementation' });
    await userEvent.click(apply);

    await waitFor(() => expect(screen.getByRole('button', { name: 'Apply Full Software Development' })).toBeDisabled());
    expect(screen.getByRole('button', { name: 'Add an area yourself' })).toBeDisabled();
    await userEvent.click(apply);
    release();

    expect(await rowNames()).toEqual(['Implementation', 'Others']);
    expect(fake.state.setUps).toHaveLength(1);
  });

  it.each(['ProjectAreasNotEmpty', 'ProjectAreasChanged'])('shows the current areas after a 409 %s', async (code) => {
    const fake = areasServer();
    renderAreas(fake);
    const apply = await screen.findByRole('button', { name: 'Apply Full Software Development' });
    // Another member set up the areas in the meantime
    fake.state.areas = [area('Research', 60), area('Build', 40)];
    server.use(http.post('*/api/projects/:id/areas/setup', () => problem(409, { code })));

    await userEvent.click(apply);

    expect(await rowNames()).toEqual(['Research', 'Build']);
    expect(screen.queryByRole('list', { name: 'Templates' })).not.toBeInTheDocument();
  });

  it('keeps the templates with a retry after any other failure', async () => {
    const fake = areasServer();
    renderAreas(fake);
    let calls = 0;
    server.use(
      http.post('*/api/projects/:id/areas/setup', async ({ request }) => {
        const body = (await request.json()) as SetUpRequest;
        if (++calls === 1) {
          return problem(500);
        }
        fake.state.areas = body.areas.map((entry) => area(entry.name, Number(entry.targetWorkloadShare), entry.description));
        return HttpResponse.json(fake.model());
      }),
    );

    await userEvent.click(await screen.findByRole('button', { name: 'Apply Only Implementation' }));

    expect(await screen.findByText('The template could not be applied. Try again.')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Templates' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await rowNames()).toEqual(['Implementation', 'Others']);
  });
});

describe('a project with areas', () => {
  it('shows the rows in the stored order, each with a move handle, and no templates', async () => {
    renderAreas(areasServer([area('Analysis', 15), area('Design', 10), area('Implementation', 75)]));

    expect(await rowNames()).toEqual(['Analysis', 'Design', 'Implementation']);
    for (const name of ['Analysis', 'Design', 'Implementation']) {
      expect(screen.getByRole('button', { name: `Move ${name}` })).toBeInTheDocument();
    }
    expect(shareTotal()).toHaveTextContent('Shares total 100 %');
    expect(screen.queryByRole('list', { name: 'Templates' })).not.toBeInTheDocument();
  });

  it('offers a retry when the areas fail to load', async () => {
    const fake = areasServer([area('Analysis', 100)]);
    let calls = 0;
    server.use(currentUser(), ...fake.handlers);
    server.use(http.get('*/api/projects/:id/areas', () => (++calls === 1 ? problem(500) : HttpResponse.json(fake.model()))));
    renderWithRouter(routeTree, { initialPath: areasPath });

    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));

    expect(await rowNames()).toEqual(['Analysis']);
  });
});

const field = (label: string, row: string) => screen.getByRole('textbox', { name: `${label} of ${row}` });
const share = (row: string) => screen.getByRole('textbox', { name: `Share (%) of ${row}` });

/** Waits for the rows, so their handles have registered */
async function renderRows(fake: ReturnType<typeof areasServer>) {
  const rendered = renderAreas(fake);
  await screen.findByRole('list', { name: 'Areas' });
  return rendered;
}

describe('saving a row', () => {
  it('enables Save only after a change, sends the row, confirms with a toast and keeps focus on Save', async () => {
    const design = area('Design', 10);
    const fake = areasServer([area('Analysis', 90), design]);
    await renderRows(fake);
    const save = screen.getByRole('button', { name: 'Save Design' });
    expect(save).toHaveAttribute('aria-disabled', 'true');

    await userEvent.type(field('Description', 'Design'), 'Screens.');
    await userEvent.clear(share('Design'));
    await userEvent.type(share('Design'), '20');
    expect(save).not.toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(save);

    expect(await screen.findByText('Area saved')).toBeInTheDocument();
    expect(fake.state.sent).toEqual([
      {
        method: 'PUT',
        areaId: design.id,
        body: { name: 'Design', description: 'Screens.', targetWorkloadShare: 20, version: design.version },
      },
    ]);
    const saved = screen.getByRole('button', { name: 'Save Design' });
    await waitFor(() => expect(saved).toHaveAttribute('aria-disabled', 'true'));
    expect(saved).toHaveFocus();
    expect(shareTotal()).toHaveTextContent('Shares total 110 %, 10 % over');
  });

  it('saves with Enter in the name field', async () => {
    const design = area('Design', 100);
    const fake = areasServer([design]);
    await renderRows(fake);

    await userEvent.clear(field('Name', 'Design'));
    await userEvent.type(field('Name', 'Design'), 'UX design{Enter}');

    expect(await screen.findByText('Area saved')).toBeInTheDocument();
    expect(field('Name', 'UX design')).toHaveFocus();
    expect(fake.state.sent).toHaveLength(1);
    expect(fake.state.areas[0].name).toBe('UX design');
  });

  it.each([
    ['a decimal share', '12.5', 'An area share must be a whole number from 0 to 100.'],
    // An English browser read it as 25
    ['a share with a decimal comma', '2,5', 'An area share must be a whole number from 0 to 100.'],
    // A Czech browser read it as 1
    ['a share with a separator', '1,000', 'An area share must be a whole number from 0 to 100.'],
    ['an empty share', '', 'Enter a share from 0 to 100.'],
  ])('refuses %s without sending', async (_case, typed, message) => {
    const fake = areasServer([area('Design', 100)]);
    await renderRows(fake);

    await userEvent.clear(share('Design'));
    if (typed) {
      await userEvent.type(share('Design'), typed);
    }
    await userEvent.click(screen.getByRole('button', { name: 'Save Design' }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(fake.state.sent).toEqual([]);
  });

  it('shows the server field error for a name another member took meanwhile', async () => {
    const fake = areasServer([area('Analysis', 50), area('Design', 50)]);
    await renderRows(fake);
    // Another member renamed Analysis to Research; this page still shows Analysis
    fake.state.areas[0] = { ...fake.state.areas[0], name: 'Research' };

    await userEvent.clear(field('Name', 'Design'));
    await userEvent.type(field('Name', 'Design'), 'research');
    await userEvent.click(screen.getByRole('button', { name: 'Save Design' }));

    expect(await screen.findByText('Another area of this project already has this name.')).toBeInTheDocument();
    expect(field('Name', 'Design')).toHaveAttribute('aria-invalid', 'true');
  });

  it('shows a server share error under the share', async () => {
    const fake = areasServer([area('Design', 100)]);
    await renderRows(fake);
    server.use(
      http.put('*/api/projects/:id/areas/:areaId', () =>
        problem(400, {
          code: 'ProjectAreaShareOutOfRange',
          errors: { TargetWorkloadShare: ['An area share must be a whole number from 0 to 100.'] },
        }),
      ),
    );

    await userEvent.clear(share('Design'));
    await userEvent.type(share('Design'), '50');
    await userEvent.click(screen.getByRole('button', { name: 'Save Design' }));

    expect(await screen.findByText('An area share must be a whole number from 0 to 100.')).toBeInTheDocument();
    expect(share('Design')).toHaveAttribute('aria-invalid', 'true');
  });

  it('shows names and descriptions with markup as plain text', async () => {
    const fake = areasServer([area('<script>alert(1)</script>', 100, '<b>bold</b> & more')]);
    const { container } = await renderRows(fake);

    expect(field('Name', '<script>alert(1)</script>')).toHaveValue('<script>alert(1)</script>');
    expect(field('Description', '<script>alert(1)</script>')).toHaveValue('<b>bold</b> & more');
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('b')).toBeNull();
  });
});

describe('adding an area', () => {
  it('starts the first area of a project at 100 % with focus in its name, and saving stores it', async () => {
    const fake = areasServer();
    renderAreas(fake);

    await userEvent.click(await screen.findByRole('button', { name: 'Add an area yourself' }));

    const name = await screen.findByRole('textbox', { name: 'Name of new area' });
    expect(name).toHaveFocus();
    expect(share('new area')).toHaveValue('100');
    expect(screen.getByRole('button', { name: 'Move new area' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.queryByRole('list', { name: 'Templates' })).not.toBeInTheDocument();

    await userEvent.type(name, 'Everything');
    await userEvent.click(screen.getByRole('button', { name: 'Save new area' }));

    expect(await screen.findByText('Area saved')).toBeInTheDocument();
    expect(fake.state.sent).toEqual([{ method: 'POST', body: { name: 'Everything', description: '', targetWorkloadShare: 100 } }]);
    const save = await screen.findByRole('button', { name: 'Save Everything' });
    expect(save).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Delete Everything' })).toBeInTheDocument();
    expect(shareTotal()).toHaveTextContent('Shares total 100 %');
  });

  it('starts a later area at 0 %, appends it, and Discard removes it without asking', async () => {
    const fake = areasServer([area('Analysis', 100)]);
    await renderRows(fake);

    await userEvent.click(screen.getByRole('button', { name: 'Add area' }));

    expect(await screen.findByRole('textbox', { name: 'Name of new area' })).toHaveFocus();
    expect(share('new area')).toHaveValue('0');
    expect(await rowNames()).toEqual(['Analysis', '']);

    await userEvent.click(screen.getByRole('button', { name: 'Discard new area' }));

    expect(await rowNames()).toEqual(['Analysis']);
    expect(screen.getByRole('button', { name: 'Move Analysis' })).toHaveFocus();
    expect(fake.state.sent).toEqual([]);
  });

  it('is unavailable at 20 areas and says why', async () => {
    const fake = areasServer(Array.from({ length: 19 }, (_, index) => area(`Area ${index + 1}`, index === 0 ? 100 : 0)));
    await renderRows(fake);
    const add = screen.getByRole('button', { name: 'Add area' });

    await userEvent.click(add);

    expect(add).toHaveAttribute('aria-disabled', 'true');
    expect(add).toHaveAccessibleDescription('A project can have at most 20 areas.');
  });
});

describe('deleting an area', () => {
  it('sends the version after confirming and moves focus to the next row', async () => {
    const design = area('Design', 50);
    const fake = areasServer([area('Analysis', 50), design, area('Delivery', 0)]);
    await renderRows(fake);

    await userEvent.click(screen.getByRole('button', { name: 'Delete Design' }));
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete area' }));

    await waitFor(async () => expect(await rowNames()).toEqual(['Analysis', 'Delivery']));
    expect(fake.state.sent).toEqual([{ method: 'DELETE', areaId: design.id, version: design.version, workItemCount: 0 }]);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Move Delivery' })).toHaveFocus());
  });

  it('moves focus to the previous row after deleting the last one, and to the heading after the only one', async () => {
    const fake = areasServer([area('Analysis', 50), area('Design', 50)]);
    await renderRows(fake);

    await userEvent.click(screen.getByRole('button', { name: 'Delete Design' }));
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete area' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Move Analysis' })).toHaveFocus());

    await userEvent.click(screen.getByRole('button', { name: 'Delete Analysis' }));
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete area' }));

    expect(await screen.findByRole('list', { name: 'Templates' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'Areas' })).toHaveFocus());
  });

  it('says how many work items go with it, and asks again when there are more by now', async () => {
    const design = area('Design', 50);
    const fake = areasServer([design]);
    fake.state.workItems = [workItem('Sketches', design.id), workItem('Icons', design.id)];
    await renderRows(fake);

    await userEvent.click(screen.getByRole('button', { name: 'Delete Design' }));
    const dialog = await screen.findByRole('alertdialog');
    await waitFor(() => expect(dialog).toHaveTextContent(/2 work items/));

    // Someone else adds one while the dialog is open
    fake.state.workItems = [...fake.state.workItems, workItem('Fonts', design.id)];
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete area' }));
    await waitFor(() => expect(screen.getByRole('alertdialog')).toHaveTextContent(/3 work items/));
    expect(fake.state.areas).toHaveLength(1);

    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete area' }));
    await waitFor(() => expect(fake.state.areas).toHaveLength(0));
    expect(fake.state.sent.map((sent) => sent.workItemCount)).toEqual([2, 3]);
  });

  it.each([
    [0, undefined],
    [1, '1 risk will lose its link to a work item.'],
    [2, '2 risks will lose their link to a work item.'],
  ])('says that %i risks lose their link, with the number from when it opens', async (count, text) => {
    const design = area('Design', 50);
    const other = area('Other', 50);
    const fake = areasServer([design, other]);
    const parent = workItem('Sketches', design.id);
    const child = workItem('Icons', design.id, parent.id);
    const elsewhere = workItem('Tests', other.id);
    fake.state.workItems = [parent, child, elsewhere];
    await renderRows(fake);
    fake.state.risks = [risk('Unlinked'), risk('Elsewhere', { workItemId: elsewhere.id }), ...[child, parent].slice(0, count).map(({ id }) => risk('Linked', { workItemId: id }))];

    await userEvent.click(screen.getByRole('button', { name: 'Delete Design' }));
    const dialog = await screen.findByRole('alertdialog');
    if (text) {
      await waitFor(() => expect(dialog).toHaveTextContent(text));
    } else {
      await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Delete area' })).toBeEnabled());
      expect(dialog).not.toHaveTextContent(/risk/);
    }
  });

  it('cannot be confirmed until the linked risks are known', async () => {
    const design = area('Design', 100);
    const fake = areasServer([design]);
    const sketches = workItem('Sketches', design.id);
    fake.state.workItems = [sketches];
    fake.state.risks = [risk('Linked', { workItemId: sketches.id })];
    fake.state.risksStatus = 500;
    await renderRows(fake);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Design' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(await within(dialog).findByText(/The risks could not be loaded/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Delete area' })).toBeDisabled();

    fake.state.risksStatus = 200;
    await userEvent.click(within(dialog).getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(dialog).toHaveTextContent('1 risk will lose its link to a work item.'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete area' }));
    await waitFor(() => expect(fake.state.areas).toHaveLength(0));
  });

  it('sends nothing when cancelled', async () => {
    const fake = areasServer([area('Design', 100)]);
    await renderRows(fake);

    await userEvent.click(screen.getByRole('button', { name: 'Delete Design' }));
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(fake.state.sent).toEqual([]);
    expect(await rowNames()).toEqual(['Design']);
  });
});

describe('the share total', () => {
  it.each([
    [[15, 10, 65], 'Shares total 90 %, 10 % missing'],
    [[15, 10, 85], 'Shares total 110 %, 10 % over'],
    [[15, 10, 75], 'Shares total 100 %'],
  ])('reads the stored shares %j as "%s"', async (shares, text) => {
    await renderRows(areasServer(shares.map((value, index) => area(`Area ${index + 1}`, value))));

    expect(shareTotal()).toHaveTextContent(text);
  });

  it('adds the total with unsaved changes while a typed share differs', async () => {
    await renderRows(areasServer([area('Analysis', 40), area('Design', 50)]));

    await userEvent.clear(share('Design'));
    await userEvent.type(share('Design'), '60');

    expect(shareTotal()).toHaveTextContent('Shares total 90 %, 10 % missing');
    expect(shareTotal()).toHaveTextContent('With unsaved changes: 100 %');
  });
});

describe('unsaved changes', () => {
  it.each([
    ['a changed row', async () => userEvent.type(field('Description', 'Design'), 'More.')],
    ['a draft', async () => userEvent.click(screen.getByRole('button', { name: 'Add area' }))],
  ])('asks before leaving the section with %s', async (_case, change) => {
    const { router } = await renderRows(areasServer([area('Design', 100)]));

    await change();
    await userEvent.click(within(screen.getByRole('navigation', { name: 'Project sections' })).getByRole('link', { name: 'Settings' }));

    const dialog = await screen.findByRole('alertdialog', { name: 'Leave without saving?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Stay' }));
    expect(router.state.location.pathname).toBe(areasPath);
  });
});

describe('the end of the session', () => {
  it('keeps the page and the typed values while undo of work items is on offer', async () => {
    const navigate = vi.fn();
    setSignInNavigator(navigate);
    await renderRows(areasServer([area('Design', 100)]));
    // As the work items do after a delete
    const release = holdSession(defaultCurrentUser.id);
    server.use(anonymousUser(), http.put('*/api/projects/:id/areas/:areaId', () => problem(401)));

    await userEvent.type(field('Description', 'Design'), 'My text.');
    await userEvent.click(screen.getByRole('button', { name: 'Save Design' }));

    expect(await screen.findByRole('region', { name: 'Session ended' })).toBeInTheDocument();
    expect(field('Description', 'Design')).toHaveValue('My text.');
    expect(navigate).not.toHaveBeenCalled();
    release();
  });
});

describe('changes by someone else', () => {
  it('keeps the typed values on a conflict and loads the latest version after confirming', async () => {
    const design = area('Design', 100);
    const fake = areasServer([design]);
    await renderRows(fake);
    // Another member saved Design meanwhile
    fake.state.areas[0] = { ...design, description: 'Their text.', version: `${design.id}-v9` };

    await userEvent.type(field('Description', 'Design'), 'My text.');
    await userEvent.click(screen.getByRole('button', { name: 'Save Design' }));

    expect(await screen.findByText(/Someone changed this area after you opened it/)).toBeInTheDocument();
    expect(field('Description', 'Design')).toHaveValue('My text.');

    await userEvent.click(screen.getByRole('button', { name: 'Load latest version' }));
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Load latest version' }));

    await waitFor(() => expect(field('Description', 'Design')).toHaveValue('Their text.'));
    expect(screen.queryByText(/Someone changed this area/)).not.toBeInTheDocument();
  });

  it('turns a changed row into a draft with a note when its area is gone on save', async () => {
    const design = area('Design', 50);
    const fake = areasServer([area('Analysis', 50), design]);
    await renderRows(fake);
    fake.state.areas = fake.state.areas.filter((item) => item.id !== design.id);

    await userEvent.type(field('Description', 'Design'), 'Mine.');
    await userEvent.click(screen.getByRole('button', { name: 'Save Design' }));

    expect(await screen.findByText(/This area was deleted by someone else/)).toBeInTheDocument();
    expect(field('Description', 'Design')).toHaveValue('Mine.');
    expect(screen.getByRole('button', { name: 'Discard Design' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Save Design' }));

    expect(await screen.findByText('Area saved')).toBeInTheDocument();
    expect(fake.state.sent[fake.state.sent.length - 1]).toEqual({
      method: 'POST',
      body: { name: 'Design', description: 'Mine.', targetWorkloadShare: 50 },
    });
    expect(screen.queryByText(/This area was deleted by someone else/)).not.toBeInTheDocument();
  });

  it('after a refetch, keeps a changed row whose area is gone as a draft and drops an unchanged one', async () => {
    const design = area('Design', 50);
    const delivery = area('Delivery', 0);
    const fake = areasServer([area('Analysis', 50), design, delivery]);
    const { queryClient } = await renderRows(fake);
    await userEvent.type(field('Description', 'Design'), 'Mine.');
    fake.state.areas = fake.state.areas.filter((item) => item.id !== design.id && item.id !== delivery.id);

    await queryClient.refetchQueries({ queryKey: ['projects', 'detail', gardenId, 'areas'] });

    await waitFor(async () => expect(await rowNames()).toEqual(['Analysis', 'Design']));
    expect(screen.getByText(/This area was deleted by someone else/)).toBeInTheDocument();
    expect(field('Description', 'Design')).toHaveValue('Mine.');
  });

  it('says the project is gone when it was deleted meanwhile', async () => {
    const fake = areasServer([area('Design', 100)]);
    await renderRows(fake);
    server.use(
      http.put('*/api/projects/:id/areas/:areaId', () => problem(404)),
      http.get('*/api/projects/:id/areas', () => problem(404)),
    );

    await userEvent.type(field('Description', 'Design'), 'Mine.');
    await userEvent.click(screen.getByRole('button', { name: 'Save Design' }));

    expect(await screen.findByText(/This project no longer exists/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to your projects' })).toBeInTheDocument();
  });
});

async function drop(fake: ReturnType<typeof areasServer>, name: string, toIndex: number) {
  const moved = fake.state.areas.find((item) => item.name === name);
  const fromIndex = fake.state.areas.findIndex((item) => item.name === name);
  expect(moved).toBeDefined();
  await act(async () => sortable.root?.onMove({ id: moved?.id ?? '', fromIndex, toIndex }));
}

/** Holds every answer to `method` until `release` runs */
function holdAnswers(method: 'put' | 'delete', path: string) {
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http[method](path, async () => {
      await held;
      return undefined;
    }),
  );
  return () => release();
}

describe('moving an area', () => {
  /** Drops `name` at `toIndex`, as the list does after a drag */
  it('shows the new order at once and sends the position with the list version', async () => {
    const analysis = area('Analysis', 30);
    const fake = areasServer([analysis, area('Design', 30), area('Delivery', 40)]);
    await renderRows(fake);
    expect(sortable.root?.disabled).toBe(false);

    await drop(fake, 'Analysis', 2);

    await waitFor(async () => expect(await rowNames()).toEqual(['Design', 'Delivery', 'Analysis']));
    expect(fake.state.sent).toEqual([{ method: 'MOVE', areaId: analysis.id, body: { position: 3, version: 'list-v1' } }]);
    expect(fake.state.areas.map((item) => item.name)).toEqual(['Design', 'Delivery', 'Analysis']);
  });

  it('puts the order back with a toast when the move fails', async () => {
    const fake = areasServer([area('Analysis', 30), area('Design', 30), area('Delivery', 40)]);
    await renderRows(fake);
    server.use(http.put('*/api/projects/:id/areas/:areaId/position', () => problem(500)));

    await drop(fake, 'Analysis', 2);

    expect(await screen.findByText('The area was not moved')).toBeInTheDocument();
    expect(screen.getByText('The order was put back. Try again.')).toBeInTheDocument();
    expect(await rowNames()).toEqual(['Analysis', 'Design', 'Delivery']);
  });

  it('reloads the list after a 409 and keeps the typed values of a changed row', async () => {
    const fake = areasServer([area('Analysis', 30), area('Design', 30), area('Delivery', 40)]);
    await renderRows(fake);
    await userEvent.type(field('Description', 'Design'), 'Mine.');
    // Another member added an area meanwhile, so this page's list version is old
    fake.state.areas = [...fake.state.areas, area('Support', 0)];
    fake.state.version = 'list-v9';

    await drop(fake, 'Analysis', 2);

    expect(await screen.findByText('The area was not moved')).toBeInTheDocument();
    await waitFor(async () => expect(await rowNames()).toEqual(['Analysis', 'Design', 'Delivery', 'Support']));
    expect(field('Description', 'Design')).toHaveValue('Mine.');
  });

  it('stops dragging while a move is stored, and allows it again afterwards', async () => {
    const fake = areasServer([area('Analysis', 50), area('Design', 50)]);
    await renderRows(fake);
    const release = holdAnswers('put', '*/api/projects/:id/areas/:areaId/position');

    await drop(fake, 'Analysis', 1);

    await waitFor(() => expect(sortable.root?.disabled).toBe(true));
    release();
    await waitFor(() => expect(sortable.root?.disabled).toBe(false));
  });

  it('stops dragging while a delete is stored, and allows it again afterwards', async () => {
    const fake = areasServer([area('Analysis', 50), area('Design', 50)]);
    await renderRows(fake);
    const release = holdAnswers('delete', '*/api/projects/:id/areas/:areaId');

    await userEvent.click(screen.getByRole('button', { name: 'Delete Design' }));
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete area' }));

    await waitFor(() => expect(sortable.root?.disabled).toBe(true));
    release();
    await waitFor(async () => expect(await rowNames()).toEqual(['Analysis']));
    expect(sortable.root?.disabled).toBe(false);
  });

  it('keeps unsaved values in the rows through a move', async () => {
    const fake = areasServer([area('Analysis', 30), area('Design', 30), area('Delivery', 40)]);
    await renderRows(fake);
    await userEvent.type(field('Description', 'Design'), 'Mine.');
    await userEvent.clear(share('Design'));
    await userEvent.type(share('Design'), '45');

    await drop(fake, 'Delivery', 0);

    await waitFor(async () => expect(await rowNames()).toEqual(['Delivery', 'Analysis', 'Design']));
    expect(field('Description', 'Design')).toHaveValue('Mine.');
    expect(share('Design')).toHaveValue('45');
    expect(screen.getByRole('button', { name: 'Save Design' })).not.toHaveAttribute('aria-disabled', 'true');
  });
});

describe('a read that arrives after a change', () => {
  /** Starts a refetch that the server answers with the list as it is now, but that reaches the page only on `deliver` */
  async function startLateRead(fake: ReturnType<typeof areasServer>, queryClient: QueryClient) {
    const before = fake.model();
    let deliver: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      deliver = resolve;
    });
    let started = false;
    server.use(
      http.get('*/api/projects/:id/areas', async () => {
        started = true;
        await held;
        return HttpResponse.json(before);
      }),
    );
    const read = queryClient.refetchQueries({ queryKey: ['projects', 'detail', gardenId, 'areas'] });
    await waitFor(() => expect(started).toBe(true));

    return async () => {
      deliver();
      await act(async () => {
        await read;
        // The cache tells the page in a later task; without this wait a wrong list would not show yet
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    };
  }

  it('does not bring the templates back after one was applied', async () => {
    const fake = areasServer();
    const { queryClient } = renderAreas(fake);
    const apply = await screen.findByRole('button', { name: 'Apply Only Implementation' });
    const deliver = await startLateRead(fake, queryClient);

    await userEvent.click(apply);
    expect(await rowNames()).toEqual(['Implementation', 'Others']);
    await deliver();

    expect(await rowNames()).toEqual(['Implementation', 'Others']);
  });

  it('does not take away an added area', async () => {
    const fake = areasServer([area('Analysis', 100)]);
    const { queryClient } = await renderRows(fake);
    await userEvent.click(screen.getByRole('button', { name: 'Add area' }));
    await userEvent.type(field('Name', 'new area'), 'QA');
    const deliver = await startLateRead(fake, queryClient);

    await userEvent.click(screen.getByRole('button', { name: 'Save new area' }));
    await screen.findByText('Area saved');
    await deliver();

    expect(await rowNames()).toEqual(['Analysis', 'QA']);
  });

  it('does not put back the values from before a save', async () => {
    const fake = areasServer([area('Analysis', 100)]);
    const { queryClient } = await renderRows(fake);
    await userEvent.clear(share('Analysis'));
    await userEvent.type(share('Analysis'), '40');
    const deliver = await startLateRead(fake, queryClient);

    await userEvent.click(screen.getByRole('button', { name: 'Save Analysis' }));
    await screen.findByText('Area saved');
    await deliver();

    expect(share('Analysis')).toHaveValue('40');
    expect(shareTotal()).toHaveTextContent('Shares total 40 %, 60 % missing');
  });

  it('does not bring back a deleted area', async () => {
    const fake = areasServer([area('Analysis', 50), area('Design', 50)]);
    const { queryClient } = await renderRows(fake);
    const deliver = await startLateRead(fake, queryClient);

    await userEvent.click(screen.getByRole('button', { name: 'Delete Design' }));
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete area' }));
    await waitFor(async () => expect(await rowNames()).toEqual(['Analysis']));
    await deliver();

    expect(await rowNames()).toEqual(['Analysis']);
  });

  it('does not put back the order when it starts while the move is stored', async () => {
    const fake = areasServer([area('Analysis', 50), area('Design', 50)]);
    const { queryClient } = await renderRows(fake);
    const release = holdAnswers('put', '*/api/projects/:id/areas/:areaId/position');
    await drop(fake, 'Analysis', 1);
    await waitFor(() => expect(sortable.root?.disabled).toBe(true));
    const deliver = await startLateRead(fake, queryClient);

    release();
    await waitFor(() => expect(sortable.root?.disabled).toBe(false));
    await deliver();

    expect(await rowNames()).toEqual(['Design', 'Analysis']);
  });
});
