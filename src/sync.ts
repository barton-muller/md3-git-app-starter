import { storeFromUrl, type Store } from 'git-as-backend/store';
import type { SyncBase } from 'git-as-backend/merge';
import { BRAND } from './brand';
import { freshAccess, type ProviderId } from './auth';
import { multiShareStore, type JoinedShare, type KindGrant } from './gacb';
import { FILE } from './model.ts';
import type { State } from './model.ts';
import { syncState as run, type SyncOutcome } from './syncCore.ts';

// Test builds only (VITE_ALLOW_LOCAL_HOST=1, see playwright.host.config.ts): allow a local http Gitea/Forgejo. Never set in production.
const LOCAL = import.meta.env.VITE_ALLOW_LOCAL_HOST === '1';
const local = (url: string) => (LOCAL && /^http:/.test(url) ? { allowInsecureLocal: true, kind: 'forgejo' as const } : {});

// provider is set when connected by sign-in; token is set for a pasted access token; server is the host's origin, unset for GitHub.
export interface DirectConfig { kind?: undefined; repo: string; branch: string; token?: string; provider?: ProviderId; server?: string }
// One joined share per granted kind (see gacb.ts's createShares/KindGrant), bundled under one link.
// `grant` is what this share actually allows — known at share-creation time, carried in the link so this
// device doesn't need an extra round trip to ask gacb what each share is for before it can scope its own
// sync to it, or decide which UI controls (add/delete/tick) the grant can actually back.
export interface GacbShareRef extends JoinedShare { grant: KindGrant }
// A share received from someone else via git-as-backend-central (gacb): no repo/token of our own, just the
// joined shares. `provider` (verified shares) is this device's own sign-in, used to prove our identity to
// gacb on join; `callerId` (anyone-with-the-link shares) is the self-chosen name used instead.
export interface GacbConfig { kind: 'gacb'; shares: GacbShareRef[]; provider?: ProviderId; callerId?: string }
export type SyncConfig = DirectConfig | GacbConfig;

export const configured = (c: SyncConfig | null): c is SyncConfig =>
  !!c && (c.kind === 'gacb' ? c.shares.length > 0 && !!(c.provider || c.callerId) : (!!c.token || !!c.provider) && /^[^/\s]+(\/[^/\s]+)+$/.test(c.repo));

// Checks the repo and the token and returns the connection to save. The errors say what is wrong.
export async function connectWithToken(url: string, token: string, branch: string): Promise<SyncConfig> {
  const store = await storeFromUrl(url, { token: token.trim() || undefined, branch: branch.trim() || undefined, ...local(url) });
  const info = await store.repoInfo();
  if (info.canWrite === false) throw new Error('The token can read this repo but not write to it. Give it write access.');
  const address = new URL(url.trim());
  const repo = address.pathname.replace(/\/+$/, '').replace(/\.git$/, '').replace(/^\//, '');
  const github = address.hostname === 'github.com' || address.hostname === 'www.github.com';
  const secret = token.trim() || decodeURIComponent(address.password || address.username);
  return { token: secret, repo, server: github ? undefined : address.origin, branch: store.branch ?? info.defaultBranch };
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
  if (c.kind === 'gacb') {
    const key = `gacb\n${c.shares.map((s) => `${s.shareId}:${s.secret}`).join(',')}`;
    let s = stores.get(key);
    if (!s) {
      const identity = c.provider ? { token: freshToken(c.provider) } : { callerId: c.callerId };
      s = Promise.resolve(multiShareStore(c.shares, identity));
      stores.set(key, s);
    }
    return s;
  }
  const key = `${c.server ?? ''}\n${c.repo}\n${c.branch}\n${c.token ?? ''}\n${c.provider ?? ''}`;
  let s = stores.get(key);
  if (!s) {
    const token = c.provider ? freshToken(c.provider) : c.token;
    const url = `${c.server ?? 'https://github.com'}/${c.repo}`;
    s = storeFromUrl(url, { token, branch: c.branch || undefined, folder: BRAND.folder, ...local(url) });
    stores.set(key, s);
    s.catch(() => stores.delete(key));
  }
  return s;
}

// A gacb config only ever syncs the kinds its joined shares were granted — never README.md or any other
// kind, which no joined share's permission has an op for and would reject.
export const syncNow = async (c: SyncConfig, local: State, base: SyncBase | null): Promise<SyncOutcome> =>
  run(await storeFor(c), local, base, c.kind === 'gacb' ? c.shares.map((s) => FILE(s.grant.kind)) : undefined);
