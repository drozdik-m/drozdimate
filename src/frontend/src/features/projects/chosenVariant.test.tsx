import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw/http';
import { beforeEach, describe, expect, it } from 'vitest';
import { routeTree } from '@/app/router/routes';
import { problem, server } from '@/test/msw';
import { plainSpaces } from '@/test/plainSpaces';
import { goToSection } from '@/test/projectMenu';
import { projectId, projectServers, type ProjectContent } from '@/test/projectServers';
import { renderWithRouter } from '@/test/renderWithRouter';
import { variantExample } from '@/test/variantExample';
import { module, variant } from '@/test/variantsServer';

const storageKey = `drozdimate.variant.${projectId}`;
type Section = 'work-items' | 'risks' | 'summary' | 'variants' | 'boundaries';
const headings: Record<Section, string> = { 'work-items': 'Work items', risks: 'Risks', summary: 'Summary', variants: 'Variants', boundaries: 'Boundaries' };

async function start(content: ProjectContent, section: Section = 'work-items', prepare?: (fake: ReturnType<typeof projectServers>) => void) {
  const fake = projectServers(content);
  prepare?.(fake);
  const app = renderWithRouter(routeTree, { initialPath: `/projects/${projectId}/${section}` });
  // The first page of this file also loads the app, which takes longer on a busy computer
  await screen.findByRole('heading', { level: 2, name: headings[section] }, { timeout: 4000 });
  return { ...app, fake };
}

const page = () => plainSpaces(document.querySelector('main')?.textContent ?? '');
const variantSwitch = () => screen.queryByRole('combobox', { name: 'Variant' });
const findSwitch = () => screen.findByRole('combobox', { name: 'Variant' });
const choose = async (name: string) => {
  await userEvent.click(await findSwitch());
  await userEvent.click(await screen.findByRole('option', { name }));
};
const expectChosen = async (name: string) => expect(await findSwitch()).toHaveTextContent(name);
const rowOf = (name: string) => {
  const row = screen.getByRole('button', { name: `Move ${name}` }).closest<HTMLElement>('[data-work-item], [data-text-row]');
  if (!row) throw new Error(`No row ${name}`);
  return row;
};
/** The entries that the page marks as outside, in their order */
const outside = () =>
  [...document.querySelectorAll<HTMLElement>('[data-part="outside"]')].map((mark) => {
    const handle = mark.closest('[data-outside]')?.querySelector('[aria-label^="Move "]');
    return `${(handle?.getAttribute('aria-label') ?? '').slice('Move '.length)}: ${mark.textContent}`;
  });
const finalNumbers = () =>
  within(screen.getByRole('heading', { level: 3, name: 'Final numbers' }).closest('section') as HTMLElement)
    .queryAllByRole('definition')
    .map((element) => plainSpaces(element.textContent));
const todos = () =>
  within(screen.getByRole('heading', { level: 3, name: 'To do before you send it' }).closest('section') as HTMLElement)
    .queryAllByRole('listitem')
    .map((entry) => plainSpaces(entry.textContent));

beforeEach(() => {
  window.localStorage.clear();
  Element.prototype.scrollIntoView = () => undefined;
});

describe('the switch', () => {
  it('is not there without a variant, and everything looks as before', async () => {
    const { modules, workItems, risks } = variantExample();
    await start({ modules, workItems, risks });
    await waitFor(() => expect(page()).toContain('78.0 MH expected'));

    expect(variantSwitch()).not.toBeInTheDocument();
    expect(page()).not.toContain('expected in');
    expect(outside()).toEqual([]);
  });

  it('shows the first variant with a module first, and "All work" while none has one', async () => {
    const content = variantExample();
    const { unmount } = await start({ ...content, variants: [variant('Empty'), ...content.variants] });
    await expectChosen('Basic user');
    unmount();

    await start({ ...content, variants: [variant('Empty')] });
    await expectChosen('All work');
    await waitFor(() => expect(page()).toContain('78.0 MH expected'));
  });

  it('is one choice for all sections, also after a reload', async () => {
    const content = variantExample();
    const { unmount } = await start(content);
    await choose('Full user management');
    await waitFor(() => expect(page()).toContain('56.0 MH expected in Full user management'));
    expect(window.localStorage.getItem(storageKey)).toBe(content.variants[1].id);

    await goToSection('Risks');
    await expectChosen('Full user management');
    await goToSection('Summary');
    await expectChosen('Full user management');
    await choose('All work');
    expect(window.localStorage.getItem(storageKey)).toBe('all');
    unmount();

    await start(content, 'risks');
    await expectChosen('All work');
  });

  it('follows the default again when the chosen variant is deleted', async () => {
    const content = variantExample();
    window.localStorage.setItem(storageKey, content.variants[1].id);
    await start({ ...content, variants: [content.variants[0]] });

    await expectChosen('Basic user');
  });
});

