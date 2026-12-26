import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { routeTree } from '@/app/router/routes';
import type { components } from '@/lib/api/schema';
import { currentUser, defaultEstimationModel, problem, projectList, server } from '@/test/msw';
import { renderWithRouter } from '@/test/renderWithRouter';

type Project = components['schemas']['ProjectModel'];

const gardenId = '0193f0b6-0000-7000-8000-000000000001';

const garden: Project = {
  id: gardenId,
  name: 'Garden',
  description: '# Plan\n\n- beds',
  version: '0193f0c2-0000-7000-8000-000000000001',
  estimation: defaultEstimationModel,
};

/** Answers `GET /api/projects/{id}` with `project`, and 404 for any other id */
function projectDetail(project: Project) {
  return http.get('*/api/projects/:id', ({ params }) => (params.id === project.id ? HttpResponse.json(project) : problem(404)));
}

describe('project list', () => {
  it('lists the projects in the order the server sends, each linking to its project', async () => {
    server.use(
      currentUser(),
      projectList([
        { id: '0193f0b6-0000-7000-8000-00000000000a', name: 'alpha' },
        { id: '0193f0b6-0000-7000-8000-00000000000b', name: 'Beta' },
        { id: gardenId, name: 'gamma' },
      ]),
    );

    renderWithRouter(routeTree);

    const list = await screen.findByRole('list', { name: 'Projects' });
    const links = within(list).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(['alpha', 'Beta', 'gamma']);
    expect(links[2]).toHaveAttribute('href', `/projects/${gardenId}`);
  });

  it('shows an empty state with a way to create the first project', async () => {
    server.use(currentUser(), projectList());

    renderWithRouter(routeTree);

    expect(await screen.findByRole('heading', { name: 'No projects yet' })).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole('region', { name: 'No projects yet' })).getByRole('button', { name: 'New project' }));
    expect(await screen.findByRole('alertdialog', { name: 'New project' })).toBeInTheDocument();
  });

  it('offers a retry when the list fails to load', async () => {
    let calls = 0;
    server.use(
      currentUser(),
      http.get('*/api/projects', () => (++calls === 1 ? problem(500) : HttpResponse.json([{ id: gardenId, name: 'Garden' }]))),
    );
    renderWithRouter(routeTree);

    expect(await screen.findByText('Your projects could not be loaded.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('link', { name: 'Garden' })).toBeInTheDocument();
  });
});

