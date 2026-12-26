import { Hono } from 'hono';

import type { AppEnv, Deps, LogEntry } from './context';
import {
  buildGoogleAuthUrl,
  CALLBACK_HTML,
  COMPLETE_TTL,
  CSP,
  deleteState,
  exchangeGoogleCode,
  googleAuthConfigured,
  googleJwks,
  htmlPage,
  isValidState,
  randomState,
  readState,
  storePendingState,
  verifyGoogleIdToken,
  writeState,
} from './googleAuth';
import { ApiError, MESSAGES, errorBody, ok } from './http';
import { consumeAuthRateLimit, rateLimitError } from './ratelimit';


const VERSION = '0.1.0';

export interface AppOptions {
  fetchImpl?: typeof fetch;
  googleJwks?: import('jose').JWTVerifyGetKey;
  now?: () => number;
  log?: (entry: LogEntry) => void;
}

function defaultLog(entry: LogEntry) {
  const line = JSON.stringify(entry);
  if (entry.level === 'warn') console.warn(line);
  else console.log(line);
}

function clientIp(c: { req: { header: (name: string) => string | undefined } }): string {
  return c.req.header('CF-Connecting-IP') ?? c.req.header('X-Forwarded-For')?.split(',')[0]?.trim() ?? 'unknown';
}

export function createApp(options: AppOptions = {}) {
  const deps: Deps = {
    fetchImpl: options.fetchImpl ?? ((...args) => fetch(...args)),
    googleJwks: () => options.googleJwks ?? googleJwks(),
    now: options.now ?? Date.now,
    log: options.log ?? defaultLog,
  };
  const app = new Hono<AppEnv>();

  // Request id, structured log line (no bodies or headers), and no-store caching.
  app.use('*', async (c, next) => {
    const started = Date.now();
    c.set('requestId', crypto.randomUUID());
    c.set('errorCode', null);
    await next();
    c.header('Cache-Control', 'no-store');
    deps.log({
      level: 'info',
      requestId: c.get('requestId'),
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      durationMs: Date.now() - started,
      errorCode: c.get('errorCode'),
    });
  });

  app.onError((error, c) => {
    const apiError =
      error instanceof ApiError ? error : new ApiError(500, 'INTERNAL_ERROR', MESSAGES.INTERNAL_ERROR);
    c.set('errorCode', apiError.code);
    for (const [name, value] of Object.entries(apiError.headers ?? {})) c.header(name, value);
    return c.json(
      errorBody(apiError.code, apiError.message, apiError.details),
      apiError.status as 400 | 404 | 413 | 429 | 500 | 502 | 503,
    );
  });

  app.notFound((c) => {
    c.set('errorCode', 'NOT_FOUND');
    return c.json(errorBody('NOT_FOUND', MESSAGES.NOT_FOUND), 404);
  });

  app.get('/health', (c) => c.json(ok({ status: 'ok', version: VERSION })));

  app.post('/v1/auth/google/start', async (c) => {
    const env = c.env;
    const rate = await consumeAuthRateLimit(env.COLIKARE_KV, clientIp(c), deps.now(), (event) =>
      deps.log({ level: 'warn', requestId: c.get('requestId'), event }),
    );
    if (!rate.allowed) throw rateLimitError(rate.retryAfterSeconds);
    if (!googleAuthConfigured(env)) {
      throw new ApiError(503, 'GOOGLE_AUTH_NOT_CONFIGURED', MESSAGES.GOOGLE_AUTH_NOT_CONFIGURED);
    }
    const state = randomState();
    try {
      await storePendingState(env, state);
    } catch {
      throw new ApiError(500, 'GOOGLE_UNAVAILABLE', MESSAGES.GOOGLE_UNAVAILABLE);
    }
    return c.json(ok({ url: buildGoogleAuthUrl(env, state), state }));
  });

  app.get('/oauth/google-auth/callback', async (c) => {
    const env = c.env;
    const state = c.req.query('state') ?? '';
    const record = await readState(env, state);
    if (!record) {
      return c.html(CALLBACK_HTML.expired, 400, { 'Content-Security-Policy': CSP });
    }
    if (record.status !== 'pending') {
      return c.html(htmlPage('This link was already used.', 'Return to the Colicare app.'), 400, {
        'Content-Security-Policy': CSP,
      });
    }
    const oauthError = c.req.query('error');
    if (oauthError) {
      const error = oauthError === 'access_denied' ? 'cancelled' : 'failed';
      await writeState(env, state, { status: 'error', error }, COMPLETE_TTL);
      return c.html(error === 'cancelled' ? CALLBACK_HTML.cancelled : CALLBACK_HTML.failed, 200, {
        'Content-Security-Policy': CSP,
      });
    }
    const code = c.req.query('code');
    if (!code) {
      await writeState(env, state, { status: 'error', error: 'failed' }, COMPLETE_TTL);
      return c.html(CALLBACK_HTML.failed, 400, { 'Content-Security-Policy': CSP });
    }
    let idToken: string | null = null;
    try {
      idToken = await exchangeGoogleCode(env, code, deps.fetchImpl);
    } catch {
      idToken = null;
    }
    if (!idToken || !(await verifyGoogleIdToken(idToken, env.GOOGLE_AUTH_CLIENT_ID, deps.googleJwks()))) {
      await writeState(env, state, { status: 'error', error: 'failed' }, COMPLETE_TTL);
      return c.html(CALLBACK_HTML.failed, 502, { 'Content-Security-Policy': CSP });
    }
    await writeState(env, state, { status: 'complete', idToken }, COMPLETE_TTL);
    return c.html(CALLBACK_HTML.success, 200, { 'Content-Security-Policy': CSP });
  });

  app.get('/v1/auth/google/status', async (c) => {
    const env = c.env;
    const state = c.req.query('state') ?? '';
    if (!isValidState(state)) {
      c.set('errorCode', 'VALIDATION_ERROR');
      return c.json(errorBody('VALIDATION_ERROR', MESSAGES.VALIDATION_ERROR), 400);
    }
    const rate = await consumeAuthRateLimit(env.COLIKARE_KV, clientIp(c), deps.now(), (event) =>
      deps.log({ level: 'warn', requestId: c.get('requestId'), event }),
    );
    if (!rate.allowed) throw rateLimitError(rate.retryAfterSeconds);
    const record = await readState(env, state);
    if (!record) return c.json(ok({ status: 'error', reason: 'expired' }));
    if (record.status === 'pending') return c.json(ok({ status: 'pending' }));
    await deleteState(env, state);
    if (record.status === 'complete' && record.idToken) {
      return c.json(ok({ status: 'complete', idToken: record.idToken }));
    }
    return c.json(ok({ status: 'error', reason: record.error ?? 'failed' }));
  });

  return app;
}


