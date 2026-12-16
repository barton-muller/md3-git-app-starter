import { useEffect, useRef, useState } from 'react';
import { shellVersion, webVersion } from '../about';
import { BRAND } from '../brand';
import { live } from '../model';
import { useStore } from '../store';
import { Section } from '../ui';
import { applyAppearance, CONTRASTS, loadAppearance, MODES, THEMES } from '../theme';
import { useConnect } from './connect/useConnect';
import { ConnectSteps } from './connect/ConnectSteps';
import { useEvent } from './connect/parts';

const cap = (t: string) => t[0]!.toUpperCase() + t.slice(1);

// Theme, light or dark and contrast. Saved on this device (src/theme.ts).
function Appearance() {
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

export function Settings() {
  const { state, clearSamples } = useStore();
  const c = useConnect();
  const [shell, setShell] = useState('...');
  useEffect(() => { void shellVersion().then(setShell); }, []);
  const samples = Object.values(state).flatMap((r) => Object.values(r)).filter((r: any) => r.sample).length;
  const counts = `${live(state.tasks).length} tasks, ${live(state.items).length} items, ${live(state.inbox).length} notes`;

  return (
    <>
      <Section title="Sync"><ConnectSteps c={c} /></Section>
      <Appearance />
      <Section title="Data">
        <p className="line">{counts}.</p>
        {samples > 0 && (
          <>
            <p className="line">{samples} sample records are on this device only and are never written to your repo.</p>
            <m-button variant="outlined" onClick={clearSamples}>Clear sample data</m-button>
          </>
        )}
      </Section>
      <Section title="About">
        <p className="line">{BRAND.name}: {BRAND.tagline}</p>
        <p className="line"><a href={BRAND.repo} target="_blank" rel="noreferrer">Source on GitHub</a></p>
        <p className="line">Web content: {webVersion}</p>
        <p className="line">App shell: {shell}</p>
      </Section>
    </>
  );
}
