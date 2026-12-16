// Mode 2 proof: an owner shares their tasks.json tick-only with one other person, via git-as-backend-central
// (gacb). Two flows live here:
//   - ShareCard: the owner's "Share this list" card in Settings (choose a scope, create a link, show it).
//   - SharedListStep: what Settings shows once this device is running on a joined share, instead of the
//     normal account/repo/sync steps (there is no account or repo of our own to choose).
//   - JoinShareDialog: the invitee's path when `#/join?share=...&secret=...` is opened on a fresh device.
// Scope note: the owner's own device keeps syncing direct to their repo (unchanged), not through gacb —
// the design doc's "single token refresher" rule (appdev/projects/gacb-design.md) matters once gacb and
// the owner's own device could race to refresh the same token; with one owner device that race can't
// happen yet, so this demo defers it rather than building the owner-side proxy session too.
import { useState } from 'react';
import { Dialog } from '../../Dialog';
import { freshAccess } from '../../auth';
import { icon } from '../../icons';
import { createTickOnlyShare, GACB_ENDPOINT, type ShareScope } from '../../gacb';
import { configured, type GacbConfig } from '../../sync';
import { useStore } from '../../store';
import { Step } from './ConnectSteps';

function shareUrl(shareId: string, secret: string, scope: ShareScope): string {
  const u = new URL(location.href);
  u.hash = `#/join?share=${encodeURIComponent(shareId)}&secret=${encodeURIComponent(secret)}&scope=${scope}`;
  return u.toString();
}

// A join link opened while signed out can't be finished until sign-in returns — and signing in rewrites
// the address to #/settings (auth.ts's cleanUrl), which would otherwise lose the pending share entirely.
// Kept outside the URL so it survives that rewrite; cleared once joined or cancelled.
const PENDING_KEY = 'gacb-pending-join';
interface PendingJoin { shareId: string; secret: string; scope: ShareScope }
const savePending = (p: PendingJoin) => { try { localStorage.setItem(PENDING_KEY, JSON.stringify(p)); } catch { /* ignore */ } };
const loadPending = (): PendingJoin | null => { try { const v = localStorage.getItem(PENDING_KEY); return v ? JSON.parse(v) : null; } catch { return null; } };
const clearPending = () => { try { localStorage.removeItem(PENDING_KEY); } catch { /* ignore */ } };

// Owner side: appears in Settings once signed in to a real repo (not a gacb share itself — you can't
// re-share a share in this demo). Pick a scope, create a tick-only link for tasks.json, show it to copy.
export function ShareCard() {
  const { cfg, auth } = useStore();
  const [scope, setScope] = useState<ShareScope>('verified');
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  if (!configured(cfg) || cfg.kind === 'gacb' || !cfg.provider || !auth) return null;
  const create = async () => {
    setBusy(true); setErr(''); setCopied(false);
    try {
      const token = await freshAccess(cfg.provider!);
      if (!token) throw new Error('Sign-in expired. Sign in again above.');
      const server = cfg.server ?? 'https://github.com';
      const { shareId, secret } = await createTickOnlyShare(`${server}/${cfg.repo}`, token, auth.login || auth.provider, scope);
      setLink(shareUrl(shareId, secret, scope));
    } catch (e: any) { setErr(e.message ?? String(e)); }
    setBusy(false);
  };
  const copy = async () => { await navigator.clipboard.writeText(link); setCopied(true); };
  const share = async () => {
    try { await navigator.share({ url: link, title: 'Shared list' }); }
    catch { /* user cancelled the share sheet, or it's unavailable — copy button still works */ }
  };
  return (
    <>
      <p className="line">Let one other person tick off tasks in this list, without giving them your repo access. You can revoke the link any time.</p>
      {!link && (
        <>
          <m-radios value={scope} onChange={(e: any) => setScope(e.target.value)}>
            <m-radio value="verified">They sign in with their own account</m-radio>
            <m-radio value="anyone">Anyone with the link (no sign-in, not verified)</m-radio>
          </m-radios>
          <m-button variant="outlined" disabled={busy || undefined} onClick={() => void create()}>{busy ? 'Creating link...' : 'Share this list'}</m-button>
        </>
      )}
      {link && (
        <div className="share-link">
          <m-icon-button aria-label="Copy link" icon={icon(copied ? 'check' : 'content_copy')} onClick={() => void copy()} />
          {typeof navigator.share === 'function' && (
            <m-icon-button aria-label="Share link" icon={icon('share')} onClick={() => void share()} />
          )}
        </div>
      )}
      {err && <p className="line err">{err}</p>}
    </>
  );
}

