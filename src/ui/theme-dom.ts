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

export function installThemeToggle(
  button: HTMLButtonElement,
  root: HTMLElement,
  media: MediaQueryList,
): void {
  let state: ThemeState = createThemeState(getSystemTheme(media));

  const apply = (): void => {
    if (state.preference === 'system') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', state.preference);
    }

    button.textContent = getThemeLabel(state);
    button.dataset.themePreference = state.preference;
    button.setAttribute('aria-label', 'Farbschema umschalten');
  };

  button.addEventListener('click', () => {
    state = toggleTheme(state);
    apply();
  });

  media.addEventListener('change', (event) => {
    state = updateSystemTheme(state, event.matches ? 'dark' : 'light');
    if (state.preference === 'system') {
      apply();
    }
  });

  apply();
}
