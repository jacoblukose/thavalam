import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { ActionSheetModal } from "@/components/ui";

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
  const [pickerOpen, setPickerOpen] = useState(false);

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
    setPickerOpen(true);
  }, []);

  const options = useMemo(
    () =>
      EXPIRY_WINDOW_OPTIONS.map((days) => ({
        label: days === DEFAULT_EXPIRY_WINDOW_DAYS ? `${days} days (Default)` : `${days} days`,
        detail: `Highlight documents expiring within ${days} days`,
        selected: days === windowDays,
        onPress: () => setWindowDays(days),
      })),
    [windowDays, setWindowDays],
  );

  const value = useMemo<ExpiryWindowContextValue>(
    () => ({ windowDays, setWindowDays, promptWindowPicker }),
    [windowDays, setWindowDays, promptWindowPicker],
  );

  return (
    <ExpiryWindowContext.Provider value={value}>
      {children}
      <ActionSheetModal
        visible={pickerOpen}
        title="Renewal Alert Window"
        subtitle="Choose how early upcoming renewals are highlighted."
        options={options}
        onClose={() => setPickerOpen(false)}
      />
    </ExpiryWindowContext.Provider>
  );
}

export function useExpiryWindow(): ExpiryWindowContextValue {
  const ctx = useContext(ExpiryWindowContext);
  if (!ctx) {
    throw new Error("useExpiryWindow must be used within ExpiryWindowProvider");
  }
  return ctx;
}
