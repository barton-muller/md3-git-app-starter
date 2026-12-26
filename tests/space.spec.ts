// Sharing through the built app: a plain share link, and shared spaces with an owner, an invited writer and a reader, each in their own browser context, against the real
// git-as-backend-central Worker and a fake GitHub. Needs git-as-backend-central with its dependencies next to this repo (or GABC_DIR).
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test, type Browser, type Page } from '@playwright/test';
// @ts-ignore no types: a test helper of git-as-backend
import { fakes } from 'git-as-backend/testing';
import { kindPermission, type KindGrant } from '../src/gacb';
import { BRAND } from '../src/brand';
import { GACB_ENDPOINT } from '../src/gacbEndpoint';

const dir = resolve(process.env.GABC_DIR ?? '../git-as-backend-central');
test.use({ actionTimeout: 10_000 });
test.skip(!existsSync(join(dir, 'node_modules')), `no git-as-backend-central with its dependencies at ${dir}`);

const REPO = 'https://github.com/me/data';
const TOKEN = 'github_pat_11AAA_bbb';

async function world(browser: Browser, baseURL: string) {
  const load = (p: string) => import(pathToFileURL(join(dir, p)).href);
  const [{ default: worker }, { fakeKV }] = await Promise.all([load('src/index.js'), load('test/fake-kv.mjs')]);
  const server = fakes.github('me/data');
  server.seed({ 'README.md': 'hello' });
  const github = async (url: string, init: RequestInit) => {
    const { pathname } = new URL(url);
    if (pathname === '/user/repos') return Response.json([{ full_name: 'me/data' }]);
    const res: Response = await server.fetch(url, init);
    return pathname === '/repos/me/data' && res.ok ? Response.json({ ...(await res.json()), private: true }) : res;
  };
  const env = { SHARES: fakeKV(), SESSION_SIGNING_SECRET: 's', ALLOWED_ORIGINS: new URL(baseURL).origin, fetch: github };
  const relayed: string[] = [];
  const device = async (hash = '') => {
    const context = await browser.newContext({ baseURL, serviceWorkers: 'block' });
    const page = await context.newPage();
    const answer = (handle: (url: string, init: RequestInit) => Promise<Response>) => async (route: any) => {
      const q = route.request();
      const res = await handle(q.url(), { method: q.method(), headers: await q.allHeaders(), body: q.postData() ?? undefined });
      await route.fulfill({ status: res.status, headers: { ...Object.fromEntries(res.headers), 'access-control-allow-origin': '*' }, body: await res.text() });
    };
    await page.route('https://api.github.com/**', answer(github));
    await page.route(`${GACB_ENDPOINT}/**`, answer(async (url, init) => { relayed.push(String(init.body)); return worker.fetch(new Request(url, init), env); }));
    await page.goto(`/${hash}`);
    return page;
  };
  // What the owner's "Create link" does, without a sign-in.
  const plainLink = async (grant: KindGrant) => {
    const body = { repoUrl: REPO, folder: BRAND.folder, hostToken: 'ghu_signin', ownerId: 'me', mode: 'peer', permission: kindPermission(grant, 'anyone') };
    const res = await worker.fetch(new Request(`${GACB_ENDPOINT}/shares`, { method: 'POST', headers: { Origin: env.ALLOWED_ORIGINS }, body: JSON.stringify(body) }), env);
    const refs = [{ ...(await res.json()), grant }];
    return `#/join?g=${btoa(encodeURIComponent(JSON.stringify({ scope: 'anyone', refs })))}`;
  };
  return { server, relayed, device, plainLink };
}

