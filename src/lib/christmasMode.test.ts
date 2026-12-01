import { describe, expect, it } from 'vitest';
import { isChristmasSeason } from './christmasMode';

describe('Christmas season', () => {
  it('starts after Thanksgiving and ends after Christmas Day', () => {
    expect(isChristmasSeason(new Date(2026, 10, 26))).toBe(false);
    expect(isChristmasSeason(new Date(2026, 10, 27))).toBe(true);
    expect(isChristmasSeason(new Date(2026, 11, 25))).toBe(true);
    expect(isChristmasSeason(new Date(2026, 11, 26))).toBe(false);
  });

  it('follows Thanksgiving when it falls on November 28', () => {
    expect(isChristmasSeason(new Date(2024, 10, 28))).toBe(false);
    expect(isChristmasSeason(new Date(2024, 10, 29))).toBe(true);
  });
});
