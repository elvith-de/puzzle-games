export type Theme = 'light' | 'dark';
export type ThemePreference = 'system' | Theme;

export interface ThemeState {
  preference: ThemePreference;
  system: Theme;
}

export function createThemeState(system: Theme): ThemeState {
  return { preference: 'system', system };
}

export function resolveTheme(state: ThemeState): Theme {
  return state.preference === 'system' ? state.system : state.preference;
}

export function toggleTheme(state: ThemeState): ThemeState {
  const preference = resolveTheme(state) === 'dark' ? 'light' : 'dark';
  return { preference, system: state.system };
}

export function updateSystemTheme(state: ThemeState, system: Theme): ThemeState {
  return { preference: state.preference, system };
}

export function getThemeLabel(state: ThemeState): string {
  const resolved = resolveTheme(state) === 'dark' ? 'Dunkel' : 'Hell';
  return state.preference === 'system'
    ? `Farbschema: System (${resolved})`
    : `Farbschema: ${resolved}`;
}
