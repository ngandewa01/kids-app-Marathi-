import { useFonts } from 'expo-font';
import { NotoSansDevanagari_400Regular } from '@expo-google-fonts/noto-sans-devanagari/400Regular';
import { NotoSansDevanagari_700Bold } from '@expo-google-fonts/noto-sans-devanagari/700Bold';

/**
 * Noto Sans Devanagari is bundled so Marathi letters, joined letters and vowel signs draw the
 * same on every phone. Only two weights are shipped, to keep the app small.
 */
export const fontFamilies = {
  regular: 'NotoSansDevanagari_400Regular',
  bold: 'NotoSansDevanagari_700Bold',
} as const;

/** Loads the bundled fonts. Returns [loaded, error], like expo-font's useFonts. */
export function useAppFonts() {
  return useFonts({ NotoSansDevanagari_400Regular, NotoSansDevanagari_700Bold });
}
