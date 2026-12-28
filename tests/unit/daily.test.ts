import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getBerlinCalendarDate,
  getMillisecondsUntilNextBerlinDay,
  getNextBerlinMidnight,
  getDailySelection,
  getDailySelectionForDate,
} from '../../src/game/daily';

describe('Daily-Auswahl', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('bildet die Epoch und die kanonische Rätsel-ID ab', () => {
    const selection = getDailySelectionForDate('2026-01-01');

    expect(selection).toMatchObject({
      version: 1,
      date: '2026-01-01',
      dayIndex: 0,
      formatIndex: 0,
      difficultyIndex: 0,
      format: { rows: 6, columns: 6 },
      difficulty: 'leicht',
      puzzleIndex: 1,
      puzzleId: 'r06-c06-leicht-01',
      groupFile: 'r06-c06-leicht.json',
    });
  });

  it('verändert Format, Schwierigkeit und ID an aufeinanderfolgenden Tagen', () => {
    const selections = ['2026-01-01', '2026-01-02', '2026-01-03'].map((date) =>
      getDailySelectionForDate(date),
    );

    expect(selections.map((selection) => selection.dayIndex)).toEqual([0, 1, 2]);
    expect(selections.map((selection) => selection.format)).toEqual([
      { rows: 6, columns: 6 },
      { rows: 6, columns: 8 },
      { rows: 6, columns: 10 },
    ]);
    expect(selections.map((selection) => selection.difficulty)).toEqual([
      'leicht',
      'mittel',
      'schwer',
    ]);
    expect(selections.map((selection) => selection.puzzleId)).toEqual([
      'r06-c06-leicht-01',
      'r06-c08-mittel-02',
      'r06-c10-schwer-07',
    ]);
  });

  it('verwendet vor der Epoch mathematisch positives Modulo', () => {
    const selection = getDailySelectionForDate('2025-12-31');

    expect(selection).toMatchObject({
      dayIndex: -1,
      formatIndex: 24,
      difficultyIndex: 2,
      format: { rows: 14, columns: 14 },
      difficulty: 'schwer',
      puzzleId: 'r14-c14-schwer-00',
    });
  });

  it('liefert in verschiedenen lokalen Zeitzonen dieselbe ID', () => {
    const instant = new Date('2026-06-15T22:30:00Z');
    const puzzleIds: string[] = [];
    const localDates: string[] = [];

    for (const timeZone of ['UTC', 'America/New_York', 'Pacific/Auckland']) {
      vi.stubEnv('TZ', timeZone);
      puzzleIds.push(getDailySelection(instant).puzzleId);
      const local = new Date(instant);
      localDates.push(`${local.getFullYear()}-${local.getMonth()}-${local.getDate()}`);
    }

    expect(new Set(localDates).size).toBeGreaterThan(1);
    expect(new Set(puzzleIds).size).toBe(1);
    expect(puzzleIds[0]).toBe(getDailySelectionForDate('2026-06-16').puzzleId);
  });

  it('wechselt um Berliner Mitternacht im Winter', () => {
    const before = getDailySelection(new Date('2026-01-15T22:59:59Z'));
    const after = getDailySelection(new Date('2026-01-15T23:00:00Z'));

    expect(before.date).toBe('2026-01-15');
    expect(after.date).toBe('2026-01-16');
    expect(after.dayIndex).toBe(before.dayIndex + 1);
    expect(after.puzzleId).not.toBe(before.puzzleId);
  });

  it.each([
    {
      name: 'Frühling',
      beforeInstant: '2026-03-29T21:59:59Z',
      afterInstant: '2026-03-29T22:00:00Z',
      beforeDate: '2026-03-29',
      afterDate: '2026-03-30',
      beforeMidnight: '2026-03-28T23:00:00Z',
      afterMidnight: '2026-03-29T22:00:00Z',
      hours: 23,
      beforeId: 'r10-c10-leicht-09',
      afterId: 'r10-c12-mittel-07',
    },
    {
      name: 'Herbst',
      beforeInstant: '2026-10-25T22:59:59Z',
      afterInstant: '2026-10-25T23:00:00Z',
      beforeDate: '2026-10-25',
      afterDate: '2026-10-26',
      beforeMidnight: '2026-10-24T22:00:00Z',
      afterMidnight: '2026-10-25T23:00:00Z',
      hours: 25,
      beforeId: 'r14-c10-leicht-05',
      afterId: 'r14-c12-mittel-06',
    },
  ])(
    'berücksichtigt den DST-Wechsel im $name über Kalenderdaten',
    ({
      beforeInstant,
      afterInstant,
      beforeDate,
      afterDate,
      beforeMidnight,
      afterMidnight,
      hours,
      beforeId,
      afterId,
    }) => {
      const before = getDailySelection(new Date(beforeInstant));
      const after = getDailySelection(new Date(afterInstant));
      const midnightHours =
        (new Date(afterMidnight).getTime() - new Date(beforeMidnight).getTime()) / 3600000;

      expect(before.date).toBe(beforeDate);
      expect(after.date).toBe(afterDate);
      expect(before.puzzleId).toBe(beforeId);
      expect(after.puzzleId).toBe(afterId);
      expect(after.dayIndex).toBe(before.dayIndex + 1);
      expect(midnightHours).toBe(hours);
    },
  );

  it('berechnet die nächste Berliner Mitternacht im Winter', () => {
    const instant = new Date('2026-01-15T12:00:00Z');

    expect(getNextBerlinMidnight(instant).toISOString()).toBe('2026-01-15T23:00:00.000Z');
    expect(getMillisecondsUntilNextBerlinDay(instant)).toBe(11 * 60 * 60 * 1000);
  });

  it.each([
    {
      name: 'Frühling',
      instant: '2026-03-29T12:00:00Z',
      nextMidnight: '2026-03-29T22:00:00.000Z',
      hours: 10,
    },
    {
      name: 'Herbst',
      instant: '2026-10-25T12:00:00Z',
      nextMidnight: '2026-10-25T23:00:00.000Z',
      hours: 11,
    },
  ])('berechnet die nächste Mitternacht über den DST-Wechsel im $name', ({
    instant,
    nextMidnight,
    hours,
  }) => {
    const current = new Date(instant);

    expect(getNextBerlinMidnight(current).toISOString()).toBe(nextMidnight);
    expect(getMillisecondsUntilNextBerlinDay(current)).toBe(hours * 60 * 60 * 1000);
  });

  it('weist ungültige Kalenderdaten und Zeitpunkte zurück', () => {
    expect(() => getDailySelectionForDate('2026-02-30')).toThrow(RangeError);
    expect(() => getDailySelectionForDate('01.01.2026')).toThrow(RangeError);
    expect(() => getBerlinCalendarDate(new Date('invalid'))).toThrow(RangeError);
  });
});
