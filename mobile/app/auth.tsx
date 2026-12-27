import React from "react";
import { Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as AppleAuthentication from "expo-apple-authentication";
import { APP_CONFIG } from "@/config";
import { useNativeSignIn } from "@/auth/useNativeSignIn";
import { Icon } from "@/components/Icon";
import { LogoMark } from "@/components/LogoMark";
import { Button, ErrorBanner } from "@/components/ui";
import { fonts } from "@/theme/fonts";
import { useTheme } from "@/theme/ThemeProvider";

const CAPABILITIES = [
  {
    icon: "bike" as const,
    title: "Service history & intervals",
    desc: "Log workshop visits, parts, and km until next service.",
    tone: "honey" as const,
  },
  {
    icon: "scooter" as const,
    title: "Fuel & EV efficiency",
    desc: "Track fill-ups, charges, and real cost trends over time.",
    tone: "sage" as const,
  },
  {
    icon: "car" as const,
    title: "Paperwork & renewal alerts",
    desc: "Keep insurance and PUC copies handy with 7d–90d reminders.",
    tone: "apricot" as const,
  },
];

export default function AuthScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const {
    appleAvailable,
    signingInWith,
    error,
    signInWithApple,
    signInWithGoogle,
  } = useNativeSignIn();

  const busy = signingInWith !== null;

  return (
    <View style={[styles.root, { backgroundColor: colors.headerBg }]}>
      {/* Full-bleed Sage Hero Band */}
      <View style={[styles.hero, { paddingTop: insets.top + 38 }]}>
        <View style={styles.archDecor} pointerEvents="none" />
        <View style={[styles.logoTile, { backgroundColor: colors.primary }]}>
          <LogoMark size={26} color={colors.primaryText} />
        </View>
        <Text style={[styles.title, { color: colors.headerInk }]}>Pocket Garage</Text>
        <Text style={[styles.subtitle, { color: colors.headerSub }]}>
          A warm, quiet logbook for every car, motorcycle, and EV you own.
        </Text>
      </View>

      {/* Rising Linen Beige Sheet */}
      <View
        style={[
          styles.sheet,
          { backgroundColor: colors.background, paddingBottom: Math.max(insets.bottom, 18) + 8 },
        ]}
      >
        <View>
          <Text style={[styles.eyebrow, { color: colors.sageText }]}>EVERYTHING IN ONE PLACE</Text>
          <View style={[styles.hairline, { backgroundColor: colors.border }]} />
          {CAPABILITIES.map((row) => {
            const tileBg =
              row.tone === "honey"
                ? colors.primary
                : row.tone === "apricot"
                  ? colors.apricot
                  : colors.sageSoft;
            const iconColor = row.tone === "sage" ? colors.sageText : colors.primaryText;
            return (
              <View key={row.title} style={[styles.capRow, { borderBottomColor: colors.border }]}>
                <View
                  style={[
                    styles.iconTile,
                    {
                      backgroundColor: tileBg,
                      borderColor: row.tone === "sage" ? colors.sageSoftBorder : "transparent",
                      borderWidth: row.tone === "sage" ? StyleSheet.hairlineWidth : 0,
                    },
                  ]}
                >
                  <Icon name={row.icon} size={18} color={iconColor} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.rowTitle, { color: colors.text }]}>{row.title}</Text>
                  <Text style={[styles.rowMeta, { color: colors.textMuted }]}>{row.desc}</Text>
                </View>
              </View>
            );
          })}
        </View>

        <View style={styles.actions}>
          <ErrorBanner message={error} />

          {Platform.OS === "ios" ? (
            appleAvailable ? (
              <AppleAuthentication.AppleAuthenticationButton
                buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                cornerRadius={9}
                style={styles.appleButton}
                onPress={() => {
                  if (!busy) void signInWithApple();
                }}
              />
            ) : (
              <Button
                label="Sign in with Apple"
                variant="primary"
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

          <View style={styles.legal}>
            <Text style={[styles.legalText, { color: colors.textMuted }]}>
              Private by default ·{" "}
            </Text>
            <Pressable onPress={() => void Linking.openURL(APP_CONFIG.privacyUrl)}>
              <Text style={[styles.link, { color: colors.sageText }]}>Privacy</Text>
            </Pressable>
            <Text style={[styles.legalText, { color: colors.textMuted }]}> · </Text>
            <Pressable onPress={() => void Linking.openURL(APP_CONFIG.termsUrl)}>
              <Text style={[styles.link, { color: colors.sageText }]}>Terms</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  hero: {
    paddingHorizontal: 26,
    paddingBottom: 46,
    gap: 10,
    overflow: "hidden",
  },
  archDecor: {
    position: "absolute",
    right: -46,
    top: 42,
    width: 170,
    height: 220,
    borderRadius: 85,
    borderWidth: 1.2,
    borderColor: "rgba(255,255,255,0.16)",
  },
  logoTile: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  title: {
    fontSize: 30,
    fontFamily: fonts.displayBold,
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 15.5,
    fontFamily: fonts.sans,
    lineHeight: 22,
    maxWidth: 300,
  },
  sheet: {
    flex: 1,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    marginTop: -22,
    paddingHorizontal: 26,
    paddingTop: 30,
    justifyContent: "space-between",
  },
  eyebrow: {
    fontSize: 10,
    fontFamily: fonts.mono,
    letterSpacing: 0.7,
    marginBottom: 14,
  },
  hairline: {
    height: StyleSheet.hairlineWidth,
  },
  capRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 13,
  },
  iconTile: {
    width: 36,
    height: 36,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  rowTitle: {
    fontSize: 14.5,
    fontFamily: fonts.sansMedium,
  },
  rowMeta: {
    fontSize: 12.5,
    fontFamily: fonts.sans,
    lineHeight: 18,
  },
  actions: {
    gap: 11,
    paddingTop: 14,
  },
  appleButton: {
    width: "100%",
    height: 46,
  },
  legal: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 4,
  },
  legalText: {
    fontSize: 11.5,
    fontFamily: fonts.sans,
  },
  link: {
    fontSize: 11.5,
    fontFamily: fonts.sansMedium,
  },
});
