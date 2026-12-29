import { describe, expect, it } from 'vitest';
import styles from '../../src/style.css?raw';

interface Palette {
  [name: string]: string;
}

function readPalette(marker: string): Palette {
  const start = styles.indexOf(marker);
  const open = styles.indexOf('{', start);
  const close = styles.indexOf('}', open);
  const block = styles.slice(open + 1, close);
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((match) => [
      match[1],
      match[2],
    ]),
  );
}

function getLuminance(color: string): number {
  const channels = [1, 3, 5].map((offset) =>
    Number.parseInt(color.slice(offset, offset + 2), 16) / 255,
  );
  const linear = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function getContrast(foreground: string, background: string): number {
  const first = getLuminance(foreground);
  const second = getLuminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

const palettes = [
  { name: 'hell', palette: readPalette(':root {') },
  { name: 'dunkel', palette: readPalette(":root[data-theme='dark'] {") },
];

const checks = [
  { foreground: 'text', background: 'background', minimum: 4.5 },
  { foreground: 'text', background: 'cell-background', minimum: 4.5 },
  { foreground: 'text', background: 'given-background', minimum: 4.5 },
  { foreground: 'text', background: 'button-background', minimum: 4.5 },
  { foreground: 'muted', background: 'background', minimum: 4.5 },
  { foreground: 'conflict', background: 'background', minimum: 4.5 },
  { foreground: 'conflict', background: 'cell-background', minimum: 3 },
  { foreground: 'success', background: 'background', minimum: 4.5 },
  { foreground: 'focus', background: 'background', minimum: 3 },
  { foreground: 'focus', background: 'cell-background', minimum: 3 },
  { foreground: 'border', background: 'background', minimum: 3 },
  { foreground: 'border', background: 'cell-background', minimum: 3 },
];

describe('Farbkontraste', () => {
  it.each(palettes)('erfüllt Text- und Nicht-Text-Grenzen im $name Theme', ({ palette }) => {
    for (const check of checks) {
      const contrast = getContrast(palette[check.foreground], palette[check.background]);
      expect(
        contrast,
        `${check.foreground} auf ${check.background}: ${contrast.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(check.minimum);
    }
  });
});
