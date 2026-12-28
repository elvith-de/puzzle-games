import { describe, expect, it } from 'vitest';
import { fnv1a } from '../../src/game/fnv1a';

describe('fnv1a', () => {
  it.each([
    ['', 0x811c9dc5],
    ['a', 0xe40c292c],
    ['foobar', 0xbf9cf968],
    ['v1|2026-01-01|6x6|leicht', 0xd5734f09],
  ])('berechnet den 32-Bit-Hash für %s', (input, expected) => {
    expect(fnv1a(input)).toBe(expected);
  });
});
