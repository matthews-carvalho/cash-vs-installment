import { Colors, type ThemeColor } from './theme';

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

const SURFACES: ThemeColor[] = ['background', 'backgroundElement', 'successBg', 'dangerBg', 'warningBg'];

const TEXT: [ThemeColor, ThemeColor][] = [
  ...SURFACES.flatMap((surface): [ThemeColor, ThemeColor][] => [
    ['text', surface],
    ['textSecondary', surface],
  ]),
  ['onPrimary', 'primary'],
  ['onSuccess', 'success'],
  ['onDanger', 'danger'],
  ['warning', 'warningBg'],
  ...(['background', 'backgroundElement', 'successBg', 'dangerBg'] as const).flatMap(
    (surface): [ThemeColor, ThemeColor][] => [
      ['primary', surface],
      ['success', surface],
      ['danger', surface],
    ],
  ),
];

describe.each(['light', 'dark'] as const)('WCAG 2.1 AA in the %s theme (NFR-06)', (scheme) => {
  const colors = Colors[scheme];

  it.each(TEXT)('text: %s on %s is at least 4.5:1', (foreground, background) => {
    expect(contrast(colors[foreground], colors[background])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(['background', 'backgroundElement'] as const)('outline on %s is at least 3:1', (surface) => {
    expect(contrast(colors.control, colors[surface])).toBeGreaterThanOrEqual(3);
  });
});
