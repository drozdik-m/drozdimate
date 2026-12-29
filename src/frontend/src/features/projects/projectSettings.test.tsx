import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { routeTree } from '@/app/router/routes';
import type { components } from '@/lib/api/schema';
import { currentUser, defaultEstimationModel, defaultWarrantyModel, noDocuments, problem, projectList, server } from '@/test/msw';
import { renderWithRouter } from '@/test/renderWithRouter';
import { workItem, workItemsServer } from '@/test/workItemsServer';
import type { WorkItem } from './api';

const project: components['schemas']['ProjectModel'] = {
  id: '0193f0b6-0000-7000-8000-000000000001',
  name: 'Shop',
  version: 'v1',
  estimation: defaultEstimationModel,
  ...defaultWarrantyModel,
};
const settingsPath = `/projects/${project.id}/settings`;

const analysis = '0193f0d0-0000-7000-8000-0000000000a1';

/** Answers for one project whose name and settings can be saved */
function settingsServer(items: readonly WorkItem[] = [{ ...workItem('Gateway', analysis), estimate: { optimistic: 1000, mostLikely: 1000, pessimistic: 1000 } }]) {
  const state = {
    project,
    renames: [] as { name: string; version: string }[],
    saves: [] as (typeof defaultEstimationModel)[],
    warranties: [] as { warranty: number; version: string }[],
  };
  let versions = 1;
  const nextVersion = () => `0193f0d0-0000-7000-8000-9${String(++versions).padStart(11, '0')}`;
  /** Someone else changes the settings */
  const change = (settings: Partial<typeof defaultEstimationModel>) => {
    state.project = { ...state.project, estimation: { ...state.project.estimation, ...settings, version: nextVersion() } };
  };
  /** Someone else changes the warranty */
  const changeWarranty = (warranty: number) => {
    state.project = { ...state.project, warranty, warrantyVersion: nextVersion() };
  };
  const handlers = [
    noDocuments(),
    ...workItemsServer(items).handlers,
    http.get('*/api/projects/:id', () => HttpResponse.json(state.project)),
    http.put('*/api/projects/:id/name', async ({ request }) => {
      const body = (await request.json()) as { name: string; version: string };
      state.renames.push(body);
      state.project = { ...state.project, name: body.name, version: nextVersion() };
      return HttpResponse.json(state.project);
    }),
    http.put('*/api/projects/:id/estimation-settings', async ({ request }) => {
      const body = (await request.json()) as typeof defaultEstimationModel;
      state.saves.push(body);
      if (body.version !== state.project.estimation.version) {
        return problem(409, { code: 'EstimationSettingsChanged' });
      }
      change(body);
      return HttpResponse.json(state.project);
    }),
    http.put('*/api/projects/:id/warranty', async ({ request }) => {
      const body = (await request.json()) as { warranty: number; version: string };
      state.warranties.push(body);
      if (body.version !== state.project.warrantyVersion) {
        return problem(409, { code: 'ProjectWarrantyChanged' });
      }
      changeWarranty(body.warranty);
      return HttpResponse.json(state.project);
    }),
  ];
  return { state, change, changeWarranty, handlers };
}

async function openSettings(hash = '', items?: readonly WorkItem[]) {
  const fake = settingsServer(items);
  server.use(currentUser(), projectList(), ...fake.handlers);
  const rendered = renderWithRouter(routeTree, { initialPath: settingsPath + hash });
  await screen.findByRole('heading', { level: 2, name: 'Estimation' });
  return { ...rendered, fake };
}

const heading = () => screen.getByRole('heading', { level: 2, name: 'Estimation' });
const calculation = () => screen.getByRole('button', { name: 'How it is calculated' });

