import { storeFromUrl, type Store } from 'git-as-backend/store';
import type { SyncBase } from 'git-as-backend/merge';
import { BRAND } from './brand';
import { freshAccess, type ProviderId } from './auth';
// Two optional add-ons for sharing, each a few `kind` branches here. Plain share links with permissions (kind 'gacb'): gacb.ts,
// gacbKinds.ts, views/gacb/, scripts/check-gacb.mjs. Encrypted shared spaces (kind 'space'): space.ts, views/space/, tests/space.spec.ts.
import { gacbConfigured, gacbOnly, gacbStoreFor, type GacbConfig } from './gacb';
import { spaceConfigured, vaultFor, type SpaceConfig } from './space';
import * as storage from './storage';
import type { Kind, State } from './model.ts';
import { syncState as run, type SyncOutcome } from './syncCore.ts';

// Test builds only (VITE_ALLOW_LOCAL_HOST=1, see playwright.host.config.ts): allow a local http Gitea/Forgejo. Never set in production.
const LOCAL = import.meta.env.VITE_ALLOW_LOCAL_HOST === '1';
const local = (url: string) => (LOCAL && /^http:/.test(url) ? { allowInsecureLocal: true, kind: 'forgejo' as const } : {});

// provider is set when connected by sign-in; token is set for a pasted access token; server is the host's origin.
export interface DirectConfig { kind?: undefined; repo: string; branch: string; token?: string; provider?: ProviderId; server: string }
export type { GacbConfig, GacbShareRef } from './gacb';
export type SyncConfig = DirectConfig | GacbConfig | SpaceConfig;

export const configured = (c: SyncConfig | null): c is SyncConfig =>
  !!c && (c.kind === 'space' ? spaceConfigured(c) : c.kind === 'gacb' ? gacbConfigured(c) : !!c.server && (!!c.token || !!c.provider) && /^[^/\s]+(\/[^/\s]+)+$/.test(c.repo));

// Checks the repo and the token and returns the connection to save. The errors say what is wrong.
export async function connectWithToken(url: string, token: string, branch: string): Promise<SyncConfig> {
  const store = await storeFromUrl(url, { token: token.trim() || undefined, branch: branch.trim() || undefined, ...local(url) });
  const info = await store.repoInfo();
  if (info.canWrite === false) throw new Error('The token can read this repo but not write to it. Give it write access.');
  const address = new URL(url.trim());
  const repo = address.pathname.replace(/\/+$/, '').replace(/\.git$/, '').replace(/^\//, '');
  const github = address.hostname === 'github.com' || address.hostname === 'www.github.com';
  const secret = token.trim() || decodeURIComponent(address.password || address.username);
  return { token: secret, repo, server: github ? 'https://github.com' : address.origin, branch: store.branch ?? info.defaultBranch };
}

function freshToken(provider: ProviderId) {
  return async () => {
    const t = await freshAccess(provider);
    if (!t) throw new Error('Sign-in expired. Sign in again in Settings.');
    return t;
  };
}

const stores = new Map<string, Promise<Store>>();
function storeFor(c: SyncConfig): Promise<Store> {
  if (c.kind === 'space') return vaultFor(c, storage).then((v) => v.store);
  if (c.kind === 'gacb') return gacbStoreFor(c, freshToken);
  const key = `${c.server}\n${c.repo}\n${c.branch}\n${c.token ?? ''}\n${c.provider ?? ''}`;
  let s = stores.get(key);
  if (!s) {
    const token = c.provider ? freshToken(c.provider) : c.token;
    const url = `${c.server}/${c.repo}`;
    s = storeFromUrl(url, { token, branch: c.branch || undefined, folder: BRAND.folder, ...local(url) });
    stores.set(key, s);
    s.catch(() => stores.delete(key));
  }
  return s;
}

export const syncNow = async (c: SyncConfig, local: State, base: SyncBase | null): Promise<SyncOutcome> =>
  run(await storeFor(c), local, base, c.kind === 'gacb' ? gacbOnly(c) : undefined, c.kind === 'space' && c.role === 'reader');

export interface Allowed { create: boolean; edit: boolean; delete: boolean; tick: boolean }
// What this person may do with one kind, for the views to hide the rest: a change that is not allowed fails at the next sync.
// A plain share link never allows editing a record, see gacb.ts.
export function allowed(c: SyncConfig | null, kind: Kind): Allowed {
  if (c?.kind === 'gacb') {
    const g = c.shares.find((s) => s.grant.kind === kind)?.grant;
    return { create: !!g?.create, edit: false, delete: !!g?.delete, tick: !!g?.tick };
  }
  const all = c?.kind !== 'space' || c.role !== 'reader';
  return { create: all, edit: all, delete: all, tick: all };
}
