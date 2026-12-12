/** Sözlük girdisi: [Türkçe (kaynak), English]. İkisi aynı satırda durduğu için biri eksik kalamaz. */
export type Entry = readonly [tr: string, en: string];
export const def = <T extends Record<string, Entry>>(d: T): T => d;
