// Shared spaces: a group's data in a private GitHub repo of its own, end-to-end encrypted (git-as-backend-e2e). People without a
// GitHub account reach it through git-as-backend-central (gacb), which moves ciphertext and holds a token for that repo only.
// Plain sharing with finer permissions, for data that is no secret, is in gacb.ts. Here there is one way, on purpose: a fine-grained token for one repo, and random codes sent apart from the link.
import { createVault, gabcStore, checkToken, invitePerson, openVault, parseShareLink, removePerson, shareLink, type Anchor, type Session, type ShareRef, type Vault } from 'git-as-backend-e2e';
import { storeFromUrl, type Store } from 'git-as-backend/store';
import { BRAND } from './brand.ts';
import { GACB_ENDPOINT } from './gacbEndpoint.ts';

export type SpaceRole = 'owner' | 'writer' | 'reader';
interface SpaceBase {
  kind: 'space';
  role: SpaceRole;
  session: Session; // keys that cannot be exported: this only works because the config is kept in IndexedDB
}
// The owner's device goes straight to GitHub. recoveryCode is here only until the owner says it is saved.
export interface OwnerSpace extends SpaceBase { repoUrl: string; token: string; recoveryCode?: string; share?: undefined }
export interface JoinedSpace extends SpaceBase { share: ShareRef; repoUrl?: undefined; token?: undefined }
export type SpaceConfig = OwnerSpace | JoinedSpace;
export interface Person { member: string; share: ShareRef; name: string; role: 'writer' | 'reader'; createdAt: number }

// Where the newest state this device has seen is kept, so a repo put back to an older state is noticed. storage.ts in the app.
export interface Keep { get<T>(key: string): Promise<T | undefined>; set(key: string, value: unknown): Promise<unknown> }
const anchorKey = (vaultId: string) => `space-anchor:${vaultId}`;

const directStore = (repoUrl: string, token: string) => storeFromUrl(repoUrl, { token, folder: BRAND.folder });
const relayStore = (share: ShareRef): Store => gabcStore({ endpoint: GACB_ENDPOINT, ...share });

const vaults = new Map<string, { vault: Promise<Vault> }>();
const cacheKey = (c: SpaceConfig) => `${c.session.vault}\n${c.session.member}\n${c.share?.shareId ?? c.token}`;

async function open(store: Store, secret: { code: string } | { session: Session }, keep: Keep): Promise<Vault> {
  let id = 'session' in secret ? secret.session.vault : '';
  let early: Anchor | null = null;
  const anchor = id ? await keep.get<Anchor>(anchorKey(id)) : null;
  const vault = await openVault(store, secret, { anchor, onAnchor: (a) => (id ? keep.set(anchorKey(id), a) : void (early = a)) });
  // Opened with a code: only now is it known which vault this is, and whether this device has seen it before.
  if (!id) {
    id = vault.id;
    if (await keep.get<Anchor>(anchorKey(id))) return open(store, { session: vault.session() }, keep);
    if (early) await keep.set(anchorKey(id), early);
  }
  return vault;
}

export function vaultFor(c: SpaceConfig, keep: Keep): Promise<Vault> {
  const key = cacheKey(c);
  let entry = vaults.get(key);
  if (!entry) {
    entry = { vault: (async () => open(c.share ? relayStore(c.share) : await directStore(c.repoUrl, c.token), { session: c.session }, keep))() };
    vaults.set(key, entry);
    entry.vault.catch(() => vaults.delete(key));
  }
  return entry.vault;
}

const remember = <T extends SpaceConfig>(c: T, vault: Vault): T => { vaults.set(cacheKey(c), { vault: Promise.resolve(vault) }); return c; };

// Owner: makes the space in a new, private repo, or opens the one that is there with its recovery code.
export async function ownSpace(repoUrl: string, token: string, code: string, keep: Keep): Promise<OwnerSpace> {
  const url = repoUrl.trim().replace(/\/+$/, '').replace(/\.git$/, '');
  await checkToken(url, token.trim());
  const store = await directStore(url, token.trim());
  if (code.trim()) {
    const vault = await open(store, { code }, keep);
    if (vault.role !== 'owner') throw new Error('That is someone else\'s code. Use the recovery code of this space.');
    return remember({ kind: 'space', role: 'owner', session: vault.session(), repoUrl: url, token: token.trim() }, vault);
  }
  let first: Anchor | null = null;
  let id = '';
  const { vault, recoveryCode } = await createVault(store, { onAnchor: (a) => (id ? keep.set(anchorKey(id), a) : void (first = a)) });
  id = vault.id;
  await keep.set(anchorKey(id), first);
  return remember({ kind: 'space', role: 'owner', session: vault.session(), repoUrl: url, token: token.trim(), recoveryCode }, vault);
}

export async function joinSpace(share: ShareRef, code: string, keep: Keep): Promise<JoinedSpace> {
  const vault = await open(relayStore(share), { code }, keep);
  return remember({ kind: 'space', role: vault.role, session: vault.session(), share }, vault);
}

export async function invite(c: OwnerSpace, name: string, role: Person['role'], keep: Keep): Promise<{ person: Person; code: string }> {
  const { share, code, member } = await invitePerson(await vaultFor(c, keep), { endpoint: GACB_ENDPOINT, repoUrl: c.repoUrl, token: c.token, folder: BRAND.folder, ownerId: 'owner', role, name });
  return { person: { member, share, name, role, createdAt: Date.now() }, code };
}
export const removeFromSpace = async (c: OwnerSpace, p: Person, keep: Keep) => removePerson(await vaultFor(c, keep), { endpoint: GACB_ENDPOINT, share: p.share, member: p.member });

export const spaceLink = (share: ShareRef) => { const u = new URL(location.href); u.search = ''; return shareLink(u.href, share); };
export const readSpaceLink = parseShareLink;

export const spaceConfigured = (c: SpaceConfig) => !!c.session && (!!c.share || !!c.token);
