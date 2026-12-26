import { describe, expect, it } from 'vitest';

import { createApp } from '../src/app';
import type { Env } from '../src/index';
import { fetchQueue, expectReturnsToApp, makeEnv, makeGoogleSigner, NOW, NOW_S } from './helpers';

async function start(app: ReturnType<typeof createApp>, env: Env, ip = '203.0.113.1', now?: () => number) {
  const response = await app.request(
    '/v1/auth/google/start',
    { method: 'POST', headers: { 'CF-Connecting-IP': ip } },
    env,
  );
  const json = (await response.json()) as {
    success: boolean;
    data: { url: string; state: string };
    error: { code: string } | null;
  };
  void now;
  return { response, json };
}

describe('Google auth bridge', () => {
  it('refuses to start when Worker Google auth secrets are missing', async () => {
    const app = createApp();
    const { env } = makeEnv({ GOOGLE_AUTH_CLIENT_ID: undefined });
    const response = await app.request(
      '/v1/auth/google/start',
      { method: 'POST', headers: { 'CF-Connecting-IP': '203.0.113.1' } },
      env,
    );
    expect(response.status).toBe(503);
    const json = (await response.json()) as { success: boolean; error: { code: string } };
    expect(json.success).toBe(false);
    expect(json.error.code).toBe('GOOGLE_AUTH_NOT_CONFIGURED');
  });

  it('starts with a 64-hex state, stores pending state, and builds the Google URL', async () => {
    const app = createApp();
    const { env, store } = makeEnv();
    const { response, json } = await start(app, env);
    expect(response.status).toBe(200);
    expect(json.data.state).toMatch(/^[0-9a-f]{64}$/);
    expect(json.data.url).toContain('https://accounts.google.com/o/oauth2/v2/auth?');
    const url = new URL(json.data.url);
    expect(url.searchParams.get('client_id')).toBe('client-id');
    expect(url.searchParams.get('redirect_uri')).toBe('http://localhost:8787/oauth/google-auth/callback');
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('scope')).toBe('openid email profile');
    expect(url.searchParams.get('state')).toBe(json.data.state);
    expect(store.get(`auth:google:${json.data.state}`)?.ttl).toBe(600);
  });

  it('returns pending, then complete with a single-use id token', async () => {
    const signer = await makeGoogleSigner();
    const idToken = await signer.sign();
    const { impl, calls } = fetchQueue([new Response(JSON.stringify({ id_token: idToken }), { status: 200 })]);
    const app = createApp({ fetchImpl: impl, googleJwks: signer.jwks });
    const { env } = makeEnv();
    const { json } = await start(app, env);
    const state = json.data.state;

    const pending = await app.request('/v1/auth/google/status?state=' + state, {}, env);
    expect(await pending.json()).toMatchObject({ data: { status: 'pending' } });

    const callback = await app.request(`/oauth/google-auth/callback?code=abc&state=${state}`, {}, env);
    expect(callback.status).toBe(200);
    const page = await callback.text();
    expect(page).not.toContain(idToken);
    await expectReturnsToApp(callback, page);
    expect(calls[0]?.url).toBe('https://oauth2.googleapis.com/token');
    const tokenBody = new URLSearchParams(calls[0]?.body);
    expect(tokenBody.get('grant_type')).toBe('authorization_code');
    expect(tokenBody.get('redirect_uri')).toBe('http://localhost:8787/oauth/google-auth/callback');
    expect(tokenBody.get('code')).toBe('abc');

    const reused = await app.request(`/oauth/google-auth/callback?code=abc&state=${state}`, {}, env);
    expect(reused.status).toBe(400);
    expect(await reused.text()).toContain('already used');

    const complete = await app.request('/v1/auth/google/status?state=' + state, {}, env);
    expect(await complete.json()).toEqual({
      success: true,
      data: { status: 'complete', idToken },
      error: null,
    });

    const again = await app.request('/v1/auth/google/status?state=' + state, {}, env);
    expect(await again.json()).toMatchObject({ data: { status: 'error', reason: 'expired' } });
  });

  it('marks access_denied as cancelled and unknown state as error', async () => {
    const app = createApp();
    const { env } = makeEnv();
    const { json } = await start(app, env);
    const state = json.data.state;

    const callback = await app.request(`/oauth/google-auth/callback?error=access_denied&state=${state}`, {}, env);
    expect(await callback.text()).not.toContain('<script>');
    const status = await app.request('/v1/auth/google/status?state=' + state, {}, env);
    expect(await status.json()).toMatchObject({ data: { status: 'error', reason: 'cancelled' } });

    const unknownState = 'a'.repeat(64);
    const unknown = await app.request(`/oauth/google-auth/callback?code=abc&state=${unknownState}`, {}, env);
    expect(unknown.status).toBe(400);
    const unknownStatus = await app.request('/v1/auth/google/status?state=' + unknownState, {}, env);
    expect(await unknownStatus.json()).toMatchObject({ data: { status: 'error', reason: 'expired' } });
  });

  it('rejects malformed state on status with 400 VALIDATION_ERROR', async () => {
    const app = createApp();
    const { env } = makeEnv();
    for (const state of ['', 'not-a-state', 'ABCD'.repeat(16), 'a'.repeat(63), 'a'.repeat(65)]) {
      const response = await app.request(
        `/v1/auth/google/status?state=${encodeURIComponent(state)}`,
        { headers: { 'CF-Connecting-IP': '203.0.113.2' } },
        env,
      );
      expect(response.status).toBe(400);
      const json = (await response.json()) as { success: boolean; error: { code: string } };
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('fails closed when the token exchange fails or the ID token is invalid', async () => {
    const signer = await makeGoogleSigner();
    const wrongAudience = await signer.sign({ aud: 'other-client' });
    const expired = await signer.sign({}, { nowSeconds: NOW_S - 7200 });
    const badIssuer = await signer.sign({ iss: 'https://evil.example' });

    for (const outcome of [
      'exchange-failure',
      'missing-token',
      wrongAudience,
      expired,
      badIssuer,
    ] as const) {
      const response =
        outcome === 'exchange-failure'
          ? new Response('nope', { status: 400 })
          : outcome === 'missing-token'
            ? new Response(JSON.stringify({}), { status: 200 })
            : new Response(JSON.stringify({ id_token: outcome }), { status: 200 });
      const { impl } = fetchQueue([response]);
      const app = createApp({ fetchImpl: impl, googleJwks: signer.jwks, now: () => NOW });
      const { env, store } = makeEnv();
      const { json } = await start(app, env, '203.0.113.3');
      const state = json.data.state;
      const callback = await app.request(`/oauth/google-auth/callback?code=bad&state=${state}`, {}, env);
      expect(callback.status).toBe(502);
      const page = await callback.text();
      expect(page).not.toContain('idToken');
      const status = await app.request('/v1/auth/google/status?state=' + state, {}, env);
      expect(await status.json()).toMatchObject({ data: { status: 'error', reason: 'failed' } });
      const raw = store.get(`auth:google:${state}`);
      if (raw) expect(raw.value).not.toContain('idToken');
    }
  });

  it('rate limits start and status to 30 requests per 10 minutes per IP', async () => {
    const app = createApp({ now: () => NOW });
    const { env } = makeEnv();
    for (let i = 0; i < 30; i += 1) {
      const { response } = await start(app, env, '203.0.113.4');
      expect(response.status).toBe(200);
    }
    const limited = await app.request(
      '/v1/auth/google/start',
      { method: 'POST', headers: { 'CF-Connecting-IP': '203.0.113.4' } },
      env,
    );
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(await limited.json()).toMatchObject({
      success: false,
      error: { code: 'RATE_LIMITED' },
    });

    const limitedStatus = await app.request(
      '/v1/auth/google/status?state=' + 'a'.repeat(64),
      { headers: { 'CF-Connecting-IP': '203.0.113.4' } },
      env,
    );
    expect(limitedStatus.status).toBe(429);

    const otherIp = await start(app, env, '203.0.113.5');
    expect(otherIp.response.status).toBe(200);
  });

  it('returns 500 GOOGLE_UNAVAILABLE when pending state storage fails', async () => {
    const app = createApp();
    const { env } = makeEnv({}, { failPut: true });
    const response = await app.request(
      '/v1/auth/google/start',
      { method: 'POST', headers: { 'CF-Connecting-IP': '203.0.113.6' } },
      env,
    );
    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({
      success: false,
      error: { code: 'GOOGLE_UNAVAILABLE' },
    });
  });
});
