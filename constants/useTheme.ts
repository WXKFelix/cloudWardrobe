import { useAppStore } from '@/store/useAppStore';
import { colors, darkColors } from './theme';

export function useThemeColors() {
  return useAppStore((state) => state.settings.darkMode) ? darkColors : colors;
}

export function createThemedStyles<T>(build: (palette: typeof colors) => T) {
  const light = build(colors);
  const dark = build(darkColors);
  return function useThemedStyles() {
    const palette = useThemeColors();
    return { colors: palette, styles: palette === darkColors ? dark : light };
  };
}
