import { useCallback, useEffect, useState } from "react";
import { Platform } from "react-native";
import * as AppleAuthentication from "expo-apple-authentication";
import { GoogleSignin, statusCodes } from "@react-native-google-signin/google-signin";
import { mobileAppleSignIn, mobileGoogleSignIn } from "@/api";
import { APP_CONFIG } from "@/config";
import { useAuth } from "./AuthProvider";

let googleConfigured = false;

function ensureGoogleConfigured() {
  if (googleConfigured) return;
  GoogleSignin.configure({
    ...(Platform.OS === "ios" ? { iosClientId: APP_CONFIG.googleIosClientId } : {}),
    webClientId: APP_CONFIG.googleWebClientId || undefined,
    offlineAccess: false,
  });
  googleConfigured = true;
}

export function useNativeSignIn() {
  const { setSession } = useAuth();
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [signingInWith, setSigningInWith] = useState<"apple" | "google" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS === "ios") {
      AppleAuthentication.isAvailableAsync()
        .then(setAppleAvailable)
        .catch(() => setAppleAvailable(false));
    }
  }, []);

  const signInWithApple = useCallback(async () => {
    if (Platform.OS !== "ios") {
      setError("Sign in with Apple is only available on iOS.");
      return;
    }
    setError(null);
    setSigningInWith("apple");
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });

      if (!credential.identityToken) {
        throw new Error("Apple did not return an identity token.");
      }

      const response = await mobileAppleSignIn({
        identityToken: credential.identityToken,
        fullName: credential.fullName
          ? {
              givenName: credential.fullName.givenName,
              familyName: credential.fullName.familyName,
            }
          : null,
        email: credential.email,
        deviceName: `${Platform.OS} device`,
      });

      await setSession(response.token, response.user);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === "ERR_REQUEST_CANCELED") {
        return;
      }
      setError(err instanceof Error ? err.message : "Apple Sign-In failed");
    } finally {
      setSigningInWith(null);
    }
  }, [setSession]);

  const signInWithGoogle = useCallback(async () => {
    setError(null);
    setSigningInWith("google");
    try {
      ensureGoogleConfigured();
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const result = await GoogleSignin.signIn();
      if (result.type !== "success") {
        return;
      }
      const idToken = result.data.idToken;

      if (!idToken) {
        throw new Error("Google did not return an ID token. Check EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID.");
      }

      const response = await mobileGoogleSignIn(idToken, `${Platform.OS} device`);
      await setSession(response.token, response.user);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === statusCodes.SIGN_IN_CANCELLED || code === statusCodes.IN_PROGRESS) {
        return;
      }
      if (code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        setError("Google Play Services is unavailable or out of date on this device.");
        return;
      }
      setError(err instanceof Error ? err.message : "Google Sign-In failed");
    } finally {
      setSigningInWith(null);
    }
  }, [setSession]);

  return {
    appleAvailable,
    signingInWith,
    error,
    setError,
    signInWithApple,
    signInWithGoogle,
  };
}
