import type { Env } from './types.ts';
export type ChallengeResult = { ok: true; fingerprint: string } | { ok: false; status: 403 | 503 };

// Only loopback development may bypass challenges. No bypass flag exists for staging/production.
export async function verifyChallenge(request: Request, env: Env, fetcher: typeof fetch = fetch, now = Date.now(), action: 'feedback' | 'demo-login' = 'feedback'): Promise<ChallengeResult> {
  const requestUrl = new URL(request.url);
  if (env.ENVIRONMENT === 'local' && ['localhost', '127.0.0.1', '[::1]'].includes(requestUrl.hostname)) return { ok: true, fingerprint: '' };
  if (!env.TURNSTILE_SECRET_KEY || !env.TURNSTILE_HOSTNAME ||
      (env.ENVIRONMENT === 'production' && /^[123]x0000000000000000000000000000000/.test(env.TURNSTILE_SECRET_KEY))) return { ok: false, status: 503 };
  const token = request.headers.get('X-Turnstile-Token');
  if (!token || token.length > 2048) return { ok: false, status: 403 };
  try {
    const response = await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: env.TURNSTILE_SECRET_KEY, response: token }),
    });
    if (!response.ok) return { ok: false, status: 503 };
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object') return { ok: false, status: 503 };
    const result = data as Record<string, unknown>;
    const timestamp = typeof result.challenge_ts === 'string' ? Date.parse(result.challenge_ts) : NaN;
    if (result.success !== true || result.hostname !== env.TURNSTILE_HOSTNAME || result.action !== action ||
        !Number.isFinite(timestamp) || now - timestamp > 300_000 || timestamp > now + 30_000) return { ok: false, status: 403 };
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
    const fingerprint = [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('');
    return { ok: true, fingerprint };
  } catch { return { ok: false, status: 503 }; }
}
