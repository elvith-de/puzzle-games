import { describe, expect, it } from 'vitest';
import { installThemeToggle } from '../../src/ui/theme-dom';
import { FakeElement, FakeMediaQueryList } from './dom-helpers';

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
    expect(button.dataset.themePreference).toBe('light');
  });
});
