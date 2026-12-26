import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWTVerifyGetKey } from 'jose';
import { expect } from 'vitest';

import type { Env } from '../src/index';

export const NOW = Math.floor(Date.now() / 1000) * 1000;
export const NOW_S = Math.floor(NOW / 1000);

export function memoryKv(options: { failGet?: boolean; failPut?: boolean } = {}) {
  const store = new Map<string, { value: string; ttl?: number }>();
  const kv = {
    get: async (key: string) => {
      if (options.failGet) throw new Error('kv down');
      return store.get(key)?.value ?? null;
    },
    put: async (key: string, value: string, opts?: { expirationTtl?: number }) => {
      if (options.failPut) throw new Error('kv down');
      store.set(key, { value, ttl: opts?.expirationTtl });
    },
    delete: async (key: string) => {
      store.delete(key);
    },
  } as unknown as KVNamespace;
  return { kv, store };
}

export function makeEnv(overrides: Partial<Env> = {}, kvOptions: { failGet?: boolean; failPut?: boolean } = {}) {
  const { kv, store } = memoryKv(kvOptions);
  const env = {
    COLIKARE_KV: kv,
    GOOGLE_AUTH_CLIENT_ID: 'client-id',
    GOOGLE_AUTH_CLIENT_SECRET: 'client-secret',
    GOOGLE_AUTH_REDIRECT_URI: 'http://localhost:8787/oauth/google-auth/callback',
    ...overrides,
  } as Env;
  return { env, store };
}

export interface GoogleSigner {
  jwks: JWTVerifyGetKey;
  sign: (
    claims?: Record<string, unknown>,
    options?: { nowSeconds?: number; kid?: string },
  ) => Promise<string>;
}

export async function makeGoogleSigner(): Promise<GoogleSigner> {
  const { privateKey, publicKey } = await generateKeyPair('RS256', { extractable: true });
  const jwk = { ...(await exportJWK(publicKey)), kid: 'google-test-kid', alg: 'RS256' };
  const jwks = createLocalJWKSet({ keys: [jwk] });
  const sign = async (
    claims: Record<string, unknown> = {},
    options: { nowSeconds?: number; kid?: string } = {},
  ) => {
    const nowSeconds = options.nowSeconds ?? NOW_S;
    const payload = {
      iss: 'https://accounts.google.com',
      aud: 'client-id',
      sub: 'google-user-1',
      email: 'owner@colicare.test',
      email_verified: true,
      iat: nowSeconds - 60,
      exp: nowSeconds + 3600,
      ...claims,
    };
    return new SignJWT(payload)
      .setProtectedHeader({ alg: 'RS256', kid: options.kid ?? 'google-test-kid' })
      .sign(privateKey);
  };
  return { jwks, sign };
}

export function fetchQueue(responses: (Response | Error)[]) {
  const calls: { url: string; body: string }[] = [];
  const impl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), body: String(init?.body ?? '') });
    const next = responses.shift();
    if (!next) throw new Error('unexpected fetch');
    if (next instanceof Error) throw next;
    return next;
  }) as typeof fetch;
  return { impl, calls };
}

// The success page must open the app by itself, offer a button, and have its script allowed by the CSP.
export async function expectReturnsToApp(response: Response, page: string) {
  const script = /<script>(.*?)<\/script>/s.exec(page)?.[1] ?? '';
  expect(script).toBe("window.location.href='colicare://'");
  expect(page).toMatch(/<a href="colicare:\/\/"[^>]*>Return to Colicare<\/a>/);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(script));
  const hash = btoa(String.fromCharCode(...new Uint8Array(digest)));
  expect(response.headers.get('Content-Security-Policy')).toBe(
    `default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-${hash}'`,
  );
}
