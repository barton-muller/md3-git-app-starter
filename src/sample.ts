import { emptyState, type State } from './model.ts';

const T0 = Date.UTC(2026, 11, 1);
const at = (h: number) => T0 + h * 3600_000;

// Test data a new install starts with. It carries `sample: true`, so it is never written to the repo.
export function sampleState(): State {
  const s = emptyState();
  const task = (n: number, text: string, done = false) => { s.tasks[`s-t${n}`] = { id: `s-t${n}`, text, done, updatedAt: at(n), sample: true }; };
  task(1, 'Pick a theme colour in brand.ts');
  task(2, 'Connect a repo in Settings');
  task(3, 'Add your first real task with the + button');
  task(4, 'Read the README', true);
  task(5, 'Replace the sample views with your own');
  const item = (n: number, name: string, note: string, icon: string) => { s.items[`s-i${n}`] = { id: `s-i${n}`, name, note, icon, updatedAt: at(n), sample: true }; };
  item(1, 'Passport', 'Valid until 2031', 'work');
  item(2, 'Train pass', 'Zone 1 to 4', 'flight');
  item(3, 'Groceries', 'Milk, rice, tea', 'shopping_cart');
  item(4, 'Gym bag', 'Shoes, towel, bottle', 'fitness_center');
  item(5, 'Book club', 'Next meeting Thursday', 'book');
  const msg = (n: number, title: string, body: string, read: boolean) => { s.inbox[`s-m${n}`] = { id: `s-m${n}`, title, body, read, at: at(n * 24), updatedAt: at(n * 24), sample: true }; };
  msg(1, 'Welcome', 'This is sample data. It stays on this device and is never written to your repo.', false);
  msg(2, 'Your data is yours', 'Once you connect a repo, tasks, items and inbox notes sync to it as plain JSON files.', false);
  msg(3, 'Edit with an AI agent', 'The files are plain JSON. See README.md in your data folder for the rules.', true);
  msg(4, 'Offline first', 'Everything works without a connection and syncs when you are back online.', true);
  return s;
}
