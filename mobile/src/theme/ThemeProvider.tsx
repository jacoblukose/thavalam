import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Appearance, useColorScheme } from "react-native";
import * as SecureStore from "expo-secure-store";
import { darkColors, lightColors, type ThemeColors } from "./colors";

export type ThemeMode = "dark" | "light" | "system";

const THEME_KEY = "pocket_garage_theme_mode";

function getSystemScheme(): "light" | "dark" {
  return Appearance.getColorScheme() === "light" ? "light" : "dark";
}

interface ThemeContextValue {
  mode: ThemeMode;
  isDark: boolean;
  colors: ThemeColors;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const hookScheme = useColorScheme();
  const [systemScheme, setSystemScheme] = useState<"light" | "dark">(getSystemScheme);
  const [mode, setModeState] = useState<ThemeMode>("dark");

  useEffect(() => {
    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      setSystemScheme(colorScheme === "light" ? "light" : "dark");
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (hookScheme === "light" || hookScheme === "dark") {
      setSystemScheme(hookScheme);
    }
  }, [hookScheme]);

  useEffect(() => {
    SecureStore.getItemAsync(THEME_KEY)
      .then((saved) => {
        if (saved === "dark" || saved === "light" || saved === "system") {
          setModeState(saved);
          if (typeof Appearance.setColorScheme === "function") {
            Appearance.setColorScheme(saved === "system" ? "auto" : saved);
          }
          if (saved === "system") {
            setSystemScheme(getSystemScheme());
          }
        }
      })
      .catch(() => {});
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    if (typeof Appearance.setColorScheme === "function") {
      // Pass 'auto' in RN 0.88+ to clear any override and follow the iPhone's setting.
      Appearance.setColorScheme(next === "system" ? "auto" : next);
    }
    if (next === "system") {
      setSystemScheme(getSystemScheme());
    }
    void SecureStore.setItemAsync(THEME_KEY, next).catch(() => {});
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const resolved = mode === "system" ? systemScheme : mode;
    return {
      mode,
      isDark: resolved === "dark",
      colors: resolved === "dark" ? darkColors : lightColors,
      setMode,
    };
  }, [mode, systemScheme, setMode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      mode: "dark",
      isDark: true,
      colors: darkColors,
      setMode: () => {},
    };
  }
  return ctx;
}

export { darkColors, lightColors, type ThemeColors };
