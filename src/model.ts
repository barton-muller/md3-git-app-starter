import { mergeRecords, mergeText } from 'git-as-backend/merge';

// Every record has an id (its key), an `updatedAt` (epoch ms) and, once deleted, `deleted: true`. Deletes are tombstones, never removals,
// so a delete reaches other devices and is not undone by one that still has the record. The newest `updatedAt` wins per record.
export interface Rec { id: string; updatedAt: number; deleted?: boolean; sample?: boolean }
export interface Task extends Rec { text: string; done: boolean }
export interface Item extends Rec { name: string; note: string; icon: string }
export interface Msg extends Rec { title: string; body: string; read: boolean; at: number }

export interface State { tasks: Record<string, Task>; items: Record<string, Item>; inbox: Record<string, Msg> }
export type Kind = keyof State;
export const KINDS: readonly Kind[] = ['tasks', 'items', 'inbox'];
export const emptyState = (): State => ({ tasks: {}, items: {}, inbox: {} });

export const FILE = (k: Kind) => `${k}.json`;
export const isDataPath = (p: string) => KINDS.some((k) => FILE(k) === p);

const sorted = <T extends Rec>(r: Record<string, T>) => Object.fromEntries(Object.entries(r).sort(([a], [b]) => (a < b ? -1 : 1)));
const parse = (t: string | undefined): Record<string, Rec> => {
  try { const v = t ? JSON.parse(t) : {}; return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; }
};

// One JSON file per kind, records keyed by id. Sample records stay on the device.
export function toFiles(s: State): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of KINDS) {
    const live = Object.fromEntries(Object.entries(s[k]).filter(([, r]) => !r.sample));
    out[FILE(k)] = `${JSON.stringify(sorted(live), null, 2)}\n`;
  }
  return out;
}
export function fromFiles(files: Record<string, string>): State {
  const s = emptyState();
  for (const k of KINDS) (s[k] as Record<string, Rec>) = parse(files[FILE(k)]);
  return s;
}
export function mergeState(a: State, b: State): State {
  const s = emptyState();
  for (const k of KINDS) (s[k] as Record<string, Rec>) = mergeRecords<Rec>(a[k], b[k]);
  return s;
}

// The merge `syncFiles` calls for each file: records merge per id, newest wins. Other files use the library's default text rule.
export function mergeFile(path: string, base: string | undefined, local: string | undefined, remote: string | undefined): string | null {
  if (!isDataPath(path)) return mergeText(path, base, local, remote);
  if (local === undefined) return remote ?? null;
  if (remote === undefined) return local;
  return `${JSON.stringify(sorted(mergeRecords<Rec>(parse(local), parse(remote))), null, 2)}\n`;
}

export const id = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
export const live = <T extends Rec>(r: Record<string, T>) => Object.values(r).filter((x) => !x.deleted);

// Written to the data folder so people and AI agents know the format. Update it when you change the kinds above.
export const DATA_README = `# Data folder

Written by the app. Each file holds one kind of record as JSON, keyed by id.

- \`tasks.json\`: \`{ text, done }\`
- \`items.json\`: \`{ name, note, icon }\`
- \`inbox.json\`: \`{ title, body, read, at }\`

Every record also has \`id\` (its key) and \`updatedAt\` (epoch milliseconds). When you edit by hand or with a script:

1. Set \`updatedAt\` to now on every record you change. The newest \`updatedAt\` wins when devices merge.
2. Never remove a record. Set \`"deleted": true\` and bump \`updatedAt\`, so the delete reaches other devices.
3. Keep ids unique across the file.
`;
