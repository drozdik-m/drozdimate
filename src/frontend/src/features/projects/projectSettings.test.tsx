import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { routeTree } from '@/app/router/routes';
import type { components } from '@/lib/api/schema';
import { currentUser, defaultEstimationModel, defaultWarrantyModel, noDocuments, problem, projectList, server } from '@/test/msw';
import { goToSection, goToSettingsPage } from '@/test/projectMenu';
import { renderWithRouter } from '@/test/renderWithRouter';
import { variant, variantsServer } from '@/test/variantsServer';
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

type PageName = 'General' | 'Estimation' | 'Risks' | 'Warranty';
const addressOf = (page: PageName) => `${settingsPath}/${page.toLowerCase()}`;
const pageHeading = (name: string) => screen.findByRole('heading', { level: 2, name });

/** Opens a page of Settings by its address */
async function openPage(page: PageName, { hash = '', items }: { hash?: string; items?: readonly WorkItem[] } = {}) {
  const fake = settingsServer(items);
  server.use(currentUser(), projectList(), ...fake.handlers);
  const rendered = renderWithRouter(routeTree, { initialPath: addressOf(page) + hash });
  await pageHeading(page);
  /** Moves on to another address, as a link does */
  const goTo = (path: string) => act(() => rendered.router.history.push(path));
  return { ...rendered, fake, goTo };
}

const calculation = () => screen.getByRole('button', { name: 'How it is calculated' });

