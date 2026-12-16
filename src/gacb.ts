// Client for git-as-backend-central (gacb): proving Mode 2 (peer sharing) by letting the owner of a tasks
// list hand an invitee a tick-only share, without ever giving the invitee the owner's real git token.
// See appdev/projects/gacb-design.md for the design.
import { Conflict, type Store } from 'git-as-backend/store';
import { BRAND } from './brand.ts';

export const GACB_ENDPOINT = (import.meta.env?.VITE_GACB_ENDPOINT as string | undefined) || 'https://git-as-backend-central.barton-fna.workers.dev';

export interface ShareInfo { shareId: string; secret: string }

export type ShareScope = 'verified' | 'anyone';

// The permission this demo hands to an invitee: tick (and untick) existing tasks in tasks.json, nothing
// else. Matches md3-git-app-starter's Task shape (src/model.ts): { id, updatedAt, deleted?, sample?, text,
// done }. 'verified': gacb checks the invitee's identity against GitHub itself before they can join.
// 'anyone': whoever has the link can join as a self-chosen name, no sign-in check — convenient for a small
// trusted group, but not a real security boundary (anyone with the link can claim any name).
export function tickOnlyPermission(scope: ShareScope) {
  return {
    path: { kind: 'file', name: 'tasks.json' },
    itemsKey: null,
    identity: scope === 'verified' ? 'verified' : 'self-asserted',
    ops: [{ kind: 'setField', field: 'done', valueType: 'boolean', scope: 'any' }],
  } as const;
}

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
export async function createTickOnlyShare(repoUrl: string, hostToken: string, ownerId: string, scope: ShareScope): Promise<ShareInfo> {
  return call<ShareInfo>(GACB_ENDPOINT, '/shares', { repoUrl, folder: BRAND.folder, hostToken, ownerId, mode: 'peer', permission: tickOnlyPermission(scope) });
}

export interface GacbJoinIdentity { token?: string | (() => string | Promise<string>); callerId?: string }

// A Store backed by a gacb share: fetch/read/commit all proxy through gacb instead of talking to the git
// host directly. `identity` supplies either a fresh host token (verified shares — never cached beyond one
// join call, gacb itself checks it against the host's /user API) or a self-chosen callerId (anyone-with-
// the-link shares — trusted at face value, pinned for the session at join time).
export function gacbStore(shareId: string, secret: string, identity: GacbJoinIdentity, endpoint = GACB_ENDPOINT): Store {
  let sessionToken: Promise<string> | undefined;
  let pathById = new Map<string, string>();

  async function join(): Promise<string> {
    const token = typeof identity.token === 'function' ? await identity.token() : identity.token;
    const { sessionToken: t } = await call<{ sessionToken: string }>(endpoint, `/shares/${shareId}/join`, { secret, token, callerId: identity.callerId });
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