describe('the numbers of a variant', () => {
  // FR-033
  it.each([
    ['Basic user', '32.0', '27 to 37', ['32.0 MH', '27 to 37 MH at 80 %', '38.4 MH', '33 to 44 MH at 80 %'], '5.3'],
    ['Full user management', '56.0', '49 to 63', ['56.0 MH', '49 to 63 MH at 80 %', '67.2 MH', '59 to 76 MH at 80 %'], '10.2'],
    ['All work', '78.0', '67 to 89', ['78.0 MH', '67 to 89 MH at 80 %', '93.6 MH', '81 to 106 MH at 80 %'], '11.1'],
  ])('are the same in every section for %s', async (name, expected, range, final, reserve) => {
    const inVariant = name === 'All work' ? '' : ` in ${name}`;
    await start(variantExample());
    await choose(name);
    await waitFor(() => expect(page()).toContain(`${expected} MH expected${inVariant}`));
    expect(page()).toContain(`${range} MH at 80 %`);

    await goToSection('Risks');
    await waitFor(() => expect(page()).toContain(`${reserve} MH risk reserve${inVariant}`));
    expect(page()).toContain(`${expected} MH expected${inVariant}`);

    await goToSection('Summary');
    await waitFor(() => expect(finalNumbers()).toEqual(final));
    await waitFor(() => expect(page()).toContain(`${reserve} MH`));
  });

  it('follow a change of its modules', async () => {
    const { fake } = await start(variantExample(), 'variants');
    const card = await screen.findByRole('group', { name: 'Basic user' });
    await userEvent.click(within(card).getByRole('checkbox', { name: /^Single sign-on/ }));
    await goToSection('Work items');

    await waitFor(() => expect(page()).toContain('54.0 MH expected in Basic user'));
    await waitFor(() => expect(fake.variants.state.variants[0].moduleIds).toHaveLength(2));
  });
});

