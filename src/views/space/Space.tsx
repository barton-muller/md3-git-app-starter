// Shared spaces in Settings (see space.ts). SpaceCard starts one, SpaceSteps is what Settings shows while the device is in one,
// JoinSpaceDialog is what opens from a link.
import { useEffect, useRef, useState } from 'react';
import './space.css';
import { Dialog } from '../../Dialog';
import { invite, joinSpace, ownSpace, people, readSpaceLink, removeFromSpace, type JoinedSpace, type OwnerSpace, type Person, type ShareRef, type SpaceConfig } from '../../space';
import { icon } from '../../icons';
import { useStore } from '../../store';
import { Step } from '../connect/ConnectSteps';
import { SyncButton, useSyncLine } from '../connect/parts';

export const readSpaceJoin = () => readSpaceLink(location.href);

// How to make a token for one repo, for the host in the repo address
const TOKENS: Record<string, { href: string; how: string }> = {
  'github.com': { href: 'https://github.com/settings/personal-access-tokens/new?contents=write', how: 'Under Repository access choose "Only select repositories" and pick that one repo. Permission: Contents, read and write.' },
  'gitlab.com': { href: 'https://gitlab.com/-/user_settings/personal_access_tokens', how: 'Choose Fine-grained token and select only that project. Permissions: Project read, Branch read and create, Commit create, Repository read. Under User: Personal Access Token read, so this app can check what it reaches.' },
  'codeberg.org': { href: 'https://codeberg.org/user/settings/applications', how: 'Under Repository access choose "Specific repositories" and pick that one repo. Permission: repository, read and write.' },
};
const tokenHelp = (repo: string) => { try { return TOKENS[new URL(repo).hostname]; } catch { return TOKENS['github.com']; } };
const Out = ({ href, children }: { href: string; children: string }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>;

function Copy({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* not allowed: the text can be selected */ } };
  return (
    <div className="copyrow">
      <code aria-label={label}>{value}</code>
      <m-icon-button aria-label={`Copy ${label.toLowerCase()}`} icon={icon(copied ? 'check' : 'content_copy')} onClick={() => void copy()} />
    </div>
  );
}

// A dialog can be longer than a phone's screen: bring the message into view.
function Failure({ text }: { text: string }) {
  const el = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (text) el.current?.scrollIntoView({ block: 'nearest' }); }, [text]);
  return text ? <p className="line err" role="alert" ref={el}>{text}</p> : null;
}

// Runs one action at a time and keeps its error.
function useAction() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const run = async (f: () => Promise<void>) => { setBusy(true); setErr(''); try { await f(); } catch (e: any) { setErr(e.message); } setBusy(false); };
  return { busy, err, run };
}

