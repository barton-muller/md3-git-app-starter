import type { Kind } from './model.ts';

// What gacb sharing (src/gacb.ts, src/views/gacb/) needs to know about this app's data. App-owned: edit it when you change the kinds in model.ts.
// label: shown in the share dialog. tick: the boolean field a share may flip without edit rights (omit when there is none).
// fields: the fields of a record, so a share that may create records can only write those.
export interface KindInfo { label: string; tick?: string; fields: { field: string; valueType: 'boolean' | 'string' }[] }

export const GACB_KINDS: Record<Kind, KindInfo> = {
  tasks: { label: 'Tasks', tick: 'done', fields: [{ field: 'text', valueType: 'string' }, { field: 'done', valueType: 'boolean' }] },
  items: { label: 'Items', fields: [{ field: 'name', valueType: 'string' }, { field: 'note', valueType: 'string' }, { field: 'icon', valueType: 'string' }] },
  inbox: { label: 'Inbox', fields: [{ field: 'title', valueType: 'string' }, { field: 'body', valueType: 'string' }, { field: 'read', valueType: 'boolean' }] },
};
