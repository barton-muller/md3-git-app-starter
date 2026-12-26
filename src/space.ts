// Encrypted shared spaces (git-as-backend-e2e): a group's private data in a repo of its own. The owner's device goes to the git host,
// everyone else through git-as-backend-central (gacb), which only moves ciphertext. Sharing of data that is no secret is in gacb.ts.
import { checkToken, createVault, gabcStore, invitePerson, openVault, removePerson, shareLink, type Anchor, type Person, type Session, type ShareRef, type Vault } from 'git-as-backend-e2e';
import { storeFromUrl } from 'git-as-backend/store';
import { BRAND } from './brand.ts';
import { GACB_ENDPOINT } from './gacbEndpoint.ts';
import { get, set } from './storage';

export type { Person, ShareRef } from 'git-as-backend-e2e';
export { parseShareLink as readSpaceLink } from 'git-as-backend-e2e';

interface Repo { repoUrl: string; token: string }
// The session holds keys that cannot be exported, which IndexedDB can store. recoveryCode is here only until the owner has saved it.
export interface OwnerSpace extends Repo { kind: 'space'; role: 'owner'; session: Session; recoveryCode?: string }
export interface JoinedSpace { kind: 'space'; role: 'writer' | 'reader'; session: Session; share: ShareRef }
export type SpaceConfig = OwnerSpace | JoinedSpace;

const anchorKey = (vaultId: string) => `space-anchor:${vaultId}`;
const anchors = { get: (id: string) => get<Anchor>(anchorKey(id)), set: (id: string, anchor: Anchor) => set(anchorKey(id), anchor) };

const direct = ({ repoUrl, token }: Repo) => storeFromUrl(repoUrl, { token, folder: BRAND.folder });

const vaults = new WeakMap<Session, Vault>();
const keep = (vault: Vault) => { vaults.set(vault.session, vault); return vault.session; };
export async function vaultFor(c: SpaceConfig): Promise<Vault> {
  if (!vaults.has(c.session)) {
    vaults.set(c.session, await openVault(c.role === 'owner' ? await direct(c) : gabcStore(GACB_ENDPOINT, c.share), { session: c.session }, { anchors }));
  }
  return vaults.get(c.session)!;
}

// Makes the space in a new repo or, with its recovery code, opens the one that is there.
export async function ownSpace(repo: Repo, code: string): Promise<OwnerSpace> {
  await checkToken(repo.repoUrl, repo.token);
  const store = await direct(repo);
  if (!code) {
    const { vault, recoveryCode } = await createVault(store, { anchors });
    return { kind: 'space', role: 'owner', session: keep(vault), ...repo, recoveryCode };
  }
  const vault = await openVault(store, { code }, { anchors });
  if (vault.role !== 'owner') throw new Error('That is someone else\'s code. Use the recovery code of this space.');
  return { kind: 'space', role: 'owner', session: keep(vault), ...repo };
}

export async function joinSpace(share: ShareRef, code: string): Promise<JoinedSpace> {
  const vault = await openVault(gabcStore(GACB_ENDPOINT, share), { code }, { anchors });
  if (vault.role === 'owner') throw new Error('That is the recovery code. Use the code that came with this link.');
  return { kind: 'space', role: vault.role, session: keep(vault), share };
}

export const people = async (c: OwnerSpace) => (await vaultFor(c)).members<Person['info']>();
export async function invite(c: OwnerSpace, name: string, role: JoinedSpace['role']): Promise<{ link: string; code: string }> {
  const { share, code } = await invitePerson(await vaultFor(c), GACB_ENDPOINT, { repoUrl: c.repoUrl, token: c.token, folder: BRAND.folder, role, name });
  return { link: shareLink(location.origin + location.pathname, share), code };
}
export const removeFromSpace = async (c: OwnerSpace, person: Person) => removePerson(await vaultFor(c), GACB_ENDPOINT, person);
