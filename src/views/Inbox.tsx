import { useState } from 'react';
import { Dialog } from '../Dialog';
import { live } from '../model';
import { useStore } from '../store';
import { allowed } from '../sync';
import { Empty, Fab } from '../ui';

const when = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

export function Inbox() {
  const { state, put, remove, cfg } = useStore();
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const can = allowed(cfg, 'inbox');
  const msgs = live(state.inbox).sort((a, b) => b.at - a.at);
  const shown = openId ? state.inbox[openId] : undefined;
  const view = (id: string) => { setOpenId(id); if (can.edit && !state.inbox[id].read) put('inbox', { id, read: true }); };
  const closeAdd = () => { setAdding(false); setTitle(''); setBody(''); };
  const add = () => { if (title.trim()) put('inbox', { title: title.trim(), body: body.trim(), read: false, at: Date.now() }); closeAdd(); };

  return (
    <>
      {!msgs.length && <Empty icon="inbox" title="Inbox is empty" text="Notes sent to this app collect here." />}
      <div className="list">
        {msgs.map((m) => (
          <button className={`item${m.read ? '' : ' unread'}`} key={m.id} onClick={() => view(m.id)}>
            <span className="dot" aria-label={m.read ? undefined : 'Unread'} />
            <span className="item-text"><span className="item-name">{m.title}</span><span className="item-note">{m.body}</span></span>
            <span className="when">{when(m.at)}</span>
          </button>
        ))}
      </div>
      {can.create && <Fab label="New note" onClick={() => setAdding(true)} />}
      <Dialog open={!!shown && !shown.deleted} title={shown?.title ?? ''} onClose={() => setOpenId(null)}
        actions={<>{can.delete && <m-button variant="text" onClick={() => { if (openId) remove('inbox', openId); setOpenId(null); }}>Delete</m-button>}<m-button variant="filled" onClick={() => setOpenId(null)}>Close</m-button></>}>
        <p className="body">{shown?.body}</p>
      </Dialog>
      <Dialog open={adding} title="New note" onClose={closeAdd}
        actions={<><m-button variant="text" onClick={closeAdd}>Cancel</m-button><m-button variant="filled" disabled={!title.trim() || undefined} onClick={add}>Add</m-button></>}>
        <m-textfield label="Title" variant="outlined" value={title} onInput={(e: any) => setTitle(e.target.value)} />
        <m-textfield label="Text" variant="outlined" value={body} onInput={(e: any) => setBody(e.target.value)} />
      </Dialog>
    </>
  );
}