// Invitee side, once joined: Settings shows this instead of account/repo steps, since there is neither to choose.
export function SharedListStep() {
  const { cfg, setCfg, status, message } = useStore();
  const name = cfg?.kind === 'gacb' ? cfg.callerId : undefined;
  return (
    <ol className="steps">
      <Step n={1} title="Shared list" done body={
        <p className="line">You're ticking off someone else's list{name ? ` as ${name}` : ''}. You can only tick or untick tasks — nothing else about their list can change from here.</p>
      } />
      {status === 'error' && <Step n={2} title="Sync" done={false} body={<p className="line err">Sync failed: {message}</p>} />}
      <Step n={status === 'error' ? 3 : 2} title="Leave" done={false} body={<m-button variant="outlined" onClick={() => setCfg(null)}>Stop following this list</m-button>} />
    </ol>
  );
}

// Invitee side, first open of a link: #/join?share=...&secret=...&scope=.... Shown as a dialog over
// whatever view is active. A 'verified' share needs the invitee's own sign-in first — if they're signed
// out, the link is kept pending (see savePending above) and they're sent to sign in rather than dead-ended.
// An 'anyone' share needs only a name they choose themselves (self-asserted, not checked).
export function JoinShareDialog({ shareId, secret, scope, onClose }: { shareId: string; secret: string; scope: ShareScope; onClose: () => void }) {
  const { auth, setCfg } = useStore();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  // Not onClose(): that also clears the pending join and resets the hash to #/tasks (its normal
  // cancel/done behavior), which would erase the very thing we're about to save and fight the redirect below.
  const signInFirst = () => { savePending({ shareId, secret, scope }); location.hash = '#/settings'; };

  const joinVerified = async () => {
    if (!auth) return;
    setBusy(true); setErr('');
    try {
      const cfg: GacbConfig = { kind: 'gacb', shareId, secret, provider: auth.provider };
      // storeFor's own join-on-first-proxy-call does the real verification; this call just confirms the
      // link works before saving it, so a bad link doesn't silently sit in Settings.
      const token = await freshAccess(auth.provider);
      await fetch(`${GACB_ENDPOINT}/shares/${shareId}/join`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret, token }),
      }).then(async (r) => { if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'Could not join this link.'); });
      clearPending();
      setCfg(cfg);
      onClose();
    } catch (e: any) { setErr(e.message ?? String(e)); }
    setBusy(false);
  };

  const joinAnyone = async () => {
    if (!name.trim()) return;
    setBusy(true); setErr('');
    try {
      const callerId = name.trim();
      const cfg: GacbConfig = { kind: 'gacb', shareId, secret, callerId };
      await fetch(`${GACB_ENDPOINT}/shares/${shareId}/join`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret, callerId }),
      }).then(async (r) => { if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'Could not join this link.'); });
      clearPending();
      setCfg(cfg);
      onClose();
    } catch (e: any) { setErr(e.message ?? String(e)); }
    setBusy(false);
  };

  const needsSignIn = scope === 'verified' && !auth;
  const canJoin = scope === 'verified' ? !!auth : !!name.trim();
  return (
    <Dialog open title="Join shared list" onClose={onClose}
      actions={<>
        <m-button variant="text" onClick={onClose}>Cancel</m-button>
        {needsSignIn
          ? <m-button variant="filled" onClick={signInFirst}>Sign in</m-button>
          : <m-button variant="filled" disabled={busy || !canJoin || undefined} onClick={() => void (scope === 'verified' ? joinVerified() : joinAnyone())}>{busy ? 'Joining...' : 'Join'}</m-button>}
      </>}>
      {needsSignIn && <p className="line">This link needs you to sign in first, so the owner knows who's ticking their tasks. We'll bring you right back here.</p>}
      {scope === 'verified' && auth && <p className="line">Join as {auth.login || auth.provider}? You'll be able to tick and untick tasks on someone else's list.</p>}
      {scope === 'anyone' && (
        <>
          <p className="line">Pick a name. Anyone with this link can tick tasks as any name — it's not checked.</p>
          <m-textfield label="Your name" variant="outlined" value={name} onInput={(e: any) => setName(e.target.value)} onKeyDown={(e: any) => e.key === 'Enter' && canJoin && void joinAnyone()} />
        </>
      )}
      {err && <p className="line err">{err}</p>}
    </Dialog>
  );
}

export { loadPending, clearPending, type PendingJoin };
