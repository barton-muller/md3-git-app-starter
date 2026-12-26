import { useState } from 'react';
import { Dialog } from '../Dialog';
import { live } from '../model';
import { useStore } from '../store';
import { allowed } from '../sync';
import { Empty, Fab } from '../ui';
import { icon } from '../icons';

export function Tasks() {
  const { state, put, remove, cfg } = useStore();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const can = allowed(cfg, 'tasks');
  const tasks = live(state.tasks).sort((a, b) => b.updatedAt - a.updatedAt);
  const todo = tasks.filter((t) => !t.done);
  const done = tasks.filter((t) => t.done);
  const close = () => { setOpen(false); setText(''); };
  const add = () => { if (text.trim()) put('tasks', { text: text.trim(), done: false }); close(); };

  const row = (t: (typeof tasks)[number]) => (
    <div className="row" key={t.id}>
      <m-checkbox checked={t.done} disabled={!can.tick || undefined} onChange={(e: any) => put('tasks', { id: t.id, done: !!e.target.checked })}>{t.text}</m-checkbox>
      {can.delete && <m-icon-button aria-label={`Delete ${t.text}`} icon={icon('delete')} onClick={() => remove('tasks', t.id)} />}
    </div>
  );

  return (
    <>
      {!tasks.length && <Empty icon="checklist" title="No tasks" text={can.create ? 'Add one with the + button.' : 'Nothing to tick yet.'} />}
      {todo.map(row)}
      {!!done.length && <h3 className="group">Done</h3>}
      {done.map(row)}
      {can.create && <Fab label="Add task" onClick={() => setOpen(true)} />}
      <Dialog open={open} title="New task" onClose={close}
        actions={<><m-button variant="text" onClick={close}>Cancel</m-button><m-button variant="filled" disabled={!text.trim() || undefined} onClick={add}>Add</m-button></>}>
        <m-textfield label="Task" variant="outlined" value={text} onInput={(e: any) => setText(e.target.value)} onKeyDown={(e: any) => e.key === 'Enter' && add()} />
      </Dialog>
    </>
  );
}
