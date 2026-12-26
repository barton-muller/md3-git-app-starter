import { live } from '../model';
import { useStore } from '../store';
import { Section } from '../ui';
import { useConnect } from './connect/useConnect';
import { ConnectSteps } from './connect/ConnectSteps';
import { About } from './settings/About';
import { Appearance } from './settings/Appearance';
import { ShareCard } from './gacb/ShareSteps';
import { SpaceCard } from './space/Space';

export function Settings() {
  const { state, cfg, clearSamples } = useStore();
  const c = useConnect();
  const samples = Object.values(state).flatMap((r) => Object.values(r)).filter((r: any) => r.sample).length;
  const counts = `${live(state.tasks).length} tasks, ${live(state.items).length} items, ${live(state.inbox).length} notes`;

  return (
    <>
      <Section title="Sync"><ConnectSteps c={c} /></Section>
      {!cfg?.kind && cfg?.provider && <Section title="Share a list"><ShareCard /></Section>}
      {!cfg?.kind && <Section title="Encrypted shared space"><SpaceCard /></Section>}
      <Appearance />
      <Section title="Data">
        <p className="line">{counts}.</p>
        {samples > 0 && (
          <>
            <p className="line">{samples} sample records are on this device only and are never written to a repo.</p>
            <m-button variant="outlined" onClick={clearSamples}>Clear sample data</m-button>
          </>
        )}
      </Section>
      <About />
    </>
  );
}
