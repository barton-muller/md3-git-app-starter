import { useState } from 'react';
import { Dialog } from '../Dialog';
import { ITEM_ICONS, icon } from '../icons';
import { live } from '../model';
import { useStore } from '../store';
import { allowed } from '../sync';
import { Empty, Fab } from '../ui';

interface Draft { id?: string; name: string; note: string; icon: string }
const blank: Draft = { name: '', note: '', icon: 'star' };

export function Items() {
  const { state, put, remove, cfg } = useStore();
  const [draft, setDraft] = useState<Draft | null>(null);
  const can = allowed(cfg, 'items');
  const items = live(state.items).sort((a, b) => a.name.localeCompare(b.name));
  const close = () => setDraft(null);
  const save = () => { if (draft?.name.trim()) put('items', { ...draft, name: draft.name.trim() }); close(); };
  const del = () => { if (draft?.id) remove('items', draft.id); close(); };
  const set = (patch: Partial<Draft>) => setDraft((d) => d && { ...d, ...patch });

  return (
    <>
      {!items.length && <Empty icon="category" title="No items" text={can.create ? 'Add one with the + button.' : 'Nothing shared yet.'} />}
      <div className="list">
        {items.map((i) => (
          <button className="item" key={i.id} onClick={() => can.edit && setDraft({ id: i.id, name: i.name, note: i.note, icon: i.icon })} disabled={!can.edit || undefined}>
            <span className="item-icon" dangerouslySetInnerHTML={{ __html: icon(i.icon) }} />
            <span className="item-text"><span className="item-name">{i.name}</span>{i.note && <span className="item-note">{i.note}</span>}</span>
          </button>
        ))}
      </div>
      {can.create && <Fab label="Add item" onClick={() => setDraft(blank)} />}
      <Dialog open={!!draft} title={draft?.id ? 'Edit item' : 'New item'} onClose={close}
        actions={<>{draft?.id && can.delete && <m-button variant="text" onClick={del}>Delete</m-button>}<m-button variant="text" onClick={close}>Cancel</m-button><m-button variant="filled" disabled={!draft?.name.trim() || undefined} onClick={save}>Save</m-button></>}>
        <m-textfield label="Name" variant="outlined" value={draft?.name ?? ''} onInput={(e: any) => set({ name: e.target.value })} />
        <m-textfield label="Note" variant="outlined" value={draft?.note ?? ''} onInput={(e: any) => set({ note: e.target.value })} />
        <div className="picker" role="radiogroup" aria-label="Icon">
          {ITEM_ICONS.map((n) => (
            <button key={n} type="button" role="radio" aria-checked={draft?.icon === n} aria-label={n.replace('_', ' ')} className="pick" onClick={() => set({ icon: n })} dangerouslySetInnerHTML={{ __html: icon(n) }} />
          ))}
        </div>
      </Dialog>
    </>
  );
}
