import React from "react";
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  clearNotifications,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/api";
import { Badge, Button, Card, EmptyState, ErrorBanner, triggerSuccessHaptic } from "@/components/ui";
import { fonts } from "@/theme/fonts";
import { useTheme } from "@/theme/ThemeProvider";

export default function NotificationsScreen() {
  const { colors } = useTheme();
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
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={notifQuery.isRefetching}
          onRefresh={() => void notifQuery.refetch()}
          tintColor={colors.primary}
        />
      }
    >
      <View style={styles.screenHeader}>
        <Text style={[styles.eyebrow, { color: colors.textMuted }]}>Renewal feed</Text>
        <Text style={[styles.screenTitle, { color: colors.text }]}>Alerts</Text>
      </View>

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
          title="All clear on track"
          message="Every service interval, renewal alert, and sharing invite is up to date."
        />
      ) : (
        items.map((n) => (
          <Pressable
            key={n.id}
            onPress={() => {
              if (!n.read) markReadMut.mutate(n.id);
            }}
          >
            <Card style={!n.read ? { borderColor: colors.primary } : undefined}>
              <View style={styles.row}>
                <Text style={[styles.title, { color: colors.text }]}>{n.title}</Text>
                {!n.read ? <Badge label="New" tone="primary" /> : null}
              </View>
              <Text style={[styles.message, { color: colors.textMuted }]}>{n.message}</Text>
              <Text style={[styles.time, { color: colors.textMuted }]}>
                {new Date(n.createdAt).toLocaleString()}
              </Text>
            </Card>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, paddingBottom: 32 },
  screenHeader: { gap: 1 },
  eyebrow: { fontSize: 11, fontFamily: fonts.sansMedium },
  screenTitle: { fontSize: 26, fontFamily: fonts.displaySemiBold, letterSpacing: -0.3 },
  actions: { flexDirection: "row", gap: 8 },
  actionBtn: { flex: 1, minHeight: 40, paddingVertical: 8 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  title: { fontSize: 15, fontFamily: fonts.sansSemiBold, flex: 1 },
  message: { fontSize: 14, fontFamily: fonts.sans, lineHeight: 20 },
  time: { fontSize: 11, fontFamily: fonts.mono },
});
