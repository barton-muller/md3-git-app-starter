// The git-as-backend-central relay used by plain sharing (gacb.ts) and shared spaces (space.ts). On its own so vite.config.ts can put it in the page's security policy.
export const GACB_ENDPOINT = (import.meta.env?.VITE_GACB_ENDPOINT as string | undefined) || 'https://git-as-backend-central.barton-fna.workers.dev';