export function SpaceCard() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <p className="line">For private data. A separate repo, encrypted on your devices: neither the git host nor the relay between you can read it. People can read, or read and change everything.</p>
      <m-button variant="outlined" icon={icon('add')} onClick={() => setOpen(true)}>Set up a shared space</m-button>
      {open && <OwnSpaceDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function OwnSpaceDialog({ onClose }: { onClose: () => void }) {
  const { enterSpace } = useStore();
  const { busy, err, run } = useAction();
  const [f, setF] = useState({ repo: '', token: '', code: '' });
  const [copy, setCopy] = useState(false);
  const field = (k: keyof typeof f) => ({ value: f[k], onInput: (e: any) => setF((x) => ({ ...x, [k]: e.target.value.trim() })) });
  const help = tokenHelp(f.repo);
  const go = () => run(async () => enterSpace(await ownSpace({ repoUrl: f.repo, token: f.token }, f.code), copy && !f.code));
  return (
    <Dialog open title="Set up a shared space" onClose={onClose}
      actions={<>
        <m-button variant="text" onClick={onClose}>Cancel</m-button>
        <m-button variant="filled" disabled={busy || !f.repo || !f.token || undefined} onClick={() => void go()}>{busy ? 'Checking...' : f.code ? 'Open' : 'Create'}</m-button>
      </>}>
      <p className="line">1. Make a new private repo only for this space, with a README, on <Out href="https://github.com/new?visibility=private">GitHub</Out>, <Out href="https://gitlab.com/projects/new">GitLab</Out>, <Out href="https://codeberg.org/repo/create">Codeberg</Out> or your own server.</p>
      <m-textfield label="Repo address" variant="outlined" placeholder="https://github.com/you/shared" {...field('repo')} />
      <p className="line">2. {help ? <Out href={help.href}>Make a token for only that repo</Out> : 'Make a token for only that repo'}. {help?.how ?? 'It needs permission to read and write files.'}</p>
      <m-textfield label="Token" variant="outlined" type="password" {...field('token')} />
      <p className="line sub">The relay gets this token. If it reaches more repos, we cannot always tell. When it expires, everyone you invited loses access until you invite them again.</p>
      <p className="line">Opening a space you already made? Then also enter its recovery code.</p>
      <m-textfield label="Recovery code" variant="outlined" {...field('code')} />
      {!f.code && <m-checkbox checked={copy} onChange={(e: any) => setCopy(!!e.target.checked)}>Start with a copy of the data on this device</m-checkbox>}
      <Failure text={err} />
    </Dialog>
  );
}

export function SpaceSteps({ cfg }: { cfg: SpaceConfig }) {
  const { leaveSpace, setCfg } = useStore();
  const line = useSyncLine();
  const [leaving, setLeaving] = useState(false);
  const owner = cfg.role === 'owner' ? cfg : null;
  const what = { owner: 'You own this space.', writer: 'You can read and change everything in this space.', reader: 'You can read this space, not change it.' }[cfg.role];
  let n = 1;
  return (
    <ol className="steps">
      <Step n={n++} title="Shared space" done body={<p className="line">{what} Your own data is kept aside and comes back when you leave.</p>} />
      {owner?.recoveryCode && (
        <Step n={n++} title="Save your recovery code" done={false} body={<>
          <p className="line">Without it nobody can open this space if you lose this device. It is not shown again. Keep it in a password manager and never send it to anyone.</p>
          <Copy label="Recovery code" value={owner.recoveryCode} />
          <m-button variant="filled" onClick={() => { const { recoveryCode: _, ...rest } = owner; setCfg(rest); }}>I have saved it</m-button>
        </>} />
      )}
      {owner && <Step n={n++} title="People" done={false} body={<People cfg={owner} />} />}
      <Step n={n++} title="Sync" done={!line.error} body={<p className={`line${line.error ? ' err' : ''}`}>{line.text}</p>} trailing={<SyncButton />} />
      <Step n={n} title="Leave" done={false} body={owner?.recoveryCode // leaving now would throw away the only key
        ? <p className="line">Save your recovery code first.</p>
        : <m-button variant="outlined" onClick={() => setLeaving(true)}>Leave this space</m-button>} />
      <Dialog open={leaving} title="Leave this space?" onClose={() => setLeaving(false)}
        actions={<><m-button variant="text" onClick={() => setLeaving(false)}>Cancel</m-button><m-button variant="filled" onClick={() => void leaveSpace()}>Leave</m-button></>}>
        <p className="line">This device forgets it and shows your own data again. Changes that were not synced are lost. {owner ? 'To come back you need the token and the recovery code.' : 'To come back you need the link and your code.'}</p>
      </Dialog>
    </ol>
  );
}

function People({ cfg }: { cfg: OwnerSpace }) {
  const [list, setList] = useState<Person[]>([]);
  const [adding, setAdding] = useState(false);
  const { busy, err, run } = useAction();
  const load = () => run(async () => setList(await people(cfg)));
  const remove = (p: Person) => run(async () => { await removeFromSpace(cfg, p); setList(await people(cfg)); });
  useEffect(() => { void load(); }, []);
  return (
    <>
      <p className="line">Everyone gets a link and a code of their own, so you can remove one person. They keep what they have already seen.</p>
      {list.length > 0 && (
        <div className="people">
          {list.map((p) => (
            <div className="person" key={p.id}>
              <span className="item-text"><span className="item-name">{p.info.name}</span><span className="item-note">{p.role === 'reader' ? 'Can read' : 'Can read and change'}</span></span>
              <m-icon-button aria-label={`Remove ${p.info.name}`} icon={icon('delete')} disabled={busy || undefined} onClick={() => void remove(p)} />
            </div>
          ))}
        </div>
      )}
      <Failure text={err} />
      <m-button variant="outlined" icon={icon('add')} onClick={() => setAdding(true)}>Invite</m-button>
      {adding && <InviteDialog cfg={cfg} onClose={() => { setAdding(false); void load(); }} />}
    </>
  );
}

function InviteDialog({ cfg, onClose }: { cfg: OwnerSpace; onClose: () => void }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState<JoinedSpace['role']>('writer');
  const [made, setMade] = useState<{ link: string; code: string } | null>(null);
  const { busy, err, run } = useAction();
  const go = () => run(async () => setMade(await invite(cfg, name.trim(), role)));
  return (
    <Dialog open title={made ? `Send this to ${name.trim()}` : 'Invite someone'} onClose={onClose}
      actions={made ? <m-button variant="filled" onClick={onClose}>Done</m-button> : <>
        <m-button variant="text" onClick={onClose}>Cancel</m-button>
        <m-button variant="filled" disabled={busy || !name.trim() || undefined} onClick={() => void go()}>{busy ? 'Making...' : 'Make link'}</m-button>
      </>}>
      {made ? <>
        <p className="line">Send the link one way and the code another, for example the link by mail and the code in Signal. Together they open the space. The code is not shown again.</p>
        <p className="line sub">Link</p><Copy label="Link" value={made.link} />
        <p className="line sub">Code</p><Copy label="Code" value={made.code} />
      </> : <>
        <m-textfield label="Name" variant="outlined" value={name} onInput={(e: any) => setName(e.target.value)} />
        <m-radios value={role} onChange={(e: any) => setRole(e.target.value)}>
          <m-radio value="writer">Can read and change everything</m-radio>
          <m-radio value="reader">Can only read</m-radio>
        </m-radios>
        <Failure text={err} />
      </>}
    </Dialog>
  );
}

export function JoinSpaceDialog({ share, onClose }: { share: ShareRef; onClose: () => void }) {
  const { cfg, enterSpace } = useStore();
  const [code, setCode] = useState('');
  const { busy, err, run } = useAction();
  const go = () => run(async () => { await enterSpace(await joinSpace(share, code)); onClose(); });
  if (cfg?.kind === 'space' && !busy) return (
    <Dialog open title="You are in a shared space" onClose={onClose} actions={<m-button variant="filled" onClick={onClose}>Close</m-button>}>
      <p className="line">This device can be in one space at a time. Leave the current one in Settings, then open the link again.</p>
    </Dialog>
  );
  return (
    <Dialog open title="Join a shared space" onClose={onClose}
      actions={<>
        <m-button variant="text" onClick={onClose}>Cancel</m-button>
        <m-button variant="filled" disabled={busy || !code.trim() || undefined} onClick={() => void go()}>{busy ? 'Opening...' : 'Join'}</m-button>
      </>}>
      <p className="line">Enter the code you were sent apart from this link. Your own data on this device is kept aside, not shared.</p>
      <m-textfield label="Code" variant="outlined" value={code} onInput={(e: any) => setCode(e.target.value)} onKeyDown={(e: any) => e.key === 'Enter' && !busy && code.trim() && void go()} />
      <Failure text={err} />
    </Dialog>
  );
}
