// Client for git-as-backend-central (gacb): proving Mode 2 (peer sharing) by letting the owner of a tasks
// list hand an invitee a tick-only share, without ever giving the invitee the owner's real git token.
// See appdev/projects/gacb-design.md for the design.
import { Conflict, type Store } from 'git-as-backend/store';

export const GACB_ENDPOINT = (import.meta.env?.VITE_GACB_ENDPOINT as string | undefined) || 'https://git-as-backend-central.barton-fna.workers.dev';

export interface ShareInfo { shareId: string; secret: string }

// The permission this demo hands to an invitee: tick (and untick) existing tasks in tasks.json, nothing else.
// Matches md3-git-app-starter's Task shape (src/model.ts): { id, updatedAt, deleted?, sample?, text, done }.
export const TICK_ONLY_PERMISSION = {
  path: { kind: 'file', name: 'tasks.json' },
  itemsKey: null,
  identity: 'verified',
  ops: [{ kind: 'setField', field: 'done', valueType: 'boolean', scope: 'any' }],
} as const;

async function call<T>(endpoint: string, path: string, body: unknown): Promise<T> {
  const res = await fetch(`${endpoint}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    if (data.error === 'conflict') throw new Conflict();
    throw new Error(`gacb ${path} failed: ${data.error ?? res.status}`);
  }
  return data;
}

// Owner side: share a repo's tasks.json, tick-only, with whoever has the link. `hostToken` is the owner's
// own fresh access token for the repo's host — gacb holds it from here on; the owner's own device keeps
// syncing by proxying through gacb too (same store as the invitee, see gacbStore below), not direct.
export async function createTickOnlyShare(repoUrl: string, hostToken: string, ownerId: string): Promise<ShareInfo> {
  return call<ShareInfo>(GACB_ENDPOINT, '/shares', { repoUrl, hostToken, ownerId, mode: 'peer', permission: TICK_ONLY_PERMISSION });
}

export interface GacbTokenSource { (): string | Promise<string> }

// A Store backed by a gacb share: fetch/read/commit all proxy through gacb instead of talking to the git
// host directly. `getHostToken` supplies the caller's own fresh access token for /join (never cached
// beyond one join call) — gacb itself verifies it against the host's /user API, so it must be the real,
// current token for whoever is joining, not a client-asserted identity.
export function gacbStore(shareId: string, secret: string, getHostToken: GacbTokenSource, endpoint = GACB_ENDPOINT): Store {
  let sessionToken: Promise<string> | undefined;
  let pathById = new Map<string, string>();

  async function join(): Promise<string> {
    const token = await getHostToken();
    const { sessionToken: t } = await call<{ sessionToken: string }>(endpoint, `/shares/${shareId}/join`, { secret, token });
    return t;
  }

  async function proxy<T>(op: string, opArgs?: unknown): Promise<T> {
    sessionToken ??= join();
    let token = await sessionToken;
    try {
      return await call<T>(endpoint, `/shares/${shareId}/proxy`, { sessionToken: token, secret, op, opArgs });
    } catch (e) {
      if (e instanceof Error && e.message.includes('unauthorized')) {
        sessionToken = join();
        token = await sessionToken;
        return call<T>(endpoint, `/shares/${shareId}/proxy`, { sessionToken: token, secret, op, opArgs });
      }
      throw e;
    }
  }

  return {
    host: 'gacb',
    capabilities: { createOnEmpty: false, concurrency: 'branch' as const },
    async repoInfo() {
      return { defaultBranch: 'main', canWrite: true };
    },
    async ensureBranch() {
      return false; // gacb proxies to an existing repo/branch the owner already set up
    },
    async fetch() {
      const snap = await proxy<{ revision: string | null; files: Record<string, string> }>('read');
      pathById = new Map(Object.entries(snap.files).map(([path, id]) => [id, path]));
      return snap;
    },
    async read(id: string) {
      const path = pathById.get(id);
      if (!path) throw new Error(`gacb read: unknown content id ${id}`);
      const { files } = await proxy<{ files: Record<string, string> }>('readFiles', { paths: [path] });
      const text = files[path];
      if (text === undefined) throw new Error(`gacb read: ${path} no longer exists`);
      return text;
    },
    async commit(expected: string | null, changes: Record<string, string | null>, message?: string) {
      return proxy<string>('write', { changes, message, expectedRevision: expected });
    },
  };
}
