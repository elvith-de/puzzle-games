export interface ActiveTimer {
  getElapsedMilliseconds: () => number;
  isRunning: () => boolean;
  start: () => void;
  pause: () => void;
  reset: () => void;
}

export function createActiveTimer(
  now: () => number = Date.now,
  initialElapsedMilliseconds = 0,
): ActiveTimer {
  if (!Number.isFinite(initialElapsedMilliseconds) || initialElapsedMilliseconds < 0) {
    throw new RangeError('Die Anfangszeit muss eine nicht negative endliche Zahl sein.');
  }
  let elapsedMilliseconds = initialElapsedMilliseconds;
  let startedAt: number | undefined;

  function getRunningMilliseconds(): number {
    if (startedAt === undefined) {
      return 0;
    }
    return Math.max(0, now() - startedAt);
  }

  return {
    getElapsedMilliseconds: () => elapsedMilliseconds + getRunningMilliseconds(),
    isRunning: () => startedAt !== undefined,
    start: () => {
      if (startedAt === undefined) {
        startedAt = now();
      }
    },
    pause: () => {
      if (startedAt !== undefined) {
        elapsedMilliseconds += Math.max(0, now() - startedAt);
        startedAt = undefined;
      }
    },
    reset: () => {
      const wasRunning = startedAt !== undefined;
      elapsedMilliseconds = 0;
      startedAt = wasRunning ? now() : undefined;
    },
  };
}

export function formatElapsedTime(milliseconds: number): string {
  if (!Number.isFinite(milliseconds) || milliseconds < 0) {
    throw new RangeError('Die verstrichene Zeit muss eine nicht negative endliche Zahl sein.');
  }

  const totalSeconds = Math.floor(milliseconds / 1000);
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = String(totalMinutes % 60).padStart(2, '0');
  const hours = Math.floor(totalMinutes / 60);

  if (hours > 0) {
    return `${hours}:${minutes}:${seconds}`;
  }
  return `${String(totalMinutes).padStart(2, '0')}:${seconds}`;
}