describe('entries outside the variant', () => {
  it('say so in Work items and keep their own numbers', async () => {
    await start(variantExample());
    await expectChosen('Basic user');
    await waitFor(() => expect(outside()).toHaveLength(4));

    expect(outside()).toEqual(['Profile picture', 'Upload and crop', 'Image storage', 'Single sign-on'].map((name) => `${name}: Not in “Basic user”`));
    // The sum of all leaves below it, not the kept estimate and not 0
    expect(plainSpaces(rowOf('Profile picture').textContent)).toContain('24.0');
    // A branch inside has the sum of the variant
    expect(plainSpaces(rowOf('User accounts').textContent)).toContain('32.0');
  });

  it('can still be edited, which changes no total of the variant', async () => {
    const { fake } = await start(variantExample());
    await waitFor(() => expect(outside()).toHaveLength(4));
    await userEvent.click(screen.getByRole('button', { name: 'Edit Single sign-on' }));
    await userEvent.keyboard('{Control>}a{/Control}Company login{Enter}');

    await waitFor(() => expect(fake.workItems.state.items.some(({ name }) => name === 'Company login')).toBe(true));
    expect(outside()).toContain('Company login: Not in “Basic user”');
    expect(page()).toContain('32.0 MH expected in Basic user');
  });

  it('say so in Risks, where all risks share the effort of the variant as their scale', async () => {
    await start(variantExample(), 'risks');
    await waitFor(() => expect(outside()).toEqual(['Abuse of photos: Not in “Basic user”']));
    await waitFor(() => expect(page()).toContain('5.3 MH risk reserve in Basic user'));

    await choose('All work');
    expect(outside()).toEqual([]);
  });

  it('say so in Boundaries and can still be edited', async () => {
    const { fake } = await start(variantExample(), 'boundaries');
    await waitFor(() => expect(outside()).toEqual(['No video: Not in “Basic user”']));
    await userEvent.click(screen.getByRole('button', { name: 'Edit No video' }));
    await userEvent.keyboard('{Control>}a{/Control}No films{Enter}');

    await waitFor(() => expect(fake.boundaries.state.items.map(({ text }) => text)).toEqual(['No films']));
    expect(outside()).toEqual(['No films: Not in “Basic user”']);
    await choose('Full user management');
    expect(outside()).toEqual([]);
  });

  it('are not in the Summary, and neither is a link to one', async () => {
    const content = variantExample();
    const upload = content.workItems.find(({ name }) => name === 'Upload and crop');
    // Follows the module of the work item, so both are outside together
    const linked = { ...content.risks[0], id: 'linked', text: 'Photos are too large', workItemId: upload?.id ?? null };
    await start({ ...content, risks: [...content.risks, linked] }, 'summary');
    await waitFor(() => expect(finalNumbers()[0]).toBe('32.0 MH'));
    await waitFor(() => expect(page()).toContain('Login is attacked'));

    expect(page()).not.toContain('Abuse of photos');
    expect(page()).not.toContain('Photos are too large');
    expect(page()).not.toContain('No video');
    await choose('All work');
    await waitFor(() => expect(page()).toContain('Photos are too large'));
    expect(page()).toContain('No video');
  });
});

describe('the modules that the variant leaves out', () => {
  const leftOutList = () => screen.queryByRole('region', { name: /^Not in/ });
  const namesIn = (list: HTMLElement) => within(list).getAllByRole('listitem').map((entry) => entry.textContent);

  it('stand below the boundaries, for reading only, and follow the switch', async () => {
    await start(variantExample(), 'boundaries');
    const list = await screen.findByRole('region', { name: 'Not in Basic user' });
    expect(namesIn(list)).toEqual(['Profile pictureUploading and storing a photo.', 'Single sign-on']);
    expect(within(list).queryByRole('button')).not.toBeInTheDocument();
    expect(within(list).getByRole('link', { name: 'Variants' })).toHaveAttribute('href', `/projects/${projectId}/variants`);
    // They are not boundaries, so the group does not count them
    expect(page()).toContain('1 exclusion');

    await choose('Full user management');
    expect(namesIn(screen.getByRole('region', { name: 'Not in Full user management' }))).toEqual(['Single sign-on']);
    await choose('All work');
    expect(leftOutList()).not.toBeInTheDocument();
  });

  it('end the exclusions of the Summary and count as such', async () => {
    await start(variantExample(), 'summary');
    await screen.findByRole('button', { name: 'Exclusions 2' });
    expect(namesIn(screen.getByRole('list', { name: 'Not in Basic user' }))).toEqual(['Profile picture', 'Single sign-on']);

    await choose('All work');
    await screen.findByRole('button', { name: 'Exclusions 1' });
    expect(screen.queryByRole('list', { name: /^Not in/ })).not.toBeInTheDocument();
  });

  it('are in neither section without a variant', async () => {
    const { modules, boundaries } = variantExample();
    await start({ modules, boundaries }, 'boundaries');
    await screen.findByRole('button', { name: 'Edit No video' });
    expect(variantSwitch()).not.toBeInTheDocument();
    expect(leftOutList()).not.toBeInTheDocument();

    await goToSection('Summary');
    await screen.findByRole('button', { name: 'Exclusions 1' });
  });

  it('follow a module that a variant gets in this visit', async () => {
    await start(variantExample(), 'variants');
    const card = await screen.findByRole('group', { name: 'Basic user' });
    await userEvent.click(within(card).getByRole('checkbox', { name: /^Single sign-on/ }));
    await goToSection('Boundaries');

    expect(namesIn(await screen.findByRole('region', { name: 'Not in Basic user' }))).toEqual(['Profile pictureUploading and storing a photo.']);
  });
});

