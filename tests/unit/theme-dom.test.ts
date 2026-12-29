import { describe, expect, it, vi } from 'vitest';
import { installThemeToggle } from '../../src/ui/theme-dom';
import { FakeElement, FakeMediaQueryList } from './dom-helpers';
import { MemoryProgressStore } from './memory-progress-store';

describe('installThemeToggle', () => {
  it('folgt dem System und wechselt danach manuell zwischen hell und dunkel', () => {
    const button = new FakeElement('button');
    const root = new FakeElement('html');
    const media = new FakeMediaQueryList(true);
    installThemeToggle(
      button as unknown as HTMLButtonElement,
      root as unknown as HTMLElement,
      media as unknown as MediaQueryList,
    );

    expect(root.hasAttribute('data-theme')).toBe(false);
    expect(button.textContent).toBe('Farbschema: System (Dunkel)');
    expect(button.getAttribute('aria-label')).toBe(
      'Farbschema: System (Dunkel). Farbschema umschalten',
    );
    expect(button.dataset.themePreference).toBe('system');

    media.setMatches(false);
    expect(root.hasAttribute('data-theme')).toBe(false);
    expect(button.textContent).toBe('Farbschema: System (Hell)');

    button.dispatch('click');
    expect(root.getAttribute('data-theme')).toBe('dark');
    expect(button.textContent).toBe('Farbschema: Dunkel');
    expect(button.dataset.themePreference).toBe('dark');

    media.setMatches(false);
    expect(root.getAttribute('data-theme')).toBe('dark');
    expect(button.textContent).toBe('Farbschema: Dunkel');

    button.dispatch('click');
    expect(root.getAttribute('data-theme')).toBe('light');
    expect(button.textContent).toBe('Farbschema: Hell');
    expect(button.getAttribute('aria-label')).toBe('Farbschema: Hell. Farbschema umschalten');
    expect(button.dataset.themePreference).toBe('light');
  });

  it('stellt das Theme nach einem Reload wieder her und speichert manuelle Wechsel', async () => {
    const store = new MemoryProgressStore();
    await store.saveThemePreference('dark');
    const firstButton = new FakeElement('button');
    const firstRoot = new FakeElement('html');
    await installThemeToggle(
      firstButton as unknown as HTMLButtonElement,
      firstRoot as unknown as HTMLElement,
      new FakeMediaQueryList(false) as unknown as MediaQueryList,
      { store },
    );

    expect(firstRoot.getAttribute('data-theme')).toBe('dark');
    firstButton.dispatch('click');
    expect(await store.getThemePreference()).toBe('light');

    const secondButton = new FakeElement('button');
    const secondRoot = new FakeElement('html');
    await installThemeToggle(
      secondButton as unknown as HTMLButtonElement,
      secondRoot as unknown as HTMLElement,
      new FakeMediaQueryList(true) as unknown as MediaQueryList,
      { store },
    );
    expect(secondRoot.getAttribute('data-theme')).toBe('light');
    expect(secondButton.dataset.themePreference).toBe('light');
  });

  it('überschreibt eine manuelle Auswahl nicht durch eine späte Ladeantwort', async () => {
    let resolvePreference!: (preference: 'light') => void;
    const pending = new Promise<'light'>((resolve) => {
      resolvePreference = resolve;
    });
    const store = {
      getThemePreference: () => pending,
      saveThemePreference: vi.fn(async () => {}),
    };
    const button = new FakeElement('button');
    const root = new FakeElement('html');
    const ready = installThemeToggle(
      button as unknown as HTMLButtonElement,
      root as unknown as HTMLElement,
      new FakeMediaQueryList(false) as unknown as MediaQueryList,
      { store },
    );

    button.dispatch('click');
    resolvePreference('light');
    await ready;

    expect(root.getAttribute('data-theme')).toBe('dark');
    expect(button.dataset.themePreference).toBe('dark');
  });

  it('übernimmt korrupte Theme-Daten nicht und meldet den Fehler', async () => {
    const store = new MemoryProgressStore();
    store.settings.set('theme', { key: 'theme', version: 1, preference: 'blau' });
    const onError = vi.fn();
    const button = new FakeElement('button');
    const root = new FakeElement('html');

    await installThemeToggle(
      button as unknown as HTMLButtonElement,
      root as unknown as HTMLElement,
      new FakeMediaQueryList(false) as unknown as MediaQueryList,
      { store, onError },
    );

    expect(onError).toHaveBeenCalledTimes(1);
    expect(root.hasAttribute('data-theme')).toBe(false);
    expect(button.dataset.themePreference).toBe('system');
  });
});
