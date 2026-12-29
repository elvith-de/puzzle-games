import { describe, expect, it } from 'vitest';
import { createActiveTimer, formatElapsedTime } from '../../src/game/active-timer';

describe('createActiveTimer', () => {
  it('summiert nur laufende Intervalle und setzt im laufenden Zustand auf null', () => {
    let now = 1000;
    const timer = createActiveTimer(() => now);

    expect(timer.getElapsedMilliseconds()).toBe(0);
    expect(timer.isRunning()).toBe(false);

    timer.start();
    now += 5000;
    timer.start();
    now += 1000;
    expect(timer.getElapsedMilliseconds()).toBe(6000);

    timer.pause();
    now += 5000;
    expect(timer.getElapsedMilliseconds()).toBe(6000);
    expect(timer.isRunning()).toBe(false);

    timer.start();
    now += 2000;
    expect(timer.getElapsedMilliseconds()).toBe(8000);

    timer.reset();
    expect(timer.getElapsedMilliseconds()).toBe(0);
    expect(timer.isRunning()).toBe(true);
    now += 1000;
    expect(timer.getElapsedMilliseconds()).toBe(1000);

    timer.pause();
    timer.reset();
    expect(timer.getElapsedMilliseconds()).toBe(0);
    expect(timer.isRunning()).toBe(false);
  });

  it('setzt eine wiederhergestellte Zeit fort und validiert sie', () => {
    let now = 1000;
    const timer = createActiveTimer(() => now, 5000);

    expect(timer.getElapsedMilliseconds()).toBe(5000);
    timer.start();
    now += 2500;
    expect(timer.getElapsedMilliseconds()).toBe(7500);
    timer.pause();
    expect(timer.getElapsedMilliseconds()).toBe(7500);
    expect(() => createActiveTimer(() => now, -1)).toThrow(RangeError);
  });
});

describe('formatElapsedTime', () => {
  it.each([
    [0, '00:00'],
    [999, '00:00'],
    [1000, '00:01'],
    [59999, '00:59'],
    [60000, '01:00'],
    [3599999, '59:59'],
    [3600000, '1:00:00'],
    [3661000, '1:01:01'],
  ])('formatiert %i ms als %s', (milliseconds, expected) => {
    expect(formatElapsedTime(milliseconds)).toBe(expected);
  });

  it('weist negative und nicht endliche Werte zurück', () => {
    expect(() => formatElapsedTime(-1)).toThrow(RangeError);
    expect(() => formatElapsedTime(Number.NaN)).toThrow(RangeError);
    expect(() => formatElapsedTime(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});
