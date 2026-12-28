import { fnv1a } from '../src/game/fnv1a';

export type SeededRandom = () => number;

export function createSeededRandom(seed: string): SeededRandom {
  let state = fnv1a(seed);

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(values: readonly T[], random: SeededRandom): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    const temporary = result[index];
    result[index] = result[other];
    result[other] = temporary;
  }
  return result;
}
