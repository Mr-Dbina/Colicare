import type { Context, Hono } from 'hono';
import type { JWTVerifyGetKey } from 'jose';

import type { GoogleAuthEnv } from './googleAuth';

export interface Env extends GoogleAuthEnv {}

export interface AppEnv {
  Bindings: Env;
  Variables: { requestId: string; errorCode: string | null };
}

export type AppContext = Context<AppEnv>;
export type App = Hono<AppEnv>;

export interface LogEntry {
  level: 'info' | 'warn';
  requestId: string;
  method?: string;
  path?: string;
  status?: number;
  durationMs?: number;
  errorCode?: string | null;
  event?: string;
}

export interface Deps {
  fetchImpl: typeof fetch;
  googleJwks: () => JWTVerifyGetKey;
  now: () => number;
  log: (entry: LogEntry) => void;
}
