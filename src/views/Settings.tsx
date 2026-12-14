import { BRAND } from '../brand';
import { live } from '../model';
import { useStore } from '../store';
import { Section } from '../ui';
import { useConnect } from './connect/useConnect';
import { VariantA } from './connect/VariantA';
import { VariantB } from './connect/VariantB';
import { VariantC } from './connect/VariantC';

export function Settings() {
  const { state, clearSamples } = useStore();
  const c = useConnect();
  const samples = Object.values(state).flatMap((r) => Object.values(r)).filter((r: any) => r.sample).length;
  const counts = `${live(state.tasks).length} tasks, ${live(state.items).length} items, ${live(state.inbox).length} notes`;

  return (
    <>
      <p className="line">Three ways to connect, for comparison. They share one state: choosing a repo in one shows in all.</p>
      <Section title="A: account, repo select, split button"><VariantA c={c} /></Section>
      <Section title="B: steps"><VariantB c={c} /></Section>
      <Section title="C: row that opens a dialog"><VariantC c={c} /></Section>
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
        <p className="line"><a href={BRAND.repo} target="_blank" rel="noreferrer">Source on GitHub</a> - build {__BUILD__}</p>
      </Section>
    </>
  );
}
