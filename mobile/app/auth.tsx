import React from "react";
import { Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as AppleAuthentication from "expo-apple-authentication";
import { APP_CONFIG } from "@/config";
import { useNativeSignIn } from "@/auth/useNativeSignIn";
import { Icon } from "@/components/Icon";
import { LogoMark } from "@/components/LogoMark";
import { Button, ErrorBanner } from "@/components/ui";
import { fonts, tabularNums } from "@/theme/fonts";
import { useTheme } from "@/theme/ThemeProvider";

const PREVIEW_ROWS = [
  { icon: "bike" as const, title: "Continental GT 650", meta: "14,280 / 15,000 km", status: "720 km", pct: 95, tone: "honey" as const },
  { icon: "scooter" as const, title: "River Indie EV", meta: "₹0.42 / km avg", status: "Healthy", pct: 57, tone: "sage" as const },
  { icon: "car" as const, title: "VW Polo GT TSI", meta: "PUC expires in 9d", status: "Due", pct: 96, tone: "apricot" as const },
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
      <View style={[styles.hero, { paddingTop: insets.top + 34 }]}>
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
          <Text style={[styles.eyebrow, { color: colors.sageText }]}>YOUR GARAGE, ORGANISED</Text>
          <View style={[styles.hairline, { backgroundColor: colors.border }]} />
          {PREVIEW_ROWS.map((row) => {
            const tileBg =
              row.tone === "honey"
                ? colors.primary
                : row.tone === "apricot"
                  ? colors.apricot
                  : colors.sageSoft;
            const barColor =
              row.tone === "honey"
                ? colors.primary
                : row.tone === "apricot"
                  ? colors.apricot
                  : colors.sage;
            const iconColor = row.tone === "sage" ? colors.sageText : colors.primaryText;
            const statusColor = row.tone === "sage" ? colors.sageText : colors.danger;
            return (
              <View key={row.title} style={[styles.previewRow, { borderBottomColor: colors.border }]}>
                <View style={styles.previewTop}>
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
                    <Text style={[styles.rowMeta, { color: colors.textMuted }]}>{row.meta}</Text>
                  </View>
                  <Text style={[styles.rowStatus, { color: statusColor }]}>{row.status}</Text>
                </View>
                <View style={[styles.track, { backgroundColor: colors.surfaceElevated }]}>
                  <View style={[styles.fill, { width: `${row.pct}%`, backgroundColor: barColor }]} />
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
    paddingBottom: 42,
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
    paddingTop: 28,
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
  previewRow: {
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  previewTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconTile: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  rowTitle: {
    fontSize: 14,
    fontFamily: fonts.sansMedium,
  },
  rowMeta: {
    fontSize: 10.5,
    fontFamily: fonts.mono,
    ...tabularNums,
  },
  rowStatus: {
    fontSize: 11.5,
    fontFamily: fonts.sansMedium,
  },
  track: {
    height: 2.5,
    borderRadius: 1.25,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 1.25,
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
