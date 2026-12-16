// Model and sync checks against an in-memory git host. No browser, no network.
import { memoryStore, storeFromUrl } from 'git-as-backend/store';
import { fakes } from 'git-as-backend/testing';
import { BRAND } from '../src/brand.ts';
import { FILE, emptyState, fromFiles, mergeFile, mergeState, toFiles } from '../src/model.ts';
import { sampleState } from '../src/sample.ts';
import { syncState } from '../src/syncCore.ts';

let failed = 0;
const check = (name, ok) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`); if (!ok) failed++; };

const task = (id, text, updatedAt, extra = {}) => ({ id, text, done: false, updatedAt, ...extra });

// files: samples stay on the device, round trip is lossless
{
  const s = sampleState();
  s.tasks.real = task('real', 'real', 5);
  const files = toFiles(s);
  const back = fromFiles(files);
  check('sample records are not written', !JSON.stringify(files).includes('"sample"') && Object.keys(back.tasks).join() === 'real');
  check('files round trip', JSON.stringify(fromFiles(toFiles(back))) === JSON.stringify(back));
}

// merge: newest wins, a delete beats an older edit, a newer edit beats a delete
{
  const a = emptyState(); a.tasks.x = task('x', 'old', 1);
  const b = emptyState(); b.tasks.x = task('x', 'new', 2);
  check('newest updatedAt wins', mergeState(a, b).tasks.x.text === 'new');
  const del = emptyState(); del.tasks.x = task('x', 'old', 3, { deleted: true });
  check('newer delete wins', mergeState(b, del).tasks.x.deleted === true);
  const re = emptyState(); re.tasks.x = task('x', 'back', 4);
  check('newer edit beats delete', mergeState(del, re).tasks.x.deleted !== true);
  check('other files use the default text rule', mergeFile('README.md', undefined, 'a', undefined) === 'a' && mergeFile('README.md', 'a', 'a', 'b') === 'b');
}

// sync: two devices through one store
{
  const store = memoryStore();
  const A = emptyState(); A.tasks.a = task('a', 'from A', 10);
  const sa = { ...A, ...{} };
  const ra = await syncState(store, { ...sa }, null);
  check('first sync writes the data files and the README', Object.keys(store.files).sort().join() === ['README.md', ...['inbox', 'items', 'tasks'].map(FILE)].sort().join());
  const B = emptyState(); B.tasks.b = task('b', 'from B', 11);
  const rb = await syncState(store, B, null);
  check('device B receives A and keeps its own', rb.state.tasks.a?.text === 'from A' && rb.state.tasks.b?.text === 'from B');
  const ra2 = await syncState(store, ra.state, ra.base);
  check('device A receives B', ra2.state.tasks.b?.text === 'from B');
  const gone = { ...rb.state, tasks: { ...rb.state.tasks, a: { ...rb.state.tasks.a, deleted: true, updatedAt: 20 } } };
  const rb2 = await syncState(store, gone, rb.base);
  const ra3 = await syncState(store, ra2.state, ra2.base);
  check('a delete on B reaches A as a tombstone', ra3.state.tasks.a?.deleted === true && rb2.pushed >= 1);
  const again = await syncState(store, ra3.state, ra3.base);
  check('syncing again changes nothing', again.pushed === 0);
}

// samples survive a sync and never reach the store
{
  const store = memoryStore();
  const local = sampleState();
  const r = await syncState(store, local, null);
  check('samples stay in the merged state', Object.keys(r.state.tasks).length === Object.keys(local.tasks).length);
  check('samples never reach the store', !Object.values(store.files).some((t) => t.includes('Pick a theme colour')));
}

// the same scenario through each real host adapter, against the library's fake servers
for (const [host, make, url] of [['github', () => fakes.github(), 'https://github.com/me/data'], ['gitlab', () => fakes.gitlab(), 'https://git.example.org/me/data'], ['forgejo', () => fakes.forgejo(), 'https://git.example.org/me/data']]) {
  try {
    const server = make();
    server.seed({ 'README.md': 'main' });
    const open = () => storeFromUrl(url, { token: 'tok', branch: 'main', folder: BRAND.folder, fetch: server.fetch });
    const A = emptyState(); A.tasks.a = task('a', 'from A', 10);
    const ra = await syncState(await open(), A, null);
    const B = emptyState(); B.tasks.b = task('b', 'from B', 11);
    const rb = await syncState(await open(), B, null);
    const ra2 = await syncState(await open(), ra.state, ra.base);
    const written = Object.keys(server.files('main')).filter((p) => p.startsWith(`${BRAND.folder}/`)).sort().join();
    check(`${host}: two devices converge, files sit in the app folder`, rb.state.tasks.a && ra2.state.tasks.b && written === ['README.md', 'inbox.json', 'items.json', 'tasks.json'].map((f) => `${BRAND.folder}/${f}`).join());
  } catch (e) { check(`${host}: ${e.message}`, false); }
}

console.log(failed ? `${failed} FAILED` : 'all passed');
process.exit(failed ? 1 : 0);
