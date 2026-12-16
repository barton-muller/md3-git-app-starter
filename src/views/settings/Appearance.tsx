import { useRef, useState } from 'react';
import { applyAppearance, CONTRASTS, loadAppearance, MODES, THEMES } from '../../theme';
import { Section } from '../../ui';
import { useEvent } from '../connect/parts';

const cap = (t: string) => t[0]!.toUpperCase() + t.slice(1);

// Theme, light or dark and contrast. Saved on this device (src/theme.ts).
export function Appearance() {
  const [a, setA] = useState(loadAppearance);
  const theme = useRef<any>(null), mode = useRef<any>(null), contrast = useRef<any>(null);
  const set = (next: Partial<typeof a>) => { const n = { ...a, ...next }; setA(n); void applyAppearance(n, true); };
  useEvent(theme, 'change', (e) => set({ theme: e.target.value }));
  useEvent(mode, 'change', (e) => set({ mode: e.target.value }));
  useEvent(contrast, 'change', (e) => set({ contrast: e.target.value }));
  return (
    <Section title="Appearance">
      <m-select ref={theme} label="Theme" value={a.theme}>
        {Object.keys(THEMES).map((t) => <m-select-option key={t} value={t}>{cap(t)}</m-select-option>)}
      </m-select>
      <p className="line sub">Light or dark</p>
      <m-radios ref={mode} value={a.mode}>{MODES.map((m) => <m-radio key={m} value={m}>{cap(m)}</m-radio>)}</m-radios>
      <p className="line sub">Contrast</p>
      <m-radios ref={contrast} value={a.contrast}>{CONTRASTS.map((m) => <m-radio key={m} value={m}>{cap(m)}</m-radio>)}</m-radios>
    </Section>
  );
}