describe('User Story 4: the places that notes link to', () => {
  it('shows the estimation part between the name and "Delete project", with the calculation closed', async () => {
    await openSettings();

    expect(screen.getAllByRole('heading', { level: 2 }).map((element) => element.textContent)).toEqual([
      'Name',
      'Estimation',
      'Risks',
      'Warranty',
      'Delete project',
    ]);
    expect(screen.getByText(/These numbers control how wide the ranges are/)).toBeInTheDocument();
    expect(calculation()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('link', { name: /Steve McConnell/ })).toHaveAttribute('target', '_blank');
    expect(document.body).toHaveFocus();
  });

  it('focuses the estimation part for its link and leaves the calculation closed', async () => {
    await openSettings('#estimation');

    await waitFor(() => expect(heading()).toHaveFocus());
    expect(calculation()).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens and focuses the calculation for its link', async () => {
    await openSettings('#calculation');

    await waitFor(() => expect(calculation()).toHaveFocus());
    expect(calculation()).toHaveAttribute('aria-expanded', 'true');
  });

  it('focuses the risks for their link, and explains them with the numbers of this project', async () => {
    await openSettings('#risks');

    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'Risks' })).toHaveFocus());
    const part = screen.getByRole('region', { name: 'Risks' });
    expect((await within(part).findAllByText('about 100 MH')).length).toBeGreaterThan(0);
    expect(within(part).getByRole('link', { name: 'Risks' })).toHaveAttribute('href', `/projects/${project.id}/risks`);
    // For reading only: nothing to pick
    expect(within(part).queryAllByRole('button', { name: /: (Low|Medium|High)$/ })).toEqual([]);
  });

  it('explains risks also when the work items cannot be loaded', async () => {
    const fake = settingsServer();
    server.use(currentUser(), projectList(), ...fake.handlers);
    server.use(http.get('*/api/projects/:id/work-items', () => problem(500)));
    renderWithRouter(routeTree, { initialPath: settingsPath });
    const part = await screen.findByRole('region', { name: 'Risks' });
    expect(within(part).getAllByText('High').length).toBeGreaterThan(0);
    expect(within(part).queryByText(/^about/)).not.toBeInTheDocument();
  });

  it('ignores any other hash', async () => {
    await openSettings('#other');

    expect(document.body).toHaveFocus();
    expect(calculation()).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('User Story 5: tuning the calculation', () => {
  const correlation = () => screen.getByRole('textbox', { name: 'Correlation between items' });
  const divisor = () => screen.getByRole('textbox', { name: 'Spread divisor' });
  const nameField = () => screen.getByRole('textbox', { name: /Project name/ });
  const save = () => screen.getByRole('button', { name: 'Save estimation settings' });
  const go = (name: string) =>
    userEvent.click(within(screen.getByRole('navigation', { name: 'Project sections' })).getByRole('link', { name }));

  async function retype(field: HTMLElement, text: string) {
    await userEvent.clear(field);
    if (text !== '') {
      await userEvent.type(field, text);
    }
  }

  it('shows the defaults of a new project', async () => {
    await openSettings();

    expect(correlation()).toHaveValue('0.2');
    expect(divisor()).toHaveValue('6');
    expect(screen.getByRole('radio', { name: '80 %' })).toBeChecked();
    expect(save()).toHaveAttribute('aria-disabled', 'true');
  });

  it('stores numbers typed with a comma or a point, and confirms with a message', async () => {
    const { fake } = await openSettings();
    await retype(correlation(), '0,4');
    await retype(divisor(), '2.6');
    await userEvent.click(screen.getByRole('radio', { name: '95 %' }));
    await userEvent.click(save());

    expect(await screen.findByText('Estimation settings saved')).toBeInTheDocument();
    expect(fake.state.saves).toEqual([{ correlation: 0.4, spreadDivisor: 2.6, rangeConfidence: 95, version: defaultEstimationModel.version }]);
    expect(correlation()).toHaveValue('0.4');
  });

  it.each(['', '1.01', '0.255', 'some'])('stores nothing for the correlation "%s" and says what is allowed', async (text) => {
    const { fake } = await openSettings();
    await retype(correlation(), text);
    await userEvent.click(save());

    expect(await screen.findByText('The correlation must be from 0 to 1, with at most 2 decimal places.')).toBeInTheDocument();
    expect(correlation()).toHaveValue(text);
    expect(fake.state.saves).toEqual([]);
  });

  it('fills in the defaults, which are stored only with "Save"', async () => {
    const { fake } = await openSettings();
    await retype(divisor(), '2');
    await userEvent.click(save());
    await screen.findByText('Estimation settings saved');

    await userEvent.click(screen.getByRole('button', { name: 'Use defaults' }));
    expect(divisor()).toHaveValue('6');
    expect(fake.state.saves).toHaveLength(1);

    await userEvent.click(save());
    await waitFor(() => expect(fake.state.saves[1]).toMatchObject({ correlation: 0.2, spreadDivisor: 6, rangeConfidence: 80 }));
  });

  it('keeps typed values when someone else changed the settings, and loads theirs on request', async () => {
    const { fake } = await openSettings();
    fake.change({ correlation: 0.3 });
    await retype(correlation(), '0.5');
    await userEvent.click(save());

    expect(await screen.findByText(/Someone changed these settings after you opened them/)).toBeInTheDocument();
    expect(correlation()).toHaveValue('0.5');
    expect(fake.state.project.estimation.correlation).toBe(0.3);

    await userEvent.click(screen.getByRole('button', { name: 'Load latest version' }));
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Load latest version' }));
    await waitFor(() => expect(correlation()).toHaveValue('0.3'));
  });

  it('asks once before leaving two changed forms, and staying keeps both', async () => {
    const { router } = await openSettings();
    await userEvent.type(nameField(), ' 2');
    await retype(correlation(), '0.5');
    await go('Documents');

    expect(await screen.findAllByRole('alertdialog', { name: 'Leave without saving?' })).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Stay' }));
    expect(router.state.location.pathname).toBe(settingsPath);
    expect(nameField()).toHaveValue('Shop 2');
    expect(correlation()).toHaveValue('0.5');

    await go('Documents');
    await userEvent.click(await screen.findByRole('button', { name: 'Leave without saving' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${project.id}/documents`));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('keeps the other form while one is saved, and still asks for it', async () => {
    const { fake } = await openSettings();
    await userEvent.type(nameField(), ' 2');
    await retype(correlation(), '0.5');
    await userEvent.click(screen.getByRole('button', { name: 'Save name' }));
    await screen.findByText('Name saved');
    expect(correlation()).toHaveValue('0.5');
    await go('Documents');
    await userEvent.click(await screen.findByRole('button', { name: 'Stay' }));

    await userEvent.type(nameField(), '3');
    await userEvent.click(save());
    await screen.findByText('Estimation settings saved');
    expect(nameField()).toHaveValue('Shop 23');
    expect(fake.state.project).toMatchObject({ name: 'Shop 2', estimation: { correlation: 0.5 } });
  });

  it('opens sources in a new tab and the calculation in place, with typed values kept', async () => {
    await openSettings();
    await retype(correlation(), '0.5');

    const links = screen.getAllByRole('link');
    const originals = links.filter((link) => link.getAttribute('href')?.startsWith('https://'));
    const copies = links.filter((link) => /\.pdf(#page=\d+)?$/.test(link.getAttribute('href') ?? '') && !originals.includes(link));
    expect(originals).toHaveLength(6);
    expect(copies).toHaveLength(4);
    for (const source of [...originals, ...copies]) {
      expect(source).toHaveAttribute('target', '_blank');
    }
    await userEvent.click(calculation());
    expect(calculation()).toHaveAttribute('aria-expanded', 'true');
    expect(correlation()).toHaveValue('0.5');
  });

  it('changes the ranges in Work items without a reload, and no expected effort', async () => {
    const items = Array.from({ length: 10 }, (_, index) => ({
      ...workItem(`Item ${index + 1}`, analysis),
      estimate: { optimistic: 1, mostLikely: 2, pessimistic: 6 },
    }));
    await openSettings('', items);
    server.use(
      http.get('*/api/projects/:id/areas', () =>
        HttpResponse.json({
          version: 'list-v1',
          shareTotal: 100,
          sharesComplete: true,
          items: [{ id: analysis, name: 'Analysis', description: '', targetWorkloadShare: 100, position: 1, version: 'a1' }],
        }),
      ),
    );
    await go('Work items');
    expect(await screen.findByText('19 to 31 MH at 80 %')).toBeInTheDocument();
    expect(screen.getAllByText(/^25\.0 MH/)).toHaveLength(2);

    await go('Settings');
    await userEvent.click(await screen.findByRole('radio', { name: '95 %' }));
    await userEvent.click(save());
    await screen.findByText('Estimation settings saved');
    await go('Work items');

    expect(await screen.findByText('16 to 34 MH at 95 %')).toBeInTheDocument();
    expect(screen.getAllByText(/^25\.0 MH/)).toHaveLength(2);
  });
});

describe('Feature 013: the warranty', () => {
  const warranty = () => screen.getByRole('textbox', { name: 'Warranty (%)' });
  const correlation = () => screen.getByRole('textbox', { name: 'Correlation between items' });
  const nameField = () => screen.getByRole('textbox', { name: /Project name/ });
  const save = () => screen.getByRole('button', { name: 'Save warranty' });
  const go = (name: string) =>
    userEvent.click(within(screen.getByRole('navigation', { name: 'Project sections' })).getByRole('link', { name }));

  async function retype(field: HTMLElement, text: string) {
    await userEvent.clear(field);
    await userEvent.type(field, text);
  }

  it('shows the 20 % of a new project, and stores another number with its version', async () => {
    const { fake } = await openSettings();
    expect(warranty()).toHaveValue('20');
    expect(save()).toHaveAttribute('aria-disabled', 'true');

    await retype(warranty(), '30');
    await userEvent.click(save());

    expect(await screen.findByText('Warranty saved')).toBeInTheDocument();
    expect(fake.state.warranties).toEqual([{ warranty: 30, version: defaultWarrantyModel.warrantyVersion }]);
    expect(warranty()).toHaveValue('30');

    // Shown again from what the server answered
    await go('Documents');
    await go('Settings');
    await screen.findByRole('heading', { level: 2, name: 'Warranty' });
    expect(warranty()).toHaveValue('30');
  });

  it('keeps what is typed in the other forms, and asks once before leaving them', async () => {
    const { router, fake } = await openSettings();
    await userEvent.type(nameField(), ' 2');
    await retype(correlation(), '0.5');
    await retype(warranty(), '30');
    await go('Documents');

    expect(await screen.findAllByRole('alertdialog', { name: 'Leave without saving?' })).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Stay' }));
    expect(router.state.location.pathname).toBe(settingsPath);

    await userEvent.click(save());
    await screen.findByText('Warranty saved');
    expect(nameField()).toHaveValue('Shop 2');
    expect(correlation()).toHaveValue('0.5');
    expect(fake.state).toMatchObject({ renames: [], saves: [], project: { name: 'Shop', warranty: 30 } });
  });

  it('asks before leaving when only the warranty is changed', async () => {
    const { router } = await openSettings();
    await retype(warranty(), '30');
    await go('Documents');

    await userEvent.click(await screen.findByRole('button', { name: 'Leave without saving' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${project.id}/documents`));
  });

  it('keeps the typed value when someone else changed the warranty, and loads theirs on request', async () => {
    const { fake } = await openSettings();
    fake.changeWarranty(45);
    await retype(warranty(), '30');
    await userEvent.click(save());

    expect(await screen.findByText(/Someone changed the warranty after you opened it/)).toBeInTheDocument();
    expect(warranty()).toHaveValue('30');
    expect(fake.state.project.warranty).toBe(45);

    await userEvent.click(screen.getByRole('button', { name: 'Load latest version' }));
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Load latest version' }));
    await waitFor(() => expect(warranty()).toHaveValue('45'));
  });

  it('is no conflict after the name and the estimation settings were saved', async () => {
    const { fake } = await openSettings();
    await userEvent.type(nameField(), ' 2');
    await userEvent.click(screen.getByRole('button', { name: 'Save name' }));
    await screen.findByText('Name saved');
    await retype(correlation(), '0.5');
    await userEvent.click(screen.getByRole('button', { name: 'Save estimation settings' }));
    await screen.findByText('Estimation settings saved');

    await retype(warranty(), '30');
    await userEvent.click(save());

    await screen.findByText('Warranty saved');
    expect(fake.state.project).toMatchObject({ name: 'Shop 2', estimation: { correlation: 0.5 }, warranty: 30 });
  });

  it('changes no number in Work items', async () => {
    await openSettings('', [{ ...workItem('Gateway', analysis), estimate: { optimistic: 1, mostLikely: 2, pessimistic: 6 } }]);
    server.use(
      http.get('*/api/projects/:id/areas', () =>
        HttpResponse.json({
          version: 'list-v1',
          shareTotal: 100,
          sharesComplete: true,
          items: [{ id: analysis, name: 'Analysis', description: '', targetWorkloadShare: 100, position: 1, version: 'a1' }],
        }),
      ),
    );
    const efforts = async () => {
      await go('Work items');
      await screen.findAllByText(/ MH at 80 %$/);
      return screen.getAllByText(/ MH/).map((element) => element.textContent);
    };
    const before = await efforts();

    await go('Settings');
    await screen.findByRole('heading', { level: 2, name: 'Warranty' });
    await retype(warranty(), '100');
    await userEvent.click(save());
    await screen.findByText('Warranty saved');

    expect(await efforts()).toEqual(before);
  });
});
