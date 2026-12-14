import { useRef, useState } from 'react';
import { icon } from '../../icons';
import { useStore } from '../../store';
import { Account, NewRepoDialog, SignedOut, SyncButton, addExisting, useChoose, useEvent, useSyncLine } from './parts';
import type { Connect } from './useConnect';

// A: account row, then one repo row (select + sync icon), then a split button: New repo, with Add existing in its menu.
export function VariantA({ c }: { c: Connect }) {
  const { cfg } = useStore();
  const choose = useChoose(c);
  const line = useSyncLine();
  const [adding, setAdding] = useState(false);
  const sel = useRef<any>(null);
  const split = useRef<any>(null);
  useEvent(sel, 'change', (e) => {
    const r = c.state.repos.find((x) => x.full === e.target.value);
    if (r) choose(r);
  });
  useEvent(split, 'click', () => setAdding(true));
  useEvent(split, 'select', (e) => { if (e.detail?.value === 'existing') addExisting(c); });
  if (c.state.phase === 'loading') return <p className="line">Checking sign-in...</p>;
  if (c.state.phase === 'signed-out') return <SignedOut c={c} />;
  const repos = c.state.repos;
  const current = cfg?.repo ?? '';
  const list = current && !repos.some((r) => r.full === current) ? [...repos.map((r) => r.full), current] : repos.map((r) => r.full);
  return (
    <>
      <Account c={c} />
      <div className="repo-row">
        <m-select key={list.join()} ref={sel} variant="outlined" label="Repository" value={current} error={!current || undefined}
          supporting-text={c.state.busy === 'repos' ? 'Loading repos...' : line.text}>
          {list.map((f) => <m-select-option key={f} value={f}>{f}</m-select-option>)}
        </m-select>
        <SyncButton />
      </div>
      <m-split-button ref={split} variant={current ? 'tonal' : 'filled'} label="New repo" icon={icon('add')}>
        {c.state.installUrl && <m-menu-item value="existing" icon={icon('folder_open')}>Add existing</m-menu-item>}
      </m-split-button>
      {c.state.error && !adding && <p className="line err">{c.state.error}</p>}
      <NewRepoDialog c={c} open={adding} onClose={() => setAdding(false)} />
    </>
  );
}
