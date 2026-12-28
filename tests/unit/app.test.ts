import { describe, expect, it } from 'vitest';
import { getAppInfo } from '../../src/app';

describe('getAppInfo', () => {
  it('stellt Titel und aktuellen Projektstatus bereit', () => {
    expect(getAppInfo()).toEqual({
      title: 'Puzzle Games',
      status: 'Responsive Binairo-Vorschau',
    });
  });
});