describe('Feature 014: the pages of Settings', () => {
  // What tells the content of a page
  const content = {
    General: () => screen.queryByRole('textbox', { name: /Project name/ }),
    Estimation: () => screen.queryByRole('textbox', { name: 'Correlation between items' }),
    Risks: () => screen.queryByRole('heading', { level: 3, name: 'The matrix' }),
    Warranty: () => screen.queryByRole('textbox', { name: 'Warranty (%)' }),
  };
  const pages = Object.keys(content) as PageName[];

  it.each(pages)('%s holds its own content and nothing of the others', async (page) => {
    await openPage(page);

    expect(pages.filter((name) => content[name]() !== null)).toEqual([page]);
    expect(screen.queryAllByRole('button', { name: 'Delete project' })).toHaveLength(page === 'General' ? 1 : 0);
    expect(document.body).toHaveFocus();
  });

  it('asks before another page opens, and "Stay" keeps the change', async () => {
    const { router } = await openPage('Warranty');
    const field = screen.getByRole('textbox', { name: 'Warranty (%)' });
    await userEvent.clear(field);
    await userEvent.type(field, '30');
    await goToSettingsPage('Estimation');

    expect(await screen.findAllByRole('alertdialog', { name: 'Leave without saving?' })).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Stay' }));
    expect(router.state.location.pathname).toBe(addressOf('Warranty'));
    expect(field).toHaveValue('30');

    await goToSettingsPage('Estimation');
    await userEvent.click(await screen.findByRole('button', { name: 'Leave without saving' }));
    expect(await pageHeading('Estimation')).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('has no conflict when one page is saved after another', async () => {
    const { fake } = await openPage('General');
    await userEvent.type(screen.getByRole('textbox', { name: /Project name/ }), ' 2');
    await userEvent.click(screen.getByRole('button', { name: 'Save name' }));
    await screen.findByText('Name saved');

    await goToSettingsPage('Estimation');
    await pageHeading('Estimation');
    const correlation = screen.getByRole('textbox', { name: 'Correlation between items' });
    await userEvent.clear(correlation);
    await userEvent.type(correlation, '0.5');
    await userEvent.click(screen.getByRole('button', { name: 'Save estimation settings' }));
    await screen.findByText('Estimation settings saved');

    await goToSettingsPage('Warranty');
    await pageHeading('Warranty');
    const warranty = screen.getByRole('textbox', { name: 'Warranty (%)' });
    await userEvent.clear(warranty);
    await userEvent.type(warranty, '30');
    await userEvent.click(screen.getByRole('button', { name: 'Save warranty' }));
    await screen.findByText('Warranty saved');

    expect(fake.state.project).toMatchObject({ name: 'Shop 2', estimation: { correlation: 0.5 }, warranty: 30 });
  });
});

describe('Feature 014: the overview', () => {
  async function openOverview(hash = '') {
    server.use(currentUser(), projectList(), ...settingsServer().handlers);
    const rendered = renderWithRouter(routeTree, { initialPath: settingsPath + hash });
    await pageHeading('Settings');
    return rendered;
  }

  it('shows a card for each page and none of their content', async () => {
    await openOverview();

    const cards = within(screen.getByRole('list', { name: 'Settings pages' }));
    expect(cards.getAllByRole('link').map((link) => link.textContent)).toEqual(['General', 'Estimation', 'Risks', 'Warranty']);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(document.body).toHaveFocus();
  });

  it('opens a page from its card, with the focus on its heading', async () => {
    const { router } = await openOverview();
    await userEvent.click(within(screen.getByRole('list', { name: 'Settings pages' })).getByRole('link', { name: 'Risks' }));

    await waitFor(async () => expect(await pageHeading('Risks')).toHaveFocus());
    expect(router.state.location.pathname).toBe(addressOf('Risks'));
  });

  it.each(['#estimation', '#risks', '#calculation'])('opens for the earlier address with %s', async (hash) => {
    await openOverview(hash);

    expect(screen.getByRole('list', { name: 'Settings pages' })).toBeInTheDocument();
    expect(document.body).toHaveFocus();
  });

  it('is asked about too before a change is lost', async () => {
    const { router } = await openPage('General');
    await userEvent.type(screen.getByRole('textbox', { name: /Project name/ }), ' 2');
    await goToSection('Settings');

    await userEvent.click(await screen.findByRole('button', { name: 'Leave without saving' }));
    expect(await pageHeading('Settings')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(settingsPath);
  });
});

describe('User Story 4: the places that notes link to', () => {
  it('introduces the estimation settings, with the calculation closed', async () => {
    await openPage('Estimation');

    expect(screen.getByText(/These numbers control how wide the ranges are/)).toBeInTheDocument();
    expect(calculation()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('link', { name: /Steve McConnell/ })).toHaveAttribute('target', '_blank');
  });

  it('opens and focuses the calculation for its link', async () => {
    await openPage('Estimation', { hash: '#calculation' });

    await waitFor(() => expect(calculation()).toHaveFocus());
    expect(calculation()).toHaveAttribute('aria-expanded', 'true');
  });

  it('ignores any other hash', async () => {
    await openPage('Estimation', { hash: '#other' });

    expect(document.body).toHaveFocus();
    expect(calculation()).toHaveAttribute('aria-expanded', 'false');
  });

  it('explains risks with the numbers of this project', async () => {
    await openPage('Risks');

    const part = screen.getByRole('region', { name: 'Risks' });
    expect((await within(part).findAllByText('about 100 MH')).length).toBeGreaterThan(0);
    expect(within(part).getByRole('link', { name: 'Risks' })).toHaveAttribute('href', `/projects/${project.id}/risks`);
    // For reading only: nothing to pick
    expect(within(part).queryAllByRole('button', { name: /: (Low|Medium|High)$/ })).toEqual([]);
  });

  it('says that the numbers beside the matrix are of all work, in a project with a variant', async () => {
    const note = 'The hours are those of all work.';
    await openPage('Risks');
    expect(screen.queryByText(note)).not.toBeInTheDocument();
    cleanup();

    const fake = settingsServer();
    server.use(currentUser(), projectList(), ...fake.handlers, ...variantsServer([], undefined, [variant('Basic user')]).handlers);
    renderWithRouter(routeTree, { initialPath: addressOf('Risks') });
    expect(await screen.findByText(note)).toBeInTheDocument();
  });

  it('explains risks also when the work items cannot be loaded', async () => {
    const fake = settingsServer();
    server.use(currentUser(), projectList(), ...fake.handlers);
    server.use(http.get('*/api/projects/:id/work-items', () => problem(500)));
    renderWithRouter(routeTree, { initialPath: addressOf('Risks') });
    const part = await screen.findByRole('region', { name: 'Risks' });
    expect(within(part).getAllByText('High').length).toBeGreaterThan(0);
    expect(within(part).queryByText(/^about/)).not.toBeInTheDocument();
  });
});

describe('User Story 5: tuning the calculation', () => {
  const correlation = () => screen.getByRole('textbox', { name: 'Correlation between items' });
  const divisor = () => screen.getByRole('textbox', { name: 'Spread divisor' });
  const save = () => screen.getByRole('button', { name: 'Save estimation settings' });

  async function retype(field: HTMLElement, text: string) {
    await userEvent.clear(field);
    if (text !== '') {
      await userEvent.type(field, text);
    }
  }

  it('shows the defaults of a new project', async () => {
    await openPage('Estimation');

    expect(correlation()).toHaveValue('0.2');
    expect(divisor()).toHaveValue('6');
    expect(screen.getByRole('radio', { name: /^80\s%$/ })).toBeChecked();
    expect(save()).toHaveAttribute('aria-disabled', 'true');
  });

  it('stores numbers typed with a comma or a point, and confirms with a message', async () => {
    const { fake } = await openPage('Estimation');
    await retype(correlation(), '0,4');
    await retype(divisor(), '2.6');
    await userEvent.click(screen.getByRole('radio', { name: /^95\s%$/ }));
    await userEvent.click(save());

    expect(await screen.findByText('Estimation settings saved')).toBeInTheDocument();
    expect(fake.state.saves).toEqual([{ correlation: 0.4, spreadDivisor: 2.6, rangeConfidence: 95, version: defaultEstimationModel.version }]);
    expect(correlation()).toHaveValue('0.4');
  });

  it.each(['', '1.01', '0.255', 'some'])('stores nothing for the correlation "%s" and says what is allowed', async (text) => {
    const { fake } = await openPage('Estimation');
    await retype(correlation(), text);
    await userEvent.click(save());

    expect(await screen.findByText('The correlation must be from 0 to 1, with at most 2 decimal places.')).toBeInTheDocument();
    expect(correlation()).toHaveValue(text);
    expect(fake.state.saves).toEqual([]);
  });

  it('fills in the defaults, which are stored only with "Save"', async () => {
    const { fake } = await openPage('Estimation');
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
    const { fake } = await openPage('Estimation');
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

  it('opens sources in a new tab and the calculation in place, with typed values kept', async () => {
    await openPage('Estimation');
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
    const { goTo } = await openPage('Estimation', { items });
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
    await goToSection('Work items');
    expect(await screen.findByText('19 to 31 MH at 80 %')).toBeInTheDocument();
    expect(screen.getAllByText(/^25\.0 MH/)).toHaveLength(2);

    goTo(addressOf('Estimation'));
    await userEvent.click(await screen.findByRole('radio', { name: /^95\s%$/ }));
    await userEvent.click(save());
    await screen.findByText('Estimation settings saved');
    await goToSection('Work items');

    expect(await screen.findByText('16 to 34 MH at 95 %')).toBeInTheDocument();
    expect(screen.getAllByText(/^25\.0 MH/)).toHaveLength(2);
  });
});

describe('Feature 013: the warranty', () => {
  const warranty = () => screen.getByRole('textbox', { name: 'Warranty (%)' });
  const save = () => screen.getByRole('button', { name: 'Save warranty' });

  async function retype(field: HTMLElement, text: string) {
    await userEvent.clear(field);
    await userEvent.type(field, text);
  }

  it('shows the 20 % of a new project, and stores another number with its version', async () => {
    const { fake, goTo } = await openPage('Warranty');
    expect(warranty()).toHaveValue('20');
    expect(save()).toHaveAttribute('aria-disabled', 'true');

    await retype(warranty(), '30');
    await userEvent.click(save());

    expect(await screen.findByText('Warranty saved')).toBeInTheDocument();
    expect(fake.state.warranties).toEqual([{ warranty: 30, version: defaultWarrantyModel.warrantyVersion }]);
    expect(warranty()).toHaveValue('30');

    // Shown again from what the server answered
    await goToSection('Documents');
    await pageHeading('Documents');
    goTo(addressOf('Warranty'));
    await pageHeading('Warranty');
    expect(warranty()).toHaveValue('30');
  });

  it.each(['2,5', '1,000', '20.0'])('does not store "%s", and says what is allowed', async (text) => {
    const { fake } = await openPage('Warranty');
    await retype(warranty(), text);
    await userEvent.click(save());

    expect(await screen.findByText('The warranty must be a whole number from 0 to 100.')).toBeInTheDocument();
    expect(warranty()).toHaveValue(text);
    expect(fake.state.warranties).toEqual([]);
  });

  it('asks before leaving when only the warranty is changed', async () => {
    const { router } = await openPage('Warranty');
    await retype(warranty(), '30');
    await goToSection('Documents');

    await userEvent.click(await screen.findByRole('button', { name: 'Leave without saving' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${project.id}/documents`));
  });

  it('returns to the default with "Use default" and "Save", and asks before the first alone is lost', async () => {
    const { router, fake } = await openPage('Warranty');
    await retype(warranty(), '30');
    await userEvent.click(save());
    await screen.findByText('Warranty saved');
    const { warrantyVersion } = fake.state.project;

    await userEvent.click(screen.getByRole('button', { name: 'Use default' }));
    expect(warranty()).toHaveValue('20');
    await goToSection('Documents');
    await userEvent.click(await screen.findByRole('button', { name: 'Stay' }));
    expect(router.state.location.pathname).toBe(addressOf('Warranty'));
    expect(fake.state.warranties).toHaveLength(1);

    await userEvent.click(save());
    await waitFor(() => expect(fake.state.warranties[1]).toEqual({ warranty: 20, version: warrantyVersion }));
  });

  it('keeps the typed value when someone else changed the warranty, and loads theirs on request', async () => {
    const { fake } = await openPage('Warranty');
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

  it('changes no number in Work items', async () => {
    const { goTo } = await openPage('Warranty', { items: [{ ...workItem('Gateway', analysis), estimate: { optimistic: 1, mostLikely: 2, pessimistic: 6 } }] });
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
      await goToSection('Work items');
      await screen.findAllByText(/ MH at 80 %$/);
      return screen.getAllByText(/ MH/).map((element) => element.textContent);
    };
    const before = await efforts();

    goTo(addressOf('Warranty'));
    await pageHeading('Warranty');
    await retype(warranty(), '100');
    await userEvent.click(save());
    await screen.findByText('Warranty saved');

    expect(await efforts()).toEqual(before);
  });
});
