import { getGroupStem, getPuzzleId } from './catalog';
import { fnv1a } from './fnv1a';
import { getGridFormats } from './rules';
import type { Difficulty, GridFormat } from './types';

export const DAILY_ALGORITHM_VERSION = 1;
export const DAILY_EPOCH_DATE = '2026-01-01';
export const DAILY_TIME_ZONE = 'Europe/Berlin';
export const DAILY_PUZZLES_PER_GROUP = 10;
export const DAILY_FORMATS: readonly GridFormat[] = Object.freeze(
  getGridFormats().map((format) => Object.freeze(format)),
);
export const DAILY_DIFFICULTIES: readonly Difficulty[] = Object.freeze([
  'leicht',
  'mittel',
  'schwer',
] as const);

export interface DailySelection {
  version: number;
  date: string;
  dayIndex: number;
  formatIndex: number;
  difficultyIndex: number;
  format: GridFormat;
  difficulty: Difficulty;
  puzzleIndex: number;
  puzzleId: string;
  groupFile: string;
}

const DAY_IN_MILLISECONDS = 86400000;
const berlinFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: DAILY_TIME_ZONE,
  calendar: 'gregory',
  numberingSystem: 'latn',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const berlinDateTimeFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: DAILY_TIME_ZONE,
  calendar: 'gregory',
  numberingSystem: 'latn',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

function positiveModulo(value: number, modulus: number): number {
  return ((value % modulus) + modulus) % modulus;
}

function parseUtcCalendarDate(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    throw new RangeError(`Ungültiges Kalenderdatum: ${value}`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new RangeError(`Ungültiges Kalenderdatum: ${value}`);
  }
  return date;
}

export function getBerlinCalendarDate(instant: Date): string {
  if (Number.isNaN(instant.getTime())) {
    throw new RangeError('Ungültiger Zeitpunkt.');
  }

  const parts = berlinFormatter.formatToParts(instant);
  const getPart = (type: Intl.DateTimeFormatPartTypes): string | undefined =>
    parts.find((part) => part.type === type)?.value;
  const year = getPart('year');
  const month = getPart('month');
  const day = getPart('day');

  if (!year || !month || !day) {
    throw new Error('Berliner Kalenderdatum konnte nicht bestimmt werden.');
  }
  return `${year.padStart(4, '0')}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
}

function getBerlinOffsetMilliseconds(instant: Date): number {
  const parts = berlinDateTimeFormatter.formatToParts(instant);
  const getPart = (type: Intl.DateTimeFormatPartTypes): string | undefined =>
    parts.find((part) => part.type === type)?.value;
  const year = getPart('year');
  const month = getPart('month');
  const day = getPart('day');
  const hour = getPart('hour');
  const minute = getPart('minute');
  const second = getPart('second');
  if (!year || !month || !day || !hour || !minute || !second) {
    throw new Error('Berliner Zeit konnte nicht bestimmt werden.');
  }

  const localAsUtc = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
  );
  const wholeSecond = Math.floor(instant.getTime() / 1000) * 1000;
  return localAsUtc - wholeSecond;
}

function getNextCalendarDate(date: string): string {
  const next = parseUtcCalendarDate(date);
  next.setUTCDate(next.getUTCDate() + 1);
  const year = String(next.getUTCFullYear()).padStart(4, '0');
  const month = String(next.getUTCMonth() + 1).padStart(2, '0');
  const day = String(next.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getNextBerlinMidnight(instant: Date): Date {
  if (Number.isNaN(instant.getTime())) {
    throw new RangeError('Ungültiger Zeitpunkt.');
  }

  const nextDate = getNextCalendarDate(getBerlinCalendarDate(instant));
  const calendarMidnight = parseUtcCalendarDate(nextDate).getTime();
  let timestamp = calendarMidnight;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const adjusted = calendarMidnight - getBerlinOffsetMilliseconds(new Date(timestamp));
    if (adjusted === timestamp) {
      break;
    }
    timestamp = adjusted;
  }

  const result = new Date(timestamp);
  if (getBerlinCalendarDate(result) !== nextDate) {
    throw new Error(`Berliner Mitternacht für ${nextDate} konnte nicht bestimmt werden.`);
  }
  return result;
}

export function getMillisecondsUntilNextBerlinDay(instant: Date): number {
  const delay = getNextBerlinMidnight(instant).getTime() - instant.getTime();
  if (delay <= 0) {
    throw new Error('Die nächste Berliner Mitternacht liegt nicht in der Zukunft.');
  }
  return delay;
}

export function getDailyDayIndex(date: string): number {
  const utcDate = parseUtcCalendarDate(date);
  const epoch = parseUtcCalendarDate(DAILY_EPOCH_DATE);
  return Math.floor((utcDate.getTime() - epoch.getTime()) / DAY_IN_MILLISECONDS);
}

export function getDailySelectionForDate(date: string): DailySelection {
  const dayIndex = getDailyDayIndex(date);
  const formatIndex = positiveModulo(dayIndex, DAILY_FORMATS.length);
  const difficultyIndex = positiveModulo(dayIndex, DAILY_DIFFICULTIES.length);
  const format = DAILY_FORMATS[formatIndex];
  const difficulty = DAILY_DIFFICULTIES[difficultyIndex];
  const hashInput = `v${DAILY_ALGORITHM_VERSION}|${date}|${format.rows}x${format.columns}|${difficulty}`;
  const puzzleIndex = fnv1a(hashInput) % DAILY_PUZZLES_PER_GROUP;
  const stem = getGroupStem(format, difficulty);

  return {
    version: DAILY_ALGORITHM_VERSION,
    date,
    dayIndex,
    formatIndex,
    difficultyIndex,
    format: { rows: format.rows, columns: format.columns },
    difficulty,
    puzzleIndex,
    puzzleId: getPuzzleId(stem, puzzleIndex),
    groupFile: `${stem}.json`,
  };
}

export function getDailySelection(instant: Date): DailySelection {
  return getDailySelectionForDate(getBerlinCalendarDate(instant));
}
