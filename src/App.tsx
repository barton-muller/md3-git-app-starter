import { useEffect, useState } from 'react';
import { AppShell, type ShellView } from './AppShell';
import { BRAND } from './brand';
import { icon } from './icons';
import { live } from './model';
import { useStore } from './store';
import { configured } from './sync';
import { Ico } from './ui';
import { Inbox } from './views/Inbox';
import { Items } from './views/Items';
import { Settings } from './views/Settings';
import { Tasks } from './views/Tasks';
import { JoinShareDialog, clearPending, loadPending, parseShareUrl } from './views/gacb/ShareSteps';
import { JoinSpaceDialog, readSpaceJoin } from './views/space/Space';

const IDS = ['tasks', 'items', 'inbox', 'settings'] as const;
type View = (typeof IDS)[number];
const TITLES: Record<View, string> = { tasks: 'Tasks', items: 'Items', inbox: 'Inbox', settings: 'Settings' };
const read = (): View => { const h = location.hash.replace(/^#\/?/, '').split('?')[0] as View; return IDS.includes(h) ? h : 'tasks'; };

// A link someone shared data with: #/join?g=<payload> for a share link, #gabe=<id>.<secret> for an encrypted space.
const readJoin = () => parseShareUrl(location.hash);

export function App() {
  const [view, setView] = useState<View>(read);
  const [join, setJoin] = useState(readJoin);
  const [spaceJoin, setSpaceJoin] = useState(readSpaceJoin);
  const { state, ready, status, undo, redo, canUndo, canRedo, sync, cfg, auth } = useStore();
  useEffect(() => {
    const on = () => { setView(read()); setJoin(readJoin()); setSpaceJoin(readSpaceJoin()); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  // A sign-in that returns to this page rewrites the address without a hashchange: read it again once the start is done.
  useEffect(() => { if (ready) setView(read()); }, [ready]);
  // A join link opened signed-out sends the person to sign in (ShareSteps.tsx's signInFirst), which rewrites
  // the address to #/settings and would otherwise lose it. Resume it once they're back and signed in.
  useEffect(() => {
    if (!ready || !auth) return;
    const pending = loadPending();
    if (pending) setJoin(pending);
  }, [ready, auth]);
  useEffect(() => { document.title = `${TITLES[view]} - ${BRAND.name}`; }, [view]);
  if (!ready) return null;
  const closeJoin = () => { setJoin(null); setSpaceJoin(null); clearPending(); location.hash = '#/tasks'; };

  const unread = live(state.inbox).filter((m) => !m.read).length;
  const views: ShellView[] = [
    { id: 'tasks', label: 'Tasks', icon: icon('checklist') },
    { id: 'items', label: 'Items', icon: icon('category') },
    { id: 'inbox', label: 'Inbox', icon: icon('inbox'), badge: unread },
    { id: 'settings', label: 'Settings', icon: icon('settings'), badge: configured(cfg) ? 0 : 1 },
  ];
  const cloud = { off: ['cloud_off', configured(cfg) ? 'Not synced' : 'Set up sync'], idle: ['cloud_done', 'Synced'], syncing: ['sync', 'Syncing'], error: ['sync_problem', 'Sync failed'] }[status];
  const actions = (
    <>
      <button className={`sync ${status}`} onClick={() => (status === 'off' ? (location.hash = '#/settings') : void sync())} aria-label={`${cloud[1]}. ${status === 'off' ? 'Open settings' : 'Sync now'}`}>
        <Ico n={cloud[0]} />{cloud[1]}
      </button>
      <m-icon-button aria-label="Undo" icon={icon('undo')} disabled={canUndo ? undefined : true} onClick={undo} />
      <m-icon-button aria-label="Redo" icon={icon('redo')} disabled={canRedo ? undefined : true} onClick={redo} />
    </>
  );

  return (
    <AppShell views={views} active={view} onChange={(v) => { setView(v as View); location.hash = `#/${v}`; }} title={TITLES[view]} actions={actions}
      variant={new URLSearchParams(location.search).get('bar') === 'pill' ? 'pill' : 'bar'}>
      {view === 'tasks' && <Tasks />}
      {view === 'items' && <Items />}
      {view === 'inbox' && <Inbox />}
      {view === 'settings' && <Settings />}
      {join && <JoinShareDialog scope={join.scope} refs={join.refs} onClose={closeJoin} />}
      {spaceJoin && <JoinSpaceDialog share={spaceJoin} onClose={closeJoin} />}
    </AppShell>
  );
}
