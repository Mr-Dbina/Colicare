import { ApiError, MESSAGES } from './http';

export const AUTH_RATE_LIMIT = 30;
export const AUTH_RATE_WINDOW_SECONDS = 600;

interface Counter {
  count: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

// Best-effort KV counter (ADR-10). KV failures fail open with a warning; the caller still runs the request.
export async function consumeAuthRateLimit(
  kv: KVNamespace,
  ip: string,
  now: number,
  warn: (message: string) => void,
): Promise<RateLimitResult> {
  const windowMs = AUTH_RATE_WINDOW_SECONDS * 1000;
  const windowStart = Math.floor(now / windowMs);
  const resetAt = (windowStart + 1) * windowMs;
  const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));
  const key = `ratelimit:auth:${ip}:${windowStart}`;
  let current = 0;
  try {
    const raw = await kv.get(key);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Counter>;
      current = typeof parsed.count === 'number' ? parsed.count : 0;
    }
  } catch {
    warn('ratelimit_read_failed');
    return { allowed: true, retryAfterSeconds };
  }
  if (current >= AUTH_RATE_LIMIT) return { allowed: false, retryAfterSeconds };
  try {
    const record: Counter = { count: current + 1 };
    await kv.put(key, JSON.stringify(record), { expirationTtl: AUTH_RATE_WINDOW_SECONDS });
  } catch {
    warn('ratelimit_write_failed');
  }
  return { allowed: true, retryAfterSeconds };
}

export function rateLimitError(retryAfterSeconds: number): ApiError {
  return new ApiError(429, 'RATE_LIMITED', MESSAGES.RATE_LIMITED, {
    headers: { 'Retry-After': String(retryAfterSeconds) },
  });
}
