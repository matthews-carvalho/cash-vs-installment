import '@/global.css';

/**
 * Semantic colors. Light and dark must have the same keys, and theme.test.ts checks that every
 * combination the app uses meets WCAG 2.1 AA.
 */
export const Colors = {
  light: {
    text: '#11181C',
    textSecondary: '#60646C',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    /** Decorative lines. */
    border: '#D7DAE0',
    /** Outline of fields and buttons, which must be visible on its own. */
    control: '#7A7F89',
    primary: '#1F5AE0',
    onPrimary: '#ffffff',
    success: '#067647',
    successBg: '#E6F4EC',
    onSuccess: '#ffffff',
    danger: '#B42318',
    dangerBg: '#FBEAE9',
    onDanger: '#ffffff',
    warning: '#7A4100',
    warningBg: '#FFF3DC',
  },
  dark: {
    text: '#ECEDEE',
    textSecondary: '#9BA1A6',
    background: '#0B0B0C',
    backgroundElement: '#1A1B1E',
    border: '#2A2C30',
    control: '#73787F',
    primary: '#5B8DEF',
    onPrimary: '#0B0B0C',
    success: '#4ED38A',
    successBg: '#10261B',
    onSuccess: '#0B0B0C',
    danger: '#F97066',
    dangerBg: '#2A1715',
    onDanger: '#0B0B0C',
    warning: '#F5B94D',
    warningBg: '#2A2010',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const MaxContentWidth = 800;
