import React from "react";
import { Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as AppleAuthentication from "expo-apple-authentication";
import { APP_CONFIG } from "@/config";
import { useNativeSignIn } from "@/auth/useNativeSignIn";
import { LogoMark } from "@/components/LogoMark";
import { ThemedIllustration } from "@/components/ThemedIllustration";
import { Button, Card, ErrorBanner } from "@/components/ui";
import { fonts } from "@/theme/fonts";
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
          <View style={styles.brandRow}>
            <View
              style={[
                styles.brandBadge,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <LogoMark size={22} color={colors.primary} />
            </View>
            <Text style={[styles.eyebrow, { color: colors.text }]}>Pocket Garage</Text>
          </View>
          <Text style={[styles.title, { color: colors.text }]}>
            Every ride, cared for gracefully.
          </Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            Track maintenance intervals, fuel efficiency, build notes, and expiry alerts across your entire garage.
          </Text>
          <ThemedIllustration
            name="heroGarage"
            resizeMode="cover"
            borderRadius={20}
            style={styles.heroArt}
          />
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
                cornerRadius={999}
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
            <Text style={[styles.legalText, { color: colors.textMuted }]}> · </Text>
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
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 16,
  },
  hero: {
    gap: 10,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 4,
  },
  brandBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  eyebrow: {
    fontSize: 18,
    fontFamily: fonts.displaySemiBold,
    letterSpacing: -0.2,
  },
  title: {
    fontSize: 34,
    fontFamily: fonts.displaySemiBold,
    lineHeight: 37,
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 15,
    fontFamily: fonts.sans,
    lineHeight: 22,
  },
  heroArt: {
    width: "100%",
    height: 205,
    marginTop: 12,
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
    paddingBottom: 8,
  },
  legalText: {
    fontSize: 12,
    fontFamily: fonts.sans,
  },
  legalLinks: {
    flexDirection: "row",
    alignItems: "center",
  },
  link: {
    fontSize: 12,
    fontFamily: fonts.sansSemiBold,
  },
});
