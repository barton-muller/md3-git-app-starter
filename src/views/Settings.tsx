import { loadAuth } from '../auth';
import { BRAND } from '../brand';
import { live } from '../model';
import { useStore } from '../store';
import { configured, connectWithToken } from '../sync';
import { Section } from '../ui';
import { ConnectPanel } from './ConnectPanel';

const ago = (t: number | null) => (t ? new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'never');

export function Settings() {
  const { cfg, setCfg, refreshAuth, status, message, lastSynced, sync, state, clearSamples } = useStore();
  const samples = Object.values(state).flatMap((r) => Object.values(r)).filter((r: any) => r.sample).length;
  const counts = `${live(state.tasks).length} tasks, ${live(state.items).length} items, ${live(state.inbox).length} notes`;

  return (
    <>
      <Section title="Sync">
        {configured(cfg) ? (
          <>
            <p className="line">Connected to <strong>{cfg.repo}</strong> on branch {cfg.branch}. Data goes to the <code>{BRAND.folder}</code> folder.</p>
            <p className={`line${status === 'error' ? ' err' : ''}`}>
              {status === 'syncing' ? 'Syncing...' : status === 'error' ? `Sync failed: ${message}` : `Last synced ${ago(lastSynced)}.`}
            </p>
            <div className="actions-row">
              <m-button variant="filled" onClick={() => void sync()}>Sync now</m-button>
              <m-button variant="outlined" onClick={() => setCfg(null)}>Change repo</m-button>
            </div>
          </>
        ) : (
          <ConnectPanel
            onChoose={(r) => setCfg({ repo: r.full, branch: r.branch, provider: r.provider })}
            onToken={async (v) => setCfg(await connectWithToken(v.url, v.token, v.branch))}
            onSignOut={() => { setCfg(null); void refreshAuth(); void loadAuth(); }}
          />
        )}
      </Section>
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
