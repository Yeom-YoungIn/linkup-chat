import { describe, expect, it } from '@jest/globals';

import { corsOrigins, requireJwtSecret } from './runtime-config';

describe('runtime config', () => {
  it('rejects a missing or weak JWT secret', () => {
    expect(() => requireJwtSecret({})).toThrow('at least 32 characters');
    expect(() => requireJwtSecret({ JWT_SECRET: 'too-short' })).toThrow('at least 32 characters');
  });

  it('requires an explicit CORS origin in production', () => {
    expect(() => corsOrigins({ NODE_ENV: 'production' })).toThrow('CORS_ORIGIN');
    expect(corsOrigins({ NODE_ENV: 'production', CORS_ORIGIN: 'https://linkup.example' }))
      .toEqual(['https://linkup.example']);
  });
});
