import React, { useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { deleteAccount, fetchUserDataExportText, updateProfile } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { getStoredToken } from "@/auth/token-store";
import {
  Button,
  Card,
  ChipSelector,
  ErrorBanner,
  SelectRow,
  triggerSuccessHaptic,
} from "@/components/ui";
import { useTheme, type ThemeMode } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/fonts";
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
const THEME_OPTIONS: Array<{ value: ThemeMode; label: string }> = [
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
  { value: "system", label: "System" },
];

export default function ProfileScreen() {
  const { colors, mode, setMode } = useTheme();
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
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      <ErrorBanner message={error} />

      <Card style={styles.identityCard}>
        <View
          style={[
            styles.avatar,
            { backgroundColor: user.avatarColor || colors.primary },
          ]}
        >
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.alias, { color: colors.text }]}>{user.alias || user.name}</Text>
          <Text style={[styles.name, { color: colors.textMuted }]}>{user.name}</Text>
          <Text style={[styles.email, { color: colors.textMuted }]}>{user.email}</Text>
        </View>
      </Card>

      <Card>
        <ChipSelector
          label="Appearance"
          options={THEME_OPTIONS}
          value={mode}
          onChange={setMode}
        />
      </Card>

      <Card style={styles.prefsCard}>
        <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 4 }]}>
          Preferences{saving ? " (Saving...)" : ""}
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
      </Card>

      <Card style={{ gap: 10 }}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Data & Account</Text>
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
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, paddingBottom: 36 },
  identityCard: { flexDirection: "row", alignItems: "center", gap: 14 },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#FFFFFF", fontSize: 20, fontFamily: fonts.displayBold },
  alias: { fontSize: 21, fontFamily: fonts.displaySemiBold },
  name: { fontSize: 13, fontFamily: fonts.sans },
  email: { fontSize: 12, fontFamily: fonts.mono },
  sectionTitle: { fontSize: 16, fontFamily: fonts.displaySemiBold },
  prefsCard: { gap: 8 },
  divider: { height: StyleSheet.hairlineWidth },
});
