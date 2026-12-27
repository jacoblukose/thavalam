import React from "react";
import { Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as AppleAuthentication from "expo-apple-authentication";
import { APP_CONFIG } from "@/config";
import { useNativeSignIn } from "@/auth/useNativeSignIn";
import { Button, Card, ErrorBanner } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";

export default function AuthScreen() {
  const { colors, isDark } = useTheme();
  const {
    appleAvailable,
    signingInWith,
    error,
    signInWithApple,
    signInWithGoogle,
  } = useNativeSignIn();

  const busy = signingInWith !== null;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.container}>
        <View style={styles.hero}>
          <Text style={[styles.eyebrow, { color: colors.primary }]}>POCKET GARAGE</Text>
          <Text style={[styles.title, { color: colors.text }]}>
            Every service, fill-up & policy in one place.
          </Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            Track maintenance intervals, fuel efficiency, build notes, and expiry alerts across your entire garage.
          </Text>
        </View>

        <Card style={styles.authCard}>
          <ErrorBanner message={error} />

          {Platform.OS === "ios" ? (
            appleAvailable ? (
              <AppleAuthentication.AppleAuthenticationButton
                buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                buttonStyle={
                  isDark
                    ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
                    : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
                }
                cornerRadius={12}
                style={styles.appleButton}
                onPress={() => {
                  if (!busy) void signInWithApple();
                }}
              />
            ) : (
              <Button
                label="Sign in with Apple"
                variant="secondary"
                loading={signingInWith === "apple"}
                disabled={busy}
                onPress={() => void signInWithApple()}
              />
            )
          ) : null}

          <Button
            label="Continue with Google"
            variant="secondary"
            loading={signingInWith === "google"}
            disabled={busy}
            onPress={() => void signInWithGoogle()}
          />
        </Card>

        <View style={styles.legal}>
          <Text style={[styles.legalText, { color: colors.textMuted }]}>
            By signing in, you agree to our{" "}
          </Text>
          <View style={styles.legalLinks}>
            <Pressable onPress={() => void Linking.openURL(APP_CONFIG.privacyUrl)}>
              <Text style={[styles.link, { color: colors.primary }]}>Privacy Policy</Text>
            </Pressable>
            <Text style={[styles.legalText, { color: colors.textMuted }]}> • </Text>
            <Pressable onPress={() => void Linking.openURL(APP_CONFIG.termsUrl)}>
              <Text style={[styles.link, { color: colors.primary }]}>Terms of Service</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: {
    flex: 1,
    justifyContent: "space-between",
    padding: 24,
  },
  hero: {
    marginTop: 56,
    gap: 12,
  },
  eyebrow: {
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  title: {
    fontSize: 34,
    fontWeight: "800",
    lineHeight: 40,
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 24,
  },
  authCard: {
    gap: 12,
    padding: 18,
  },
  appleButton: {
    width: "100%",
    height: 48,
  },
  legal: {
    alignItems: "center",
    gap: 4,
    paddingBottom: 12,
  },
  legalText: {
    fontSize: 12,
  },
  legalLinks: {
    flexDirection: "row",
    alignItems: "center",
  },
  link: {
    fontSize: 12,
    fontWeight: "600",
  },
});
