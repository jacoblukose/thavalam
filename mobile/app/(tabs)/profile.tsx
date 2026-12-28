import React, { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { deleteAccount, fetchUserDataExportText, updateProfile } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { getStoredToken } from "@/auth/token-store";
import {
  Button,
  ErrorBanner,
  SelectRow,
  triggerLightHaptic,
  triggerSuccessHaptic,
} from "@/components/ui";
import { EXPIRY_WINDOW_OPTIONS, useExpiryWindow } from "@/settings/ExpiryWindowProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, tabularNums } from "@/theme/fonts";
import { VALID_CURRENCIES, VALID_TIMEZONES } from "@/utils/format";

const CURRENCY_LABELS: Record<(typeof VALID_CURRENCIES)[number], string> = {
  INR: "Indian Rupee (₹)",
  USD: "US Dollar ($)",
  EUR: "Euro (€)",
  GBP: "British Pound (£)",
  AED: "UAE Dirham (AED)",
  AUD: "Australian Dollar (A$)",
  CAD: "Canadian Dollar (C$)",
  SGD: "Singapore Dollar (S$)",
  JPY: "Japanese Yen (¥)",
};

const CURRENCY_OPTIONS = VALID_CURRENCIES.map((c) => ({
  value: c,
  label: c,
  detail: CURRENCY_LABELS[c],
}));

const TIMEZONE_OPTIONS = VALID_TIMEZONES.map((tz) => {
  const [region, city] = tz.split("/");
  return {
    value: tz,
    label: city?.replace(/_/g, " ") || tz,
    detail: region,
  };
});

export default function ProfileScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { windowDays, setWindowDays } = useExpiryWindow();
  const { user, setSession, signOut } = useAuth();
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  const initials = (user.alias || user.name || "PG")
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  const handlePreference = async (updates: { currency?: string; timezone?: string }) => {
    setError(null);
    setSaving(true);
    try {
      const updated = await updateProfile(updates);
      const token = await getStoredToken();
      if (token) await setSession(token, updated);
      triggerSuccessHaptic();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update preferences.");
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    setError(null);
    setExporting(true);
    try {
      const json = await fetchUserDataExportText();
      const file = new File(Paths.cache, `pocket-garage-data-${Date.now()}.json`);
      file.write(json);
      const target = file.uri;
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(target, {
          mimeType: "application/json",
          dialogTitle: "Export Pocket Garage Data",
        });
      } else {
        Alert.alert("Export ready", `Saved to ${target}`);
      }
      triggerSuccessHaptic();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not export data.");
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      "Delete account?",
      "This permanently deletes your vehicles, service records, fuel logs, build notes, and uploaded documents.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Continue",
          style: "destructive",
          onPress: () => {
            Alert.alert(
              "Final confirmation",
              "This cannot be undone. Delete your Pocket Garage account now?",
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Delete permanently",
                  style: "destructive",
                  onPress: async () => {
                    setDeleting(true);
                    setError(null);
                    try {
                      await deleteAccount();
                      await signOut();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Account deletion failed.");
                    } finally {
                      setDeleting(false);
                    }
                  },
                },
              ],
            );
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.headerBg }]}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }}>
        {/* Full-bleed Sage Identity Header */}
        <View style={[styles.headerBand, { paddingTop: insets.top + 18 }]}>
          <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
            <Text style={[styles.avatarText, { color: colors.primaryText }]}>{initials}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[styles.alias, { color: colors.headerInk }]}>
              {user.alias || user.name}
            </Text>
            <Text style={[styles.email, { color: colors.headerSub }]}>{user.email}</Text>
          </View>
        </View>

        {/* Rising Linen Beige Sheet */}
        <View style={[styles.sheet, { backgroundColor: colors.background }]}>
          <ErrorBanner message={error} />

          <View style={styles.section}>
            <Text style={[styles.eyebrow, { color: colors.sageText }]}>REMINDER WINDOW</Text>
            <View style={styles.windowRow}>
              {EXPIRY_WINDOW_OPTIONS.map((days) => {
                const active = days === windowDays;
                return (
                  <Pressable
                    key={days}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      triggerLightHaptic();
                      setWindowDays(days);
                    }}
                    style={({ pressed }) => [
                      styles.windowChip,
                      {
                        backgroundColor: active ? colors.primary : colors.background,
                        borderColor: active ? colors.primary : colors.borderStrong,
                        borderWidth: active ? 0 : StyleSheet.hairlineWidth * 1.4,
                        opacity: pressed ? 0.78 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.windowChipText,
                        { color: active ? colors.primaryText : colors.text },
                      ]}
                    >
                      {days}d
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.section}>
            <Text style={[styles.eyebrow, { color: colors.sageText }]}>
              PREFERENCES{saving ? " (SAVING...)" : ""}
            </Text>
            <SelectRow
              label="Currency"
              value={user.currency as (typeof VALID_CURRENCIES)[number]}
              options={CURRENCY_OPTIONS}
              onChange={(currency) => void handlePreference({ currency })}
            />
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <SelectRow
              label="Timezone"
              value={user.timezone as (typeof VALID_TIMEZONES)[number]}
              options={TIMEZONE_OPTIONS}
              onChange={(timezone) => void handlePreference({ timezone })}
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={[styles.section, { gap: 10 }]}>
            <Text style={[styles.eyebrow, { color: colors.sageText }]}>DATA & ACCOUNT</Text>
            <Button
              label="Download My Data (JSON)"
              variant="secondary"
              loading={exporting}
              onPress={() => void handleExport()}
            />
            <Button
              label="Sign Out"
              variant="secondary"
              onPress={() => void signOut()}
            />
            <Button
              label="Delete Account"
              variant="danger"
              loading={deleting}
              onPress={handleDeleteAccount}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerBand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 20,
    paddingBottom: 38,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 16, fontFamily: fonts.sansSemiBold },
  alias: { fontSize: 22, fontFamily: fonts.displayBold, letterSpacing: -0.3 },
  email: { fontSize: 12, fontFamily: fonts.mono },
  sheet: {
    flex: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -20,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 128,
    gap: 18,
  },
  section: { gap: 10 },
  eyebrow: {
    fontSize: 9.5,
    fontFamily: fonts.mono,
    letterSpacing: 0.7,
  },
  windowRow: {
    flexDirection: "row",
    gap: 8,
  },
  windowChip: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    height: 36,
    borderRadius: 7,
  },
  windowChipText: {
    fontSize: 12,
    fontFamily: fonts.sansMedium,
    ...tabularNums,
  },
  divider: { height: StyleSheet.hairlineWidth },
});