describe('creating a project', () => {
  // The header button; the empty state has its own
  async function openDialog() {
    await userEvent.click((await screen.findAllByRole('button', { name: 'New project' }))[0]);
    return screen.findByRole('alertdialog', { name: 'New project' });
  }

  it('creates the project with the trimmed name and opens it', async () => {
    let sent: unknown;
    let csrf: string | null = null;
    server.use(
      currentUser(),
      projectList(),
      projectDetail(garden),
      http.post('*/api/projects', async ({ request }) => {
        sent = await request.json();
        csrf = request.headers.get('X-CSRF');
        return HttpResponse.json(garden, { status: 201 });
      }),
    );
    const { router } = renderWithRouter(routeTree);
    const dialog = await openDialog();

    await userEvent.type(within(dialog).getByRole('textbox', { name: /Name/ }), '  Garden  ');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create project' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Garden' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/projects/${gardenId}/description`);
    expect(sent).toEqual({ name: 'Garden' });
    expect(csrf).toBe('1');
  });

  it.each([
    ['an empty name', '   ', 'A project name cannot be empty.'],
    ['a name that is too long', 'n'.repeat(101), 'A project name cannot be longer than 100 characters.'],
  ])('shows a field error for %s and sends nothing', async (_case, name, message) => {
    let posted = false;
    server.use(
      currentUser(),
      projectList(),
      http.post('*/api/projects', () => {
        posted = true;
        return HttpResponse.json(garden, { status: 201 });
      }),
    );
    renderWithRouter(routeTree);
    const dialog = await openDialog();

    await userEvent.type(within(dialog).getByRole('textbox', { name: /Name/ }), name);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create project' }));

    expect(await within(dialog).findByText(message)).toBeInTheDocument();
    expect(within(dialog).getByRole('textbox', { name: /Name/ })).toHaveAttribute('aria-invalid', 'true');
    expect(posted).toBe(false);
  });

  it('shows the server message on the name field', async () => {
    server.use(
      currentUser(),
      projectList(),
      http.post('*/api/projects', () =>
        problem(400, { code: 'ProjectNameTooLong', errors: { Name: ['The server finds this name too long.'] } }),
      ),
    );
    renderWithRouter(routeTree);
    const dialog = await openDialog();

    await userEvent.type(within(dialog).getByRole('textbox', { name: /Name/ }), 'Garden');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create project' }));

    expect(await within(dialog).findByText('The server finds this name too long.')).toBeInTheDocument();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('creates nothing when cancelled, and starts empty the next time', async () => {
    let posted = false;
    server.use(
      currentUser(),
      projectList(),
      http.post('*/api/projects', () => {
        posted = true;
        return HttpResponse.json(garden, { status: 201 });
      }),
    );
    renderWithRouter(routeTree);
    const dialog = await openDialog();
    await userEvent.type(within(dialog).getByRole('textbox', { name: /Name/ }), 'Garden');

    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    const again = await openDialog();

    expect(within(again).getByRole('textbox', { name: /Name/ })).toHaveValue('');
    expect(posted).toBe(false);
  });
});

describe('project page', () => {
  it('shows the project name as the heading', async () => {
    server.use(currentUser(), projectDetail(garden));

    renderWithRouter(routeTree, { initialPath: `/projects/${gardenId}` });

    expect(await screen.findByRole('heading', { level: 1, name: 'Garden' })).toBeInTheDocument();
  });

  it.each([
    ['an unknown project', '/projects/0193f0b6-0000-7000-8000-0000000000ff'],
    ['a malformed id', '/projects/not-a-guid'],
  ])('shows "page not found" for %s', async (_case, path) => {
    server.use(currentUser(), projectDetail(garden));

    renderWithRouter(routeTree, { initialPath: path });

    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
  });
});

/**
 * A small project server: `GET` and `PUT …/description` with the version check of the real one.
 * `update` changes the stored project as another member's save would.
 */
function projectServer(initial: Project) {
  let stored = { ...initial };
  let versionCounter = 0;
  const puts: { description: string; version: string }[] = [];
  const renames: { name: string; version: string }[] = [];
  const deletes: string[] = [];
  let gone = false;

  const handlers = [
    http.get('*/api/projects', () => HttpResponse.json(gone ? [] : [{ id: stored.id, name: stored.name }])),
    http.get('*/api/projects/:id', ({ params }) => (!gone && params.id === stored.id ? HttpResponse.json(stored) : problem(404))),
    http.delete('*/api/projects/:id', ({ params }) => {
      deletes.push(String(params.id));
      if (gone || params.id !== stored.id) {
        return problem(404);
      }
      gone = true;
      return new HttpResponse(null, { status: 204 });
    }),
    http.put('*/api/projects/:id/description', async ({ request }) => {
      const body = (await request.json()) as { description: string; version: string };
      puts.push(body);
      if (body.version !== stored.version) {
        return problem(409, { code: 'ProjectChanged' });
      }
      stored = { ...stored, description: body.description, version: `0193f0c2-0000-7000-8000-1${String(++versionCounter).padStart(11, '0')}` };
      return HttpResponse.json(stored);
    }),
    http.put('*/api/projects/:id/name', async ({ request }) => {
      const body = (await request.json()) as { name: string; version: string };
      renames.push(body);
      if (body.version !== stored.version) {
        return problem(409, { code: 'ProjectChanged' });
      }
      stored = { ...stored, name: body.name.trim(), version: `0193f0c2-0000-7000-8000-3${String(++versionCounter).padStart(11, '0')}` };
      return HttpResponse.json(stored);
    }),
  ];

  return {
    handlers,
    puts,
    renames,
    deletes,
    current: () => stored,
    update: (changes: Partial<Project>) => {
      stored = { ...stored, ...changes, version: `0193f0c2-0000-7000-8000-2${String(++versionCounter).padStart(11, '0')}` };
    },
  };
}

describe('project description', () => {
  const descriptionPath = `/projects/${gardenId}/description`;

  async function openDescription(project = garden) {
    const fake = projectServer(project);
    server.use(currentUser(), ...fake.handlers);
    const rendered = renderWithRouter(routeTree, { initialPath: `/projects/${project.id}` });
    const box = await screen.findByRole('textbox', { name: 'Description' });
    return { ...rendered, fake, box };
  }

  it('opens Description by default with the stored text in the Write tab', async () => {
    const { router, box } = await openDescription();

    expect(router.state.location.pathname).toBe(descriptionPath);
    expect(screen.getByRole('tab', { name: 'Write' })).toHaveAttribute('aria-selected', 'true');
    expect(box).toHaveValue('# Plan\n\n- beds');
  });

  it('saves the text exactly as typed and confirms with a toast', async () => {
    const { box, fake } = await openDescription();
    await userEvent.clear(box);
    await userEvent.type(box, '{Enter}  # Beds{Enter}{Enter}- kale  {Enter}{Enter}');

    await userEvent.click(screen.getByRole('button', { name: 'Save description' }));

    expect(await screen.findByText('Description saved')).toBeInTheDocument();
    expect(fake.puts).toEqual([{ description: '\n  # Beds\n\n- kale  \n\n', version: garden.version }]);
    expect(box).toHaveValue('\n  # Beds\n\n- kale  \n\n');
    expect(screen.getByRole('button', { name: 'Save description' })).toBeDisabled();
  });

  it('sends the new version with the next save', async () => {
    const { box, fake } = await openDescription();
    await userEvent.type(box, ' one');
    await userEvent.click(screen.getByRole('button', { name: 'Save description' }));
    await screen.findByText('Description saved');
    const versionAfterFirstSave = fake.current().version;

    await userEvent.type(box, ' two');
    await userEvent.click(screen.getByRole('button', { name: 'Save description' }));

    await waitFor(() => expect(fake.puts).toHaveLength(2));
    expect(fake.puts[1]?.version).toBe(versionAfterFirstSave);
    await waitFor(() => expect(fake.current().description).toBe('# Plan\n\n- beds one two'));
  });

  it('keeps Save disabled while nothing changed', async () => {
    const { box } = await openDescription();
    const save = screen.getByRole('button', { name: 'Save description' });
    expect(save).toBeDisabled();

    await userEvent.type(box, 'x');
    expect(save).toBeEnabled();
    await userEvent.type(box, '{Backspace}');

    expect(save).toBeDisabled();
  });

  it('counts the characters and refuses a text over the limit', async () => {
    const { box, fake } = await openDescription({ ...garden, description: '' });
    await userEvent.click(box);

    await userEvent.paste('d'.repeat(50_001));
    expect(screen.getByText(/50,001 \/ 50,000 characters/)).toHaveTextContent('(1 over the limit)');
    await userEvent.click(screen.getByRole('button', { name: 'Save description' }));

    expect(await screen.findByText('A project description cannot be longer than 50000 characters.')).toBeInTheDocument();
    expect(fake.puts).toHaveLength(0);
  });

  it('previews the formatted Markdown and keeps the unsaved text', async () => {
    const { box } = await openDescription();
    // Pasted: userEvent.type reads "[" as the start of a key name
    await userEvent.type(box, '{Enter}{Enter}');
    await userEvent.paste('**Kale** [seeds](https://example.com/seeds)');

    await userEvent.click(screen.getByRole('tab', { name: 'Preview' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Plan' })).toBeInTheDocument();
    expect(screen.getByText('Kale').tagName).toBe('STRONG');
    const link = screen.getByRole('link', { name: /seeds/ });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');

    await userEvent.click(screen.getByRole('tab', { name: 'Write' }));
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveValue('# Plan\n\n- beds\n\n**Kale** [seeds](https://example.com/seeds)');
  });

  it('never runs raw HTML from the description', async () => {
    const { container } = await openDescription({
      ...garden,
      description: 'Safe\n\n<script>window.hacked = true</script>\n\n<img src=x onerror="window.hacked = true">',
    });

    await userEvent.click(screen.getByRole('tab', { name: 'Preview' }));

    expect(await screen.findByText('Safe')).toBeInTheDocument();
    expect(container.querySelector('[role="tabpanel"] script, [role="tabpanel"] img')).toBeNull();
    expect((window as { hacked?: boolean }).hacked).toBeUndefined();
  });

  it('asks before leaving unsaved text: Stay keeps it, Leave discards it', async () => {
    const { box, router } = await openDescription();
    await userEvent.type(box, ' draft');

    await userEvent.click(screen.getByRole('link', { name: 'Projects' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Leave without saving?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Stay' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe(descriptionPath);
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveValue('# Plan\n\n- beds draft');

    await userEvent.click(screen.getByRole('link', { name: 'Projects' }));
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Leave without saving' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument();
  });

  it('keeps the text when someone else saved first, and loads the latest version on request', async () => {
    const { box, fake } = await openDescription();
    fake.update({ description: 'Their text' });
    await userEvent.type(box, ' mine');

    await userEvent.click(screen.getByRole('button', { name: 'Save description' }));

    expect(await screen.findByText(/Someone saved this project after you opened it/)).toBeInTheDocument();
    expect(box).toHaveValue('# Plan\n\n- beds mine');

    await userEvent.click(screen.getByRole('button', { name: 'Load latest version' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Load the latest version?' });
    await userEvent.click(within(confirm).getByRole('button', { name: 'Load latest version' }));

    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Description' })).toHaveValue('Their text'));
  });

  it('keeps the text when saving fails', async () => {
    const { box } = await openDescription();
    server.use(http.put('*/api/projects/:id/description', () => problem(500)));
    await userEvent.type(box, ' mine');

    await userEvent.click(screen.getByRole('button', { name: 'Save description' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not be saved|Saving failed/);
    expect(box).toHaveValue('# Plan\n\n- beds mine');
  });

  it('says the project no longer exists when saving answers 404', async () => {
    const { box } = await openDescription();
    server.use(http.put('*/api/projects/:id/description', () => problem(404)));
    await userEvent.type(box, ' mine');

    await userEvent.click(screen.getByRole('button', { name: 'Save description' }));

    expect(await screen.findByText(/This project no longer exists/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to your projects' })).toHaveAttribute('href', '/');
    expect(box).toHaveValue('# Plan\n\n- beds mine');
  });

  it('keeps unsaved text when a background refetch brings a newer project', async () => {
    const { box, fake, queryClient } = await openDescription();
    await userEvent.type(box, ' mine');
    fake.update({ description: 'Their text' });

    await queryClient.refetchQueries({ queryKey: ['projects', 'detail', gardenId] });

    await waitFor(() => expect(queryClient.getQueryData<Project>(['projects', 'detail', gardenId])?.description).toBe('Their text'));
    expect(box).toHaveValue('# Plan\n\n- beds mine');
  });
});

describe('project settings', () => {
  const settingsPath = `/projects/${gardenId}/settings`;

  async function openSettings(project = garden) {
    const fake = projectServer(project);
    server.use(currentUser(), ...fake.handlers);
    const rendered = renderWithRouter(routeTree, { initialPath: settingsPath });
    const field = await screen.findByRole('textbox', { name: /Project name/ });
    return { ...rendered, fake, field };
  }

  it('holds the current name', async () => {
    const { field } = await openSettings();

    expect(field).toHaveValue('Garden');
    expect(screen.getByRole('button', { name: 'Save name' })).toBeDisabled();
  });

  it('saves the trimmed name, and the heading and the list follow', async () => {
    const { field, fake } = await openSettings();
    await userEvent.clear(field);
    await userEvent.type(field, '  Garden 2027 ');

    await userEvent.click(screen.getByRole('button', { name: 'Save name' }));

    expect(await screen.findByText('Name saved')).toBeInTheDocument();
    expect(fake.renames).toEqual([{ name: 'Garden 2027', version: garden.version }]);
    expect(await screen.findByRole('heading', { level: 1, name: 'Garden 2027' })).toBeInTheDocument();
    expect(field).toHaveValue('Garden 2027');

    await userEvent.click(screen.getByRole('link', { name: 'Projects' }));
    expect(await screen.findByRole('link', { name: 'Garden 2027' })).toBeInTheDocument();
  });

  it.each([
    ['a whitespace-only name', '   ', 'A project name cannot be empty.'],
    ['a name that is too long', 'n'.repeat(101), 'A project name cannot be longer than 100 characters.'],
  ])('refuses %s and sends nothing', async (_case, name, message) => {
    const { field, fake } = await openSettings();
    await userEvent.clear(field);
    await userEvent.type(field, name);

    await userEvent.click(screen.getByRole('button', { name: 'Save name' }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(fake.renames).toHaveLength(0);
  });

  it('asks before leaving an edited name', async () => {
    const { field, router } = await openSettings();
    await userEvent.type(field, ' 2027');

    await userEvent.click(screen.getByRole('link', { name: 'Projects' }));
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Leave without saving?' })).getByRole('button', { name: 'Stay' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe(settingsPath);
    expect(field).toHaveValue('Garden 2027');
  });

  it('says the project no longer exists when saving answers 404', async () => {
    const { field } = await openSettings();
    server.use(http.put('*/api/projects/:id/name', () => problem(404)));
    await userEvent.type(field, ' 2027');

    await userEvent.click(screen.getByRole('button', { name: 'Save name' }));

    expect(await screen.findByText(/This project no longer exists/)).toBeInTheDocument();
    expect(field).toHaveValue('Garden 2027');
  });

  it('keeps an edited name when a background refetch brings a newer project', async () => {
    const { field, fake, queryClient } = await openSettings();
    await userEvent.type(field, ' 2027');
    fake.update({ name: 'Their name' });

    await queryClient.refetchQueries({ queryKey: ['projects', 'detail', gardenId] });

    expect(await screen.findByRole('heading', { level: 1, name: 'Their name' })).toBeInTheDocument();
    expect(field).toHaveValue('Garden 2027');
  });
});

describe('project deletion', () => {
  async function openDeleteDialog() {
    const fake = projectServer(garden);
    server.use(currentUser(), ...fake.handlers);
    const rendered = renderWithRouter(routeTree, { initialPath: `/projects/${gardenId}/settings` });
    await screen.findByRole('heading', { level: 2, name: 'Delete project' });
    await userEvent.click(screen.getByRole('button', { name: 'Delete project' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Garden?' });
    return { ...rendered, fake, dialog };
  }

  async function confirmBothSteps(dialog: HTMLElement) {
    await userEvent.click(within(dialog).getByRole('button', { name: 'Continue' }));
    await userEvent.type(await within(dialog).findByRole('textbox', { name: 'Type the project name to confirm' }), 'Garden');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete project' }));
  }

  it('sends nothing when cancelled at step 1', async () => {
    const { dialog, fake, router } = await openDeleteDialog();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(fake.deletes).toHaveLength(0);
    expect(router.state.location.pathname).toBe(`/projects/${gardenId}/settings`);
  });

  it('sends nothing when cancelled at step 2', async () => {
    const { dialog, fake } = await openDeleteDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Continue' }));
    await userEvent.type(await within(dialog).findByRole('textbox', { name: 'Type the project name to confirm' }), 'Garden');

    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(fake.deletes).toHaveLength(0);
  });

  it('deletes after both steps, goes home with a toast, and the project is gone from the list', async () => {
    const { dialog, fake, router, queryClient } = await openDeleteDialog();

    await confirmBothSteps(dialog);

    expect(await screen.findByText('Project deleted')).toBeInTheDocument();
    expect(fake.deletes).toEqual([gardenId]);
    expect(router.state.location.pathname).toBe('/');
    expect(await screen.findByRole('region', { name: 'No projects yet' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Garden' })).not.toBeInTheDocument();
    expect(queryClient.getQueryData(['projects', 'detail', gardenId])).toBeUndefined();
  });

  it('goes home after a delete even with an edited name, without asking', async () => {
    const fake = projectServer(garden);
    server.use(currentUser(), ...fake.handlers);
    const { router } = renderWithRouter(routeTree, { initialPath: `/projects/${gardenId}/settings` });
    await userEvent.type(await screen.findByRole('textbox', { name: /Project name/ }), ' 2027');
    await userEvent.click(screen.getByRole('button', { name: 'Delete project' }));

    await confirmBothSteps(await screen.findByRole('alertdialog', { name: 'Delete Garden?' }));

    expect(await screen.findByText('Project deleted')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(screen.queryByRole('alertdialog', { name: 'Leave without saving?' })).not.toBeInTheDocument();
  });

  it('keeps the dialog open with the error when deleting fails', async () => {
    const { dialog, router } = await openDeleteDialog();
    server.use(http.delete('*/api/projects/:id', () => problem(500)));

    await confirmBothSteps(dialog);

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('The project could not be deleted. Try again.');
    expect(dialog).toBeVisible();
    expect(router.state.location.pathname).toBe(`/projects/${gardenId}/settings`);
  });
});

describe('project sections', () => {
  function renderProject(path: string) {
    const fake = projectServer(garden);
    server.use(currentUser(), ...fake.handlers);
    return { ...renderWithRouter(routeTree, { initialPath: path }), fake };
  }

  async function sections() {
    const nav = await screen.findByRole('navigation', { name: 'Project sections' });
    return {
      description: within(nav).getByRole('link', { name: 'Description' }),
      settings: within(nav).getByRole('link', { name: 'Settings' }),
    };
  }

  it('marks the section in the address as current', async () => {
    renderProject(`/projects/${gardenId}/settings`);

    const { description, settings } = await sections();

    expect(settings).toHaveAttribute('aria-current', 'page');
    expect(description).not.toHaveAttribute('aria-current');
  });

  it('changes the address when a section is chosen, and back and forward restore it', async () => {
    const { router } = renderProject(`/projects/${gardenId}/description`);
    await screen.findByRole('textbox', { name: 'Description' });

    await userEvent.click((await sections()).settings);

    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${gardenId}/settings`));
    expect(await screen.findByRole('textbox', { name: /Project name/ })).toBeInTheDocument();
    expect((await sections()).settings).toHaveAttribute('aria-current', 'page');

    router.history.back();
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${gardenId}/description`));
    expect((await sections()).description).toHaveAttribute('aria-current', 'page');

    router.history.forward();
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${gardenId}/settings`));
    expect((await sections()).settings).toHaveAttribute('aria-current', 'page');
  });

  it('falls back to Description for an unknown section', async () => {
    const { router } = renderProject(`/projects/${gardenId}/members`);

    await screen.findByRole('textbox', { name: 'Description' });

    expect(router.state.location.pathname).toBe(`/projects/${gardenId}/description`);
    expect((await sections()).description).toHaveAttribute('aria-current', 'page');
  });

  it('asks before switching sections with unsaved text', async () => {
    const { router } = renderProject(`/projects/${gardenId}/description`);
    await userEvent.type(await screen.findByRole('textbox', { name: 'Description' }), ' draft');

    await userEvent.click((await sections()).settings);

    const dialog = await screen.findByRole('alertdialog', { name: 'Leave without saving?' });
    expect(router.state.location.pathname).toBe(`/projects/${gardenId}/description`);

    await userEvent.click(within(dialog).getByRole('button', { name: 'Leave without saving' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${gardenId}/settings`));
  });
});
