import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ActionSheetIOS, Alert, Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

export const EXPIRY_WINDOW_OPTIONS = [7, 14, 30, 60, 90] as const;
export type ExpiryWindowDays = (typeof EXPIRY_WINDOW_OPTIONS)[number];
export const DEFAULT_EXPIRY_WINDOW_DAYS: ExpiryWindowDays = 30;

const EXPIRY_WINDOW_KEY = "pocket_garage_expiry_window_days";

function parseStoredWindow(raw: string | null): ExpiryWindowDays | null {
  if (!raw) return null;
  const num = Number(raw);
  return (EXPIRY_WINDOW_OPTIONS as readonly number[]).includes(num)
    ? (num as ExpiryWindowDays)
    : null;
}

interface ExpiryWindowContextValue {
  windowDays: ExpiryWindowDays;
  setWindowDays: (days: ExpiryWindowDays) => void;
  promptWindowPicker: () => void;
}

const ExpiryWindowContext = createContext<ExpiryWindowContextValue | null>(null);

export function ExpiryWindowProvider({ children }: { children: React.ReactNode }) {
  const [windowDays, setWindowDaysState] = useState<ExpiryWindowDays>(DEFAULT_EXPIRY_WINDOW_DAYS);

  useEffect(() => {
    SecureStore.getItemAsync(EXPIRY_WINDOW_KEY)
      .then((saved) => {
        const parsed = parseStoredWindow(saved);
        if (parsed) setWindowDaysState(parsed);
      })
      .catch(() => {});
  }, []);

  const setWindowDays = useCallback((days: ExpiryWindowDays) => {
    setWindowDaysState(days);
    void SecureStore.setItemAsync(EXPIRY_WINDOW_KEY, String(days)).catch(() => {});
  }, []);

  const promptWindowPicker = useCallback(() => {
    const labels = EXPIRY_WINDOW_OPTIONS.map((days) => {
      const suffix = days === DEFAULT_EXPIRY_WINDOW_DAYS ? " (Default)" : "";
      const active = days === windowDays ? " ✓" : "";
      return `${days} days${suffix}${active}`;
    });

    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: "Document Expiry Alert Window",
          options: [...labels, "Cancel"],
          cancelButtonIndex: labels.length,
        },
        (idx) => {
          const picked = EXPIRY_WINDOW_OPTIONS[idx];
          if (picked) setWindowDays(picked);
        },
      );
    } else {
      Alert.alert(
        "Document Expiry Alert Window",
        "Highlight documents expiring within:",
        [
          ...EXPIRY_WINDOW_OPTIONS.map((days, i) => ({
            text: labels[i],
            onPress: () => setWindowDays(days),
          })),
          { text: "Cancel", style: "cancel" },
        ],
      );
    }
  }, [setWindowDays, windowDays]);

  const value = useMemo<ExpiryWindowContextValue>(
    () => ({ windowDays, setWindowDays, promptWindowPicker }),
    [windowDays, setWindowDays, promptWindowPicker],
  );

  return <ExpiryWindowContext.Provider value={value}>{children}</ExpiryWindowContext.Provider>;
}

export function useExpiryWindow(): ExpiryWindowContextValue {
  const ctx = useContext(ExpiryWindowContext);
  if (!ctx) {
    throw new Error("useExpiryWindow must be used within ExpiryWindowProvider");
  }
  return ctx;
}