describe('the to-do for modules without a description', () => {
  it('counts those of the whole project and leads to Variants', async () => {
    await start(variantExample(), 'summary');

    await waitFor(() => expect(todos().join()).toContain('2 modules have no description. The client reads it when a variant leaves them out.'));
    await userEvent.click(screen.getByRole('link', { name: /^Open Variants/ }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Variants' })).toHaveFocus();
  });

  it('has words for one module, also in a project without variants', async () => {
    const { workItems } = variantExample();
    await start({ workItems, modules: [module('Sign-in')] }, 'summary');

    await waitFor(() => expect(todos().join()).toContain('1 module has no description. The client reads it when a variant leaves it out.'));
  });
});

describe('a variant that is not known', () => {
  it.each<[Section, string]>([
    ['work-items', 'expected'],
    ['risks', 'risk reserve'],
  ])('shows no totals in %s until another try, and the entries stay usable', async (section, total) => {
    const { fake } = await start(variantExample(), section, ({ variants }) => {
      variants.state.variantsReadStatus = 500;
    });
    await screen.findByText('The variants could not be loaded, so there are no totals.');

    expect(page()).not.toMatch(new RegExp(`MH ${total}`));
    expect(outside()).toEqual([]);
    expect(screen.getAllByRole('button', { name: /^Move / }).length).toBeGreaterThan(0);
    expect(window.localStorage.getItem(storageKey)).toBeNull();

    fake.variants.state.variantsReadStatus = undefined;
    await userEvent.click(screen.getAllByRole('button', { name: 'Try again' })[0]);
    await waitFor(() => expect(page()).toMatch(new RegExp(`MH ${total} in Basic user`)));
  });

  it('leaves Boundaries usable, without a word about totals', async () => {
    const { fake } = await start(variantExample(), 'boundaries', ({ variants }) => {
      variants.state.variantsReadStatus = 500;
    });
    await screen.findByText('The variants could not be loaded.');
    expect(outside()).toEqual([]);
    expect(screen.queryByRole('region', { name: /^Not in/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit No video' })).toBeEnabled();

    fake.variants.state.variantsReadStatus = undefined;
    await userEvent.click(screen.getAllByRole('button', { name: 'Try again' })[0]);
    await screen.findByRole('region', { name: 'Not in Basic user' });
  });

  it('gives the Summary no number', async () => {
    await start(variantExample(), 'summary', ({ variants }) => {
      variants.state.variantsReadStatus = 500;
    });
    await screen.findByText('The variants could not be loaded, so there are no totals.');

    // No part names a reason of its own, such as work items that are there
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.queryByRole('heading', { level: 3 })).not.toBeInTheDocument();
  });

  it('is not replaced by all work while the modules are missing', async () => {
    await start(variantExample(), 'work-items', () => server.use(http.get('*/api/projects/:id/modules', () => problem(500))));
    await screen.findByText('The variants could not be loaded, so there are no totals.');

    expect(page()).not.toMatch(/MH expected/);
  });
});

it('remembers a variant that was added in this visit by its id on the server', async () => {
  const { fake } = await start(variantExample(), 'variants');
  await screen.findByRole('group', { name: 'Basic user' });
  await userEvent.click(screen.getByRole('button', { name: 'Add variant' }));
  await userEvent.type(screen.getByRole('textbox', { name: 'New variant' }), 'Third{Enter}');
  await goToSection('Work items');
  await choose('Third');

  await waitFor(() => expect(page()).toContain('12.0 MH expected in Third'));
  expect(window.localStorage.getItem(storageKey)).toBe(fake.variants.state.variants[2].id);
});
