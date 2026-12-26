import { syncFiles, type SyncBase } from 'git-as-backend/merge';
import type { Store } from 'git-as-backend/store';
import { DATA_README, fromFiles, isDataPath, mergeFile, mergeState, toFiles, type State } from './model.ts';

export interface SyncOutcome { state: State; base: SyncBase | null; pushed: number }

// Three-way merge of this device, the last synced state and the repo, one commit if anything changed.
// Sample records are not in the files, so they are kept aside and added back to the merged state.
// `only` restricts what is offered to the store and read back: a gacb share covers some files, and any other would be refused.
// `readOnly` (a reader of a shared space): the repo always wins and nothing is written.
export async function syncState(store: Store, local: State, base: SyncBase | null, only?: readonly string[], readOnly = false): Promise<SyncOutcome> {
  const include = (p: string) => (only ? only.includes(p) : isDataPath(p) || p === 'README.md');
  const files = Object.fromEntries(Object.entries({ ...toFiles(local), 'README.md': DATA_README }).filter(([p]) => include(p)));
  const r = readOnly
    ? await syncFiles(store, { files: base?.files ?? {}, base, include, merge: (_path, _base, _local, remote) => remote ?? null })
    : await syncFiles(store, { files, base, include, merge: mergeFile, message: 'Update data' });
  const remote = fromFiles(r.files);
  const samples = Object.fromEntries((Object.keys(local) as (keyof State)[]).map((k) => [k, Object.fromEntries(Object.entries(local[k]).filter(([, v]) => v.sample))])) as unknown as State;
  return { state: mergeState(remote, samples), base: r.base, pushed: r.pushed.length };
}
