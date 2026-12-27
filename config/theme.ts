export const themes = ['mafia', 'clean'] as const;
export type Theme = typeof themes[number];
export const themeStorageKey = 'km-study-theme';
