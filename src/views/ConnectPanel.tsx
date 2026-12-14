import { useEffect, useRef } from 'react';
import { createConnect, type ConnectUi, type RepoChoice } from 'git-as-backend/connect-ui';
import { authApi, rememberReturn } from '../auth';
import { BRAND } from '../brand';

interface Props {
  onChoose: (repo: RepoChoice) => void;
  onToken: (v: { url: string; token: string; branch: string }) => Promise<void>;
  onSignOut: () => void;
}

// The shared connect step from git-as-backend: checking sign-in, the buttons, the repo choice and the spinners.
export function ConnectPanel({ onChoose, onToken, onSignOut }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const cb = useRef({ onChoose, onToken, onSignOut });
  cb.current = { onChoose, onToken, onSignOut };
  useEffect(() => {
    const c: ConnectUi = createConnect({
      auth: authApi,
      onChoose: (r) => cb.current.onChoose(r),
      onSignOut: () => cb.current.onSignOut(),
      onInstall: rememberReturn,
      onToken: (v) => { c.signIn.setError(''); cb.current.onToken(v).catch((e: Error) => c.signIn.setError(e.message)); },
      tokenHelpUrl: BRAND.tokenGuide,
    });
    host.current!.append(c.el);
    void c.refresh();
    return () => c.destroy();
  }, []);
  return <div ref={host} />;
}
