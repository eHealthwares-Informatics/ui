import { useMantineColorScheme } from '@mantine/core';
import { createContext, useContext, useEffect, useMemo } from 'react';

type Theme = 'dark' | 'light' | 'system';
type ResolvedTheme = Exclude<Theme, 'system'>;

const DEFAULT_THEME: Theme = 'system';

type ThemeProviderProps = {
  children: React.ReactNode;
  defaultTheme?: Theme;
};

type ThemeProviderState = {
  defaultTheme: Theme;
  resolvedTheme: ResolvedTheme;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  resetTheme: () => void;
};

const initialState: ThemeProviderState = {
  defaultTheme: DEFAULT_THEME,
  resolvedTheme: 'light',
  theme: DEFAULT_THEME,
  setTheme: () => null,
  resetTheme: () => null,
};

const ThemeContext = createContext<ThemeProviderState>(initialState);

/**
 * Bridges the legacy `useTheme()` context to Mantine's color scheme.
 *
 * There used to be two independent theme stores: Mantine's `colorScheme`
 * (what the Settings → Appearance radio and every Mantine component use) and
 * this provider's own `vite-ui-theme` cookie, which only toggled a `.dark`
 * class on <html>. Switching in Settings therefore re-themed Mantine surfaces
 * but left `.dark`-scoped styles (and anything reading this context) behind.
 *
 * Mantine is now the single source of truth: this provider derives from it and
 * mirrors the resolved scheme onto <html> so custom/Tailwind-style selectors
 * switch together with Mantine.
 */
export function ThemeProvider({ children, defaultTheme = DEFAULT_THEME }: ThemeProviderProps) {
  const { colorScheme, setColorScheme, clearColorScheme } = useMantineColorScheme();

  const theme: Theme = colorScheme === 'auto' ? 'system' : colorScheme;
  const resolvedTheme: ResolvedTheme = useMemo(() => {
    if (theme === 'system') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return theme as ResolvedTheme;
  }, [theme]);

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(resolvedTheme);
  }, [resolvedTheme]);

  const setTheme = (next: Theme) => {
    setColorScheme(next === 'system' ? 'auto' : next);
  };

  const resetTheme = () => {
    clearColorScheme();
  };

  return (
    <ThemeContext
      value={{
        defaultTheme,
        resolvedTheme,
        resetTheme,
        theme,
        setTheme,
      }}
    >
      {children}
    </ThemeContext>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }

  return context;
};
