import { describe, expect, it } from 'vitest';

import { formatTime } from './format';

describe('formatTime', () => {
  it('renders server UTC timestamps in Korea Standard Time', () => {
    expect(formatTime('2026-07-23T04:05:00.000Z')).toBe('오후 01:05');
  });
});
