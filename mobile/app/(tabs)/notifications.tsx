import React from "react";
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  clearNotifications,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/api";
import { Badge, Button, EmptyState, ErrorBanner, triggerSuccessHaptic } from "@/components/ui";
import { useExpiryWindow } from "@/settings/ExpiryWindowProvider";
import { fonts } from "@/theme/fonts";
import { useTheme } from "@/theme/ThemeProvider";

export default function NotificationsScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { windowDays } = useExpiryWindow();
  const queryClient = useQueryClient();

  const notifQuery = useQuery({
    queryKey: ["notifications"],
    queryFn: fetchNotifications,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["notifications"] });

  const markReadMut = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: invalidate,
  });

  const markAllMut = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => {
      triggerSuccessHaptic();
      void invalidate();
    },
  });

  const clearMut = useMutation({
    mutationFn: clearNotifications,
    onSuccess: () => {
      triggerSuccessHaptic();
      void invalidate();
    },
  });

  const items = notifQuery.data ?? [];
  const hasUnread = items.some((n) => !n.read);

  return (
    <View style={[styles.root, { backgroundColor: colors.headerBg }]}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={
          <RefreshControl
            refreshing={notifQuery.isRefetching}
            onRefresh={() => void notifQuery.refetch()}
            tintColor={colors.headerInk}
          />
        }
      >
        <View style={[styles.headerBand, { paddingTop: insets.top + 14 }]}>
          <Text style={[styles.screenTitle, { color: colors.headerInk }]}>Alerts</Text>
          <Text style={[styles.eyebrow, { color: colors.headerSub }]}>
            Reminder window: {windowDays} days
          </Text>
        </View>

        <View style={[styles.sheet, { backgroundColor: colors.background }]}>
          {items.length > 0 ? (
            <View style={styles.actions}>
              <Button
                label="Mark all read"
                variant="secondary"
                disabled={!hasUnread}
                loading={markAllMut.isPending}
                onPress={() => markAllMut.mutate()}
                style={styles.actionBtn}
              />
              <Button
                label="Clear all"
                variant="danger"
                loading={clearMut.isPending}
                onPress={() =>
                  Alert.alert("Clear all alerts?", "This removes all notification history.", [
                    { text: "Cancel", style: "cancel" },
                    { text: "Clear", style: "destructive", onPress: () => clearMut.mutate() },
                  ])
                }
                style={styles.actionBtn}
              />
            </View>
          ) : null}

          <ErrorBanner
            message={notifQuery.error instanceof Error ? notifQuery.error.message : null}
          />

          {!notifQuery.isLoading && items.length === 0 ? (
            <EmptyState
              illustration="alerts"
              title="All clear"
              message="Every service interval, renewal alert, and sharing invite is up to date."
            />
          ) : (
            <View style={[styles.list, { borderTopColor: colors.border }]}>
              {items.map((n) => (
                <Pressable
                  key={n.id}
                  onPress={() => {
                    if (!n.read) markReadMut.mutate(n.id);
                  }}
                  style={({ pressed }) => [
                    styles.item,
                    {
                      borderBottomColor: colors.border,
                      backgroundColor: !n.read ? colors.alertBg : "transparent",
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <View style={styles.row}>
                    <Text style={[styles.title, { color: colors.text }]}>{n.title}</Text>
                    {!n.read ? <Badge label="New" tone="warning" /> : null}
                  </View>
                  <Text style={[styles.message, { color: colors.textMuted }]}>{n.message}</Text>
                  <Text style={[styles.time, { color: colors.textMuted }]}>
                    {new Date(n.createdAt).toLocaleString()}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerBand: { paddingHorizontal: 20, paddingBottom: 38, gap: 4 },
  screenTitle: { fontSize: 28, fontFamily: fonts.displayBold, letterSpacing: -0.5 },
  eyebrow: { fontSize: 10.5, fontFamily: fonts.mono },
  sheet: {
    flex: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -20,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 112,
    gap: 14,
  },
  actions: { flexDirection: "row", gap: 8 },
  actionBtn: { flex: 1, minHeight: 38, paddingVertical: 7 },
  list: { borderTopWidth: StyleSheet.hairlineWidth },
  item: {
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  title: { fontSize: 14, fontFamily: fonts.sansMedium, flex: 1 },
  message: { fontSize: 12.5, fontFamily: fonts.sans, lineHeight: 19 },
  time: { fontSize: 10, fontFamily: fonts.mono },
});
