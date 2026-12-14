import { useRef, useState } from 'react';
import { icon } from '../../icons';
import { Ico } from '../../ui';
import { useStore } from '../../store';
import { configured } from '../../sync';
import { Dialog } from '../../Dialog';
import { Account, NewRepoDialog, SignedOut, SyncButton, addExisting, useChoose, useEvent, useSyncLine } from './parts';
import type { Connect } from './useConnect';

// C: one compact row (repo name + sync icon). Tapping it opens a dialog with the account, the repo list and the new/add actions.
export function VariantC({ c }: { c: Connect }) {
  const { cfg } = useStore();
  const choose = useChoose(c);
  const line = useSyncLine();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const list = useRef<any>(null);
  useEvent(list, 'change', (e) => {
    const r = c.state.repos.find((x) => x.full === e.target.value);
    if (r) { choose(r); setOpen(false); }
  });
  const ok = configured(cfg);
  return (
    <>
      <div className="repo-row">
        <button className={`repochip${ok ? '' : ' need'}`} onClick={() => setOpen(true)} aria-label="Choose repository">
          <Ico n="folder" />
          <span className="item-text"><span className="item-name">{ok ? cfg!.repo : 'Choose a repo'}</span><span className="item-note">{line.text}</span></span>
          <Ico n="arrow_drop_down" />
        </button>
        <SyncButton />
      </div>
      <Dialog open={open} title="Repository" onClose={() => setOpen(false)}
        actions={<><m-button variant="text" icon={icon('add')} onClick={() => { setOpen(false); setAdding(true); }} disabled={c.state.phase !== 'signed-in' || undefined}>New</m-button>{c.state.installUrl && <m-button variant="text" icon={icon('folder_open')} onClick={() => addExisting(c)}>Add existing</m-button>}<m-button variant="filled" onClick={() => setOpen(false)}>Done</m-button></>}>
        {c.state.phase === 'signed-in' ? (
          <>
            <Account c={c} />
            <m-list ref={list} selection="single" value={cfg?.repo ?? ''} key={`${c.state.repos.length}${cfg?.repo}`}>
              {c.state.repos.map((r) => <m-list-item key={r.id} value={r.full} selected={r.full === cfg?.repo || undefined}>{r.full}</m-list-item>)}
            </m-list>
          </>
        ) : <SignedOut c={c} />}
      </Dialog>
      <NewRepoDialog c={c} open={adding} onClose={() => setAdding(false)} />
    </>
  );
}
