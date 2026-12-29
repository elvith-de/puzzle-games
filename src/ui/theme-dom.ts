import type { ProgressStore } from '../persistence/types';
import {
  createThemeState,
  getThemeLabel,
  toggleTheme,
  updateSystemTheme,
} from './theme';
import type { Theme, ThemeState } from './theme';

function getSystemTheme(media: MediaQueryList): Theme {
  return media.matches ? 'dark' : 'light';
}

export interface ThemeToggleOptions {
  store?: Pick<ProgressStore, 'getThemePreference' | 'saveThemePreference'>;
  onError?: (error: unknown) => void;
}

export function installThemeToggle(
  button: HTMLButtonElement,
  root: HTMLElement,
  media: MediaQueryList,
  options: ThemeToggleOptions = {},
): Promise<void> {
  let state: ThemeState = createThemeState(getSystemTheme(media));
  let interactionRevision = 0;

  const apply = (): void => {
    if (state.preference === 'system') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', state.preference);
    }

    const label = getThemeLabel(state);
    button.textContent = label;
    button.dataset.themePreference = state.preference;
    button.setAttribute('aria-label', `${label}. Farbschema umschalten`);
  };

  const reportError = (error: unknown): void => {
    options.onError?.(error);
  };

  button.addEventListener('click', () => {
    interactionRevision += 1;
    state = toggleTheme(state);
    apply();
    if (options.store) {
      void options.store.saveThemePreference(state.preference).catch(reportError);
    }
  });

  media.addEventListener('change', (event) => {
    state = updateSystemTheme(state, event.matches ? 'dark' : 'light');
    if (state.preference === 'system') {
      apply();
    }
  });

  apply();
  if (!options.store) {
    return Promise.resolve();
  }

  const loadRevision = interactionRevision;
  return options.store
    .getThemePreference()
    .then((preference) => {
      if (preference && interactionRevision === loadRevision) {
        state = { ...state, preference };
        apply();
      }
    })
    .catch(reportError);
}
