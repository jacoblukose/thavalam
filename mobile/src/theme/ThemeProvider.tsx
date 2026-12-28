import React, { createContext, useContext, useEffect, useMemo } from "react";
import { Appearance } from "react-native";
import { darkColors, lightColors, type ThemeColors } from "./colors";

export type ThemeMode = "dark" | "light" | "system";

interface ThemeContextValue {
  mode: ThemeMode;
  isDark: boolean;
  colors: ThemeColors;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/**
 * Sage & Honey is intentionally light-only; keeping this provider signature
 * avoids breaking callers while pinning the app to the warm linen daylight theme.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (typeof Appearance.setColorScheme === "function") {
      try {
        Appearance.setColorScheme("light");
      } catch {
        // ignore if unsupported
      }
    }
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    return {
      mode: "light",
      isDark: false,
      colors: lightColors,
      setMode: () => {},
    };
  }, []);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      mode: "light",
      isDark: false,
      colors: lightColors,
      setMode: () => {},
    };
  }
  return ctx;
}

export { darkColors, lightColors, type ThemeColors };
