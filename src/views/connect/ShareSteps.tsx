// Mode 2 proof: an owner shares their tasks.json tick-only with one other person, via git-as-backend-central
// (gacb). Two flows live here:
//   - ShareCard: the owner's "Share this list" card in Settings (create a link, show it once).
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
import { createTickOnlyShare, GACB_ENDPOINT } from '../../gacb';
import { configured, type GacbConfig } from '../../sync';
import { useStore } from '../../store';
import { Step } from './ConnectSteps';
import { Ico } from '../../ui';

function shareUrl(shareId: string, secret: string): string {
  const u = new URL(location.href);
  u.hash = `#/join?share=${encodeURIComponent(shareId)}&secret=${encodeURIComponent(secret)}`;
  return u.toString();
}

// Owner side: appears in Settings once signed in to a real repo (not a gacb share itself — you can't
// re-share a share in this demo). Creates a tick-only link for tasks.json and shows it once.
export function ShareCard() {
  const { cfg, auth } = useStore();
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
      const { shareId, secret } = await createTickOnlyShare(`${server}/${cfg.repo}`, token, auth.login || auth.provider);
      setLink(shareUrl(shareId, secret));
    } catch (e: any) { setErr(e.message ?? String(e)); }
    setBusy(false);
  };
  const copy = async () => { await navigator.clipboard.writeText(link); setCopied(true); };
  return (
    <>
      <p className="line">Let one other person tick off tasks in this list, without giving them your repo access. They sign in with their own account; you can revoke the link any time.</p>
      {!link && <m-button variant="outlined" disabled={busy || undefined} onClick={() => void create()}>{busy ? 'Creating link...' : 'Share this list'}</m-button>}
      {link && (
        <div className="acct">
          <span className="avatar"><Ico n="link" /></span>
          <span className="item-text"><span className="item-name">Tick-only link ready</span><span className="item-note">Send it to the person you're sharing with. It only works once for them to join.</span></span>
          <m-icon-button aria-label="Copy link" icon={copied ? 'check' : 'content_copy'} onClick={() => void copy()} />
        </div>
      )}
      {err && <p className="line err">{err}</p>}
    </>
  );
}

// Invitee side, once joined: Settings shows this instead of account/repo steps, since there is neither to choose.
export function SharedListStep() {
  const { setCfg } = useStore();
  return (
    <ol className="steps">
      <Step n={1} title="Shared list" done body={<p className="line">You're ticking off someone else's list. You can only tick or untick tasks — nothing else about their list can change from here.</p>} />
      <Step n={2} title="Leave" done={false} body={<m-button variant="outlined" onClick={() => setCfg(null)}>Stop following this list</m-button>} />
    </ol>
  );
}

// Invitee side, first open of a link: #/join?share=...&secret=.... Shown as a dialog over whatever view
// is active. Needs the invitee's own sign-in first, since gacb verifies identity against the host itself.
export function JoinShareDialog({ shareId, secret, onClose }: { shareId: string; secret: string; onClose: () => void }) {
  const { auth, setCfg } = useStore();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const join = async () => {
    if (!auth) return;
    setBusy(true); setErr('');
    try {
      const cfg: GacbConfig = { kind: 'gacb', shareId, secret, provider: auth.provider };
      // storeFor's own join-on-first-proxy-call does the real verification; this call just confirms the
      // link works before saving it, so a bad link doesn't silently sit in Settings.
      await fetch(`${GACB_ENDPOINT}/shares/${shareId}/join`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret, token: await freshAccess(auth.provider) }),
      }).then(async (r) => { if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'Could not join this link.'); });
      setCfg(cfg);
      onClose();
    } catch (e: any) { setErr(e.message ?? String(e)); }
    setBusy(false);
  };
  return (
    <Dialog open title="Join shared list" onClose={onClose}
      actions={<><m-button variant="text" onClick={onClose}>Cancel</m-button>
        {auth ? <m-button variant="filled" disabled={busy || undefined} onClick={() => void join()}>{busy ? 'Joining...' : 'Join'}</m-button> : null}</>}>
      {!auth && <p className="line">Sign in first (Settings), then open this link again.</p>}
      {auth && <p className="line">Join as {auth.login || auth.provider}? You'll be able to tick and untick tasks on someone else's list.</p>}
      {err && <p className="line err">{err}</p>}
    </Dialog>
  );
}
