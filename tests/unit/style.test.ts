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
