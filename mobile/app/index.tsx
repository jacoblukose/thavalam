import React from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from "react-native";
import { Stack } from "expo-router";
import { APP_CONFIG } from "@/config";
import { useAuth } from "@/auth/AuthProvider";
import { getThemeColors } from "@/theme/colors";

export default function HomeScreen() {
  const colorScheme = useColorScheme();
  const colors = getThemeColors(colorScheme);
  const { user, isLoading, hasToken, apiReachable, lastError, refreshUser } = useAuth();

  const statusText = isLoading
    ? "Checking /api/auth/me..."
    : apiReachable
      ? user
        ? `Signed in as ${user.alias || user.name}`
        : "Connected (401 unauthenticated as expected)"
      : `Unreachable: ${lastError || "Network error"}`;

  const statusColor = isLoading
    ? colors.warning
    : apiReachable
      ? colors.success
      : colors.danger;

  return (
    <>
      <Stack.Screen options={{ title: "Pocket Garage" }} />
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={styles.container}
      >
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.eyebrow, { color: colors.primary }]}>PHASE 1 DEV BUILD</Text>
          <Text style={[styles.title, { color: colors.text }]}>Pocket Garage iOS</Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            Expo scaffold connected to your backend API. Auth and CRUD screens land in Phase 2.
          </Text>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Environment</Text>
          <Row label="Bundle ID" value={APP_CONFIG.bundleIdentifier} textColor={colors.text} mutedColor={colors.textMuted} />
          <Row label="API Base" value={APP_CONFIG.apiBaseUrl} textColor={colors.text} mutedColor={colors.textMuted} />
          <Row label="Keychain Token" value={hasToken ? "Present" : "None"} textColor={colors.text} mutedColor={colors.textMuted} />
          <View style={styles.statusRow}>
            <Text style={[styles.label, { color: colors.textMuted }]}>GET /auth/me</Text>
            <View style={styles.statusRight}>
              {isLoading ? (
                <ActivityIndicator size="small" color={colors.primary} style={styles.spinner} />
              ) : (
                <View style={[styles.dot, { backgroundColor: statusColor }]} />
              )}
              <Text style={[styles.statusText, { color: colors.text }]}>{statusText}</Text>
            </View>
          </View>
        </View>

        <Pressable
          onPress={() => void refreshUser()}
          disabled={isLoading}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: colors.primary, opacity: pressed || isLoading ? 0.75 : 1 },
          ]}
        >
          <Text style={[styles.buttonText, { color: colors.primaryText }]}>
            {isLoading ? "Checking API..." : "Retry GET /api/auth/me"}
          </Text>
        </Pressable>
      </ScrollView>
    </>
  );
}

function Row({
  label,
  value,
  textColor,
  mutedColor,
}: {
  label: string;
  value: string;
  textColor: string;
  mutedColor: string;
}) {
  return (
    <View style={styles.row}>
      <Text style={[styles.label, { color: mutedColor }]}>{label}</Text>
      <Text style={[styles.value, { color: textColor }]} selectable>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    gap: 16,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 18,
    gap: 10,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "600",
    marginBottom: 4,
  },
  row: {
    gap: 2,
    paddingVertical: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  value: {
    fontSize: 14,
    fontWeight: "500",
  },
  statusRow: {
    gap: 6,
    paddingTop: 6,
  },
  statusRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  spinner: {
    width: 10,
    height: 10,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  statusText: {
    fontSize: 14,
    flexShrink: 1,
  },
  button: {
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "700",
  },
});
