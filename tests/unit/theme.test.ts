import { describe, expect, it } from 'vitest';
import {
  createThemeState,
  getThemeLabel,
  resolveTheme,
  toggleTheme,
  updateSystemTheme,
} from '../../src/ui/theme';

describe('Theme-Zustand', () => {
  it('folgt initial dem System und dessen Änderungen', () => {
    let state = createThemeState('dark');

    expect(state.preference).toBe('system');
    expect(resolveTheme(state)).toBe('dark');
    expect(getThemeLabel(state)).toBe('Farbschema: System (Dunkel)');

    state = updateSystemTheme(state, 'light');
    expect(resolveTheme(state)).toBe('light');
    expect(getThemeLabel(state)).toBe('Farbschema: System (Hell)');
  });

  it('behält eine manuelle Auswahl bei späteren Systemwechseln', () => {
    let state = createThemeState('dark');
    state = toggleTheme(state);

    expect(state.preference).toBe('light');
    expect(resolveTheme(state)).toBe('light');
    expect(getThemeLabel(state)).toBe('Farbschema: Hell');

    state = updateSystemTheme(state, 'dark');
    expect(resolveTheme(state)).toBe('light');

    state = toggleTheme(state);
    expect(state.preference).toBe('dark');
    expect(resolveTheme(state)).toBe('dark');
    expect(getThemeLabel(state)).toBe('Farbschema: Dunkel');
  });
});
