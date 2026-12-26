import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { fetchCurrentUser, logout as apiLogout } from "@/api";
import { setUnauthorizedHandler } from "@/api/client";
import type { AuthUser } from "@/api/types";
import { clearStoredToken, getStoredToken, setStoredToken } from "./token-store";
import { unregisterStoredPushToken } from "@/notifications/usePushNotifications";

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  hasToken: boolean;
  apiReachable: boolean | null;
  lastError: string | null;
  refreshUser: () => Promise<void>;
  setSession: (token: string, user: AuthUser) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [apiReachable, setApiReachable] = useState<boolean | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const clearLocalSession = useCallback(async () => {
    await clearStoredToken();
    setHasToken(false);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const refreshUser = useCallback(async () => {
    setIsLoading(true);
    setLastError(null);
    try {
      const token = await getStoredToken();
      setHasToken(Boolean(token));
      const currentUser = await fetchCurrentUser();
      setApiReachable(true);
      setUser(currentUser);
      if (token && !currentUser) {
        await clearLocalSession();
      }
    } catch (err) {
      setApiReachable(false);
      setLastError(err instanceof Error ? err.message : "Could not reach API");
    } finally {
      setIsLoading(false);
    }
  }, [clearLocalSession]);

  const setSession = useCallback(async (token: string, nextUser: AuthUser) => {
    await setStoredToken(token);
    setHasToken(true);
    setUser(nextUser);
    setApiReachable(true);
    setLastError(null);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await unregisterStoredPushToken();
      await apiLogout();
    } catch {
      // Clear local session even if server logout fails offline.
    } finally {
      await clearLocalSession();
    }
  }, [clearLocalSession]);

  useEffect(() => {
    setUnauthorizedHandler(clearLocalSession);
    return () => setUnauthorizedHandler(null);
  }, [clearLocalSession]);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        hasToken,
        apiReachable,
        lastError,
        refreshUser,
        setSession,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
