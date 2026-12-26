import { describe, expect, it } from 'vitest';

import { createApp } from '../src/app';

describe('GET /health', () => {
  it('returns the standard success envelope', async () => {
    const app = createApp();
    const response = await app.request('/health');
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({
      success: true,
      data: { status: 'ok', version: '0.1.0' },
      error: null,
    });
  });
});
