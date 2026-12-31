import { describe, expect, it } from 'vitest';
import styles from '../../src/style.css?raw';

describe('Stylesheet', () => {
  it('enthält responsive Grid-, Scroll- und Mobile-Regeln', () => {
    expect(styles).toContain('--cell-size: clamp(2.25rem, 4vw, 3rem)');
    expect(styles).toContain('grid-template-columns: repeat(var(--grid-columns), var(--cell-size))');
    expect(styles).toContain('overflow-x: auto');
    expect(styles).toContain('@media (max-width: 40rem)');
  });

  it('enthält System- und manuelle Themes sowie nicht farbliche Zustandsmerkmale', () => {
    expect(styles).toContain('@media (prefers-color-scheme: dark)');
    expect(styles).toContain(":root:not([data-theme='light'])");
    expect(styles).toContain(":root[data-theme='dark']");
    expect(styles).toContain(".grid-cell[data-given='true']");
    expect(styles).toContain('border: 3px double var(--text)');
    expect(styles).toContain(':focus-visible');
  });

  it('enthält Konflikt- und Abschlussdarstellung', () => {
    expect(styles).toContain(".grid-cell[data-conflict='true']");
    expect(styles).toContain(".game-status[data-kind='conflict']");
    expect(styles).toContain(".game-status[data-kind='complete']");
    expect(styles).toContain(".grid-region[data-complete='true']");
  });

  it('blendet die Resetbestätigung im hidden-Zustand vollständig aus', () => {
    const hiddenRule = styles.match(/\.reset-confirmation\[hidden\]\s*\{([^}]+)\}/)?.[1];

    expect(hiddenRule).toContain('display: none');
  });

  it('blendet inaktive Modusbereiche vollständig aus', () => {
    expect(styles).toContain('.controls[hidden]');
    expect(styles).toContain('.daily-panel[hidden]');
    expect(styles).toContain('.mode-select');
  });

  it('begrenzt die Feieranimation und schaltet sie bei reduzierter Bewegung ab', () => {
    expect(styles).toContain('animation: celebration 1.2s ease-out both');
    expect(styles).toContain('@keyframes celebration');
    expect(styles).toContain('@media (prefers-reduced-motion: reduce)');
    expect(styles).toContain('animation: none;');
  });

  it('hält den Fokus auch auf Konflikt- und Hinweiszellen sichtbar', () => {
    const focusRule = styles.match(/\.grid-cell:focus-visible\s*\{([^}]+)\}/)?.[1];

    expect(focusRule).toContain('outline: 3px solid var(--focus)');
    expect(focusRule).toContain('outline-offset: -3px');
    expect(styles.indexOf('.grid-cell:focus-visible')).toBeGreaterThan(
      styles.indexOf(".grid-cell[data-conflict='true']"),
    );
  });

  it('kompaktiert die Mobile-Ansicht und skaliert kleine Raster mit Mindestgröße', () => {
    const mobileStart = styles.indexOf('@media (max-width: 40rem)');
    const mobileEnd = styles.indexOf('@media (prefers-color-scheme: dark)');
    const mobile = styles.slice(mobileStart, mobileEnd);
    const summaryRule = styles.match(/\.game-help summary\s*\{([^}]+)\}/)?.[1];

    expect(mobile).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))');
    expect(mobile).toContain('.mode-controls .control-field');
    expect(mobile).toContain('grid-column: 1 / -1');
    expect(mobile).toContain('min-width: min-content');
    expect(mobile).toContain('minmax(2.25rem, 1fr)');
    expect(mobile).toContain('grid-template-rows: none');
    expect(mobile).toContain('aspect-ratio: 1');
    expect(mobile).toContain('.game-help:not([open])');
    expect(summaryRule).toContain('min-height: 2.75rem');
    expect(summaryRule).toContain('cursor: pointer');
  });

  it('stellt den Header und die drei Theme-Zustände mobil als kompakte Icons dar', () => {
    const mobileStart = styles.indexOf('@media (max-width: 40rem)');
    const mobileEnd = styles.indexOf('@media (prefers-color-scheme: dark)');
    const mobile = styles.slice(mobileStart, mobileEnd);

    expect(mobile).toContain('flex-direction: row');
    expect(mobile).toContain('flex-wrap: nowrap');
    expect(mobile).toContain('width: 2.75rem');
    expect(mobile).toContain(".theme-toggle[data-theme-preference='system']::before");
    expect(mobile).toContain("content: 'A'");
    expect(mobile).toContain(".theme-toggle[data-theme-preference='light']::before");
    expect(mobile).toContain("content: '☀'");
    expect(mobile).toContain(".theme-toggle[data-theme-preference='dark']::before");
    expect(mobile).toContain("content: '☾'");
  });

  it('zentriert das mobile Theme-Icon in einer Flex-Zeile', () => {
    const mobileStart = styles.indexOf('@media (max-width: 40rem)');
    const mobileEnd = styles.indexOf('@media (prefers-color-scheme: dark)');
    const mobile = styles.slice(mobileStart, mobileEnd);
    const toggleRule = mobile.match(/\.theme-toggle\s*\{([^}]+)\}/)?.[1];
    const iconRule = mobile.match(/\.theme-toggle::before\s*\{([^}]+)\}/)?.[1];

    expect(toggleRule).toContain('display: flex');
    expect(toggleRule).toContain('align-items: center');
    expect(toggleRule).toContain('justify-content: center');
    expect(toggleRule).toContain('line-height: 0');
    expect(toggleRule).not.toContain('place-items');
    expect(iconRule).toContain('display: block');
    expect(iconRule).toContain('line-height: 1');
  });

  it('reserviert im Scrollcontainer Platz für den vollständigen Abschlussrahmen', () => {
    const scrollRule = styles.match(/\.grid-scroll\s*\{([^}]+)\}/)?.[1];
    const completionRule = styles.match(
      /\.grid-region\[data-complete='true'\] \.binairo-grid\s*\{([^}]+)\}/,
    )?.[1];

    expect(scrollRule).toContain('padding: 0.5rem');
    expect(completionRule).toContain('outline: 3px solid var(--success)');
    expect(completionRule).toContain('outline-offset: 4px');
  });
});