// SHOTS=<folder> keeps pictures of the dialogs.
const shot = async (page: Page, name: string) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${page.viewportSize()!.width}.png` }); };
const shownCode = (page: Page) => page.locator('code[aria-label="Recovery code"]'); // the field in the dialog has the same label
const settings = (page: Page) => page.goto('/#/settings');
async function addTask(page: Page, text: string) {
  await page.goto('/#/tasks');
  await page.getByRole('button', { name: 'Add task' }).first().click();
  await page.getByRole('textbox', { name: 'Task' }).fill(text);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText(text)).toBeVisible();
}
const synced = (page: Page) => expect(page.getByRole('button', { name: /^Synced/ }).first()).toBeVisible({ timeout: 10_000 });
const sync = async (page: Page) => { await page.getByRole('button', { name: /Sync now/ }).first().click(); await synced(page); };

async function setUp(page: Page) {
  await settings(page);
  await page.getByRole('button', { name: 'Set up a shared space' }).click();
  await page.getByRole('textbox', { name: 'Repo address' }).fill(REPO);
  await page.getByRole('textbox', { name: 'Token' }).fill(TOKEN);
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(shownCode(page)).toBeVisible();
}
async function invite(page: Page, name: string, readOnly = false) {
  await settings(page);
  await page.getByRole('button', { name: 'Invite' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill(name);
  if (readOnly) await page.locator('span', { hasText: 'Can only read' }).click();
  await page.getByRole('button', { name: 'Make link' }).click();
  const link = await page.getByLabel('Link', { exact: true }).innerText();
  const code = await page.getByLabel('Code', { exact: true }).innerText();
  await shot(page, 'invite');
  await page.getByRole('button', { name: 'Done' }).click();
  return { hash: new URL(link).hash, link, code };
}
async function join_(page: Page, code: string) {
  await page.getByRole('textbox', { name: 'Code' }).fill(code);
  await page.getByRole('button', { name: 'Join', exact: true }).click();
}

test('set up, invite, work together, read only, remove, leave', async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const { server, relayed, device } = await world(browser, baseURL!);
  const owner = await device();
  await addTask(owner, 'owner diary');
  await setUp(owner);
  const recovery = await shownCode(owner).innerText();
  await owner.reload();
  await expect(shownCode(owner)).toHaveText(recovery); // not lost before it is saved
  await expect(owner.getByText('Save your recovery code first.')).toBeVisible();
  await expect(owner.getByRole('button', { name: 'Leave this space' })).toHaveCount(0);
  await owner.goto('/#gabe=another.link'); // joining would throw the code away too
  await expect(owner.getByText('one space at a time')).toBeVisible();
  await owner.getByRole('button', { name: 'Close' }).click();
  await settings(owner);
  await owner.getByRole('button', { name: 'I have saved it' }).click();
  await expect(owner.getByText(recovery)).toHaveCount(0);
  await addTask(owner, 'shared rent');
  await expect(owner.getByText('owner diary')).toHaveCount(0);
  await synced(owner);

  const sam = await invite(owner, 'Samantha');
  const kim = await invite(owner, 'Kim', true);
  expect(sam.link).not.toContain(sam.code);

  // Sam already uses the app: their own data must not get into the space
  const samPage = await device();
  await addTask(samPage, 'sam diary');
  await samPage.goto(`/${sam.hash}`);
  await join_(samPage, '0000-0000-0000-0000-0000-0000-0000-0000');
  await expect(samPage.getByRole('alert')).toContainText('Wrong code');
  await join_(samPage, sam.code);
  await expect(samPage.getByText('shared rent')).toBeVisible();
  await expect(samPage.getByText('sam diary')).toHaveCount(0);
  await addTask(samPage, 'from sam');
  await sync(samPage);
  await sync(owner);
  await owner.goto('/#/tasks');
  await expect(owner.getByText('from sam')).toBeVisible();
  await expect(owner.getByText('sam diary')).toHaveCount(0);

  await settings(owner);
  await shot(owner, 'space');
  const kimPage = await device(kim.hash);
  await join_(kimPage, kim.code);
  await expect(kimPage.getByText('from sam')).toBeVisible();
  await expect(kimPage.getByRole('button', { name: 'Add task' })).toHaveCount(0);
  await synced(kimPage);

  // a reload keeps the keys, and a removed person is out while the others carry on
  await samPage.reload();
  await synced(samPage);
  await settings(owner);
  await owner.getByRole('button', { name: 'Remove Samantha' }).click();
  await expect(owner.getByText('Samantha', { exact: true })).toHaveCount(0);
  await samPage.getByRole('button', { name: /Sync now/ }).first().click();
  await expect(samPage.getByRole('button', { name: /^Sync failed/ }).first()).toBeVisible();
  await sync(kimPage);

  // leaving brings the own data back
  await settings(samPage);
  await samPage.getByRole('button', { name: 'Leave this space' }).click();
  await samPage.getByRole('button', { name: 'Leave', exact: true }).click();
  await samPage.goto('/#/tasks');
  await expect(samPage.getByText('sam diary')).toBeVisible();
  await expect(samPage.getByText('shared rent')).toHaveCount(0);

  // nothing readable at GitHub or the relay
  const outside = JSON.stringify(server.files()) + relayed.join('\n');
  expect(outside).toContain('gabe1.');
  for (const secret of ['shared rent', 'from sam', 'diary', 'tasks.json', 'Samantha', sam.code, kim.code, recovery]) expect(outside).not.toContain(secret);

  // the owner on a new device, with the recovery code
  const second = await device();
  await settings(second);
  await second.getByRole('button', { name: 'Set up a shared space' }).click();
  await second.getByRole('textbox', { name: 'Repo address' }).fill(REPO);
  await second.getByRole('textbox', { name: 'Token' }).fill(TOKEN);
  await second.getByRole('textbox', { name: /Recovery code/ }).fill(recovery);
  await second.getByRole('button', { name: 'Open', exact: true }).click();
  await second.goto('/#/tasks');
  await expect(second.getByText('shared rent')).toBeVisible();
});

test('a sign-in or classic token is refused', async ({ browser, baseURL }) => {
  const { relayed, device } = await world(browser, baseURL!);
  const page = await device();
  await settings(page);
  await page.getByRole('button', { name: 'Set up a shared space' }).click();
  await page.getByRole('textbox', { name: 'Repo address' }).fill(REPO);
  await page.getByRole('textbox', { name: 'Token' }).fill('ghp_classic');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('not a fine-grained token');
  await expect(page.getByRole('alert')).toBeInViewport();
  expect(relayed).toEqual([]);
  await shot(page, 'setup');
});

test('a plain share link: only what was allowed, own data stays out, and never from inside a space', async ({ browser, baseURL }) => {
  const { server, relayed, device, plainLink } = await world(browser, baseURL!);
  const file = `${BRAND.folder}/tasks.json`;
  server.seed({ 'README.md': 'hello', [file]: JSON.stringify({ bath: { id: 'bath', text: 'Clean bath', done: false, updatedAt: 1 } }) });
  const hash = await plainLink({ kind: 'tasks', tick: true, create: true });
  const friend = await device();
  await addTask(friend, 'friend diary');
  await friend.goto(`/${hash}`);
  await friend.getByRole('textbox', { name: 'Your name' }).fill('Robin');
  await friend.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(friend.getByText('Clean bath')).toBeVisible();
  await expect(friend.getByText('friend diary')).toHaveCount(0);
  await expect(friend.getByRole('button', { name: 'Delete Clean bath' })).toHaveCount(0);
  await friend.getByRole('checkbox', { name: 'Clean bath' }).click();
  await addTask(friend, 'Mop floor');
  await sync(friend);
  const stored = server.files()[file];
  expect(JSON.parse(stored).bath.done).toBe(true);
  expect(stored).toContain('Mop floor');
  expect(stored + relayed.join()).not.toContain('friend diary');
  await settings(friend);
  await friend.getByRole('button', { name: 'Stop following this list' }).click();
  await friend.goto('/#/tasks');
  await expect(friend.getByText('friend diary')).toBeVisible();
  await expect(friend.getByText('Clean bath')).toHaveCount(0);

  const owner = await (await world(browser, baseURL!)).device(); // a space has a repo of its own
  await setUp(owner);
  await owner.goto(`/${hash}`);
  await expect(owner.getByText('Leave it in Settings first')).toBeVisible();
  await expect(owner.getByRole('button', { name: 'Join', exact: true })).toHaveCount(0);
});
