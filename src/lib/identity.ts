import { ApiError } from './api';

export type Provider = 'google' | 'apple';
export const names = { google: 'Google', apple: 'Apple' };
export const base = '/api/v2/auth';
export type Visitor = { email: string; name?: string; provider?: Provider; linked?: boolean };
export type Session = { account_id: string; email: string; provider: Provider; linked: boolean };
export type Pending = {
  email: string;
  provider: Provider;
  methods: (Provider | 'nct')[];
  actions: string[];
  message: string;
};

async function web<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(base + path, { credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(8000), ...init });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ApiError(response.status, body.detail || 'identity_unavailable');
  }
  if (response.status === 204) return undefined as T;
  if (!response.headers.get('content-type')?.includes('application/json')) throw new ApiError(503, 'identity_unavailable');
  return response.json();
}

// The page shell and the OAuth callback mount together. Share only the in-flight
// request, never cache an authenticated result across logout or account changes.
let loadingSession: Promise<Session> | undefined;
function session() {
  if (!loadingSession) {
    loadingSession = web<Session>('/session').finally(() => { loadingSession = undefined; });
  }
  return loadingSession;
}

export const identity = {
  providers: async () => {
    const { providers } = await web<{ providers: Provider[] }>('/providers');
    return (['google', 'apple'] as const).filter(p => providers.includes(p));
  },
  session,
  pending: () => web<Pending>('/pending'),
  link: (bearer?: string) => web<void>('/link', {
    method: 'POST', headers: bearer ? { Authorization: 'Bearer ' + bearer } : {},
  }),
  logout: () => web<void>('/logout', { method: 'POST' }),
};

export const visitor = (s: Session): Visitor => ({
  email: s.email, name: s.email.split('@')[0], provider: s.provider, linked: s.linked,
});

export function safeReturn(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value, window.location.origin);
    const allowed = [window.location.origin];
    if (import.meta.env.MODE !== 'staging') {
      allowed.push('https://studio.nctrobotic.com', 'https://admin.nctrobotic.com',
        'https://school.nctrobotic.com', 'https://shop.nctrobotic.com');
    }
    if (url.username || url.password || !allowed.includes(url.origin)) return null;
    if (url.origin === window.location.origin && /^\/(login|api)(\/|$)/.test(url.pathname)) return null;
    return url.href;
  } catch {
    return null;
  }
}

const key = 'nct.login.return';
export function rememberReturn(target: string | null) {
  try {
    if (target) sessionStorage.setItem(key, target);
    else sessionStorage.removeItem(key);
  } catch { /* No browser storage. Continue on this site. */ }
}

export function savedReturn() {
  try { return safeReturn(sessionStorage.getItem(key)); }
  catch { return null; }
}

export function finishLogin(target: string | null) {
  rememberReturn(null);
  window.location.replace(safeReturn(target) || '/');
}
