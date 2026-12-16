import { useState } from 'react';
import { Dialog } from '../Dialog';
import { live } from '../model';
import { useStore } from '../store';
import { Empty, Fab } from '../ui';
import { icon } from '../icons';

export function Tasks() {
  const { state, put, remove, cfg } = useStore();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  // A joined gacb share only grants exactly what its creator checked (src/gacb.ts's KindGrant) — attempting
  // an op it didn't grant always fails server-side with a bare "sync failed", so hide controls the current
  // grant can't back, rather than let someone hit that. No gacb config at all means this is the owner's own
  // repo: everything is allowed.
  const tasksGrant = cfg?.kind === 'gacb' ? cfg.shares.find((s) => s.grant.kind === 'tasks')?.grant : undefined;
  const isGacb = cfg?.kind === 'gacb';
  const canAdd = !isGacb || !!tasksGrant?.create;
  const canDelete = !isGacb || !!tasksGrant?.delete;
  const tasks = live(state.tasks).sort((a, b) => b.updatedAt - a.updatedAt);
  const todo = tasks.filter((t) => !t.done);
  const done = tasks.filter((t) => t.done);
  const close = () => { setOpen(false); setText(''); };
  const add = () => { if (text.trim()) put('tasks', { text: text.trim(), done: false }); close(); };

  const row = (t: (typeof tasks)[number]) => (
    <div className="row" key={t.id}>
      <m-checkbox checked={t.done} onChange={(e: any) => put('tasks', { id: t.id, done: !!e.target.checked })}>{t.text}</m-checkbox>
      {canDelete && <m-icon-button aria-label={`Delete ${t.text}`} icon={icon('delete')} onClick={() => remove('tasks', t.id)} />}
    </div>
  );

  return (
    <>
      {!tasks.length && <Empty icon="checklist" title="No tasks" text={canAdd ? 'Add one with the + button.' : 'Nothing to tick yet.'} />}
      {todo.map(row)}
      {!!done.length && <h3 className="group">Done</h3>}
      {done.map(row)}
      {canAdd && <Fab label="Add task" onClick={() => setOpen(true)} />}
      <Dialog open={open} title="New task" onClose={close}
        actions={<><m-button variant="text" onClick={close}>Cancel</m-button><m-button variant="filled" disabled={!text.trim() || undefined} onClick={add}>Add</m-button></>}>
        <m-textfield label="Task" variant="outlined" value={text} onInput={(e: any) => setText(e.target.value)} onKeyDown={(e: any) => e.key === 'Enter' && add()} />
      </Dialog>
    </>
  );
}
