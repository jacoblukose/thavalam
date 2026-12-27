import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Vehicle } from "@/api/types";
import { Icon } from "@/components/Icon";
import { VehicleIcon } from "@/components/VehicleIcon";
import { fonts, tabularNums } from "@/theme/fonts";
import { useTheme } from "@/theme/ThemeProvider";
import { formatKm, getServiceSummary } from "@/utils/format";

export function VehicleCard({
  vehicle,
  isOwner,
  urgentDocCount,
  onPress,
  onAlertPress,
}: {
  vehicle: Vehicle;
  isOwner: boolean;
  urgentDocCount: number;
  onPress: () => void;
  onAlertPress?: () => void;
}) {
  const { colors } = useTheme();
  const service = getServiceSummary(vehicle);
  const span = Math.max(1, vehicle.serviceIntervalKm || 5000);
  const done = Math.max(0, vehicle.odoKm - vehicle.lastServiceKm);
  const pct = Math.min(100, Math.max(4, Math.round((done / span) * 100)));
  const progressColor =
    service.tone === "danger"
      ? colors.danger
      : service.tone === "warning"
        ? colors.primary
        : colors.primary;
  const serviceColor =
    service.tone === "danger"
      ? colors.danger
      : service.tone === "warning"
        ? colors.primary
        : colors.textMuted;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        {
          backgroundColor: colors.surface,
          borderColor: urgentDocCount > 0 ? `${colors.primary}66` : colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={styles.topRow}>
        <VehicleIcon vehicle={vehicle} color={colors.primary} size={42} />

        <View style={styles.body}>
          <View style={styles.topLine}>
            <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
              {vehicle.nickname}
            </Text>
            {!isOwner ? (
              <Text style={[styles.tag, { color: colors.blue, backgroundColor: `${colors.blue}1F` }]}>
                Shared
              </Text>
            ) : null}
            {vehicle.status !== "owned" ? (
              <Text style={[styles.tag, { color: colors.textMuted, backgroundColor: colors.surfaceElevated }]}>
                {vehicle.status.toUpperCase()}
              </Text>
            ) : null}
            {urgentDocCount > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${urgentDocCount} document alert${urgentDocCount === 1 ? "" : "s"}. Tap to view documents.`}
                hitSlop={8}
                onPress={(e) => {
                  e.stopPropagation();
                  if (onAlertPress) onAlertPress();
                  else onPress();
                }}
                style={[styles.alertPill, { backgroundColor: colors.primarySoft }]}
              >
                <Icon name="alertCircle" size={11} color={colors.primary} />
                <Text style={[styles.alertText, { color: colors.primary }]}>{urgentDocCount}</Text>
              </Pressable>
            ) : null}
          </View>

          <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
            {vehicle.model} · {vehicle.year} · {vehicle.fuelType.toUpperCase()}
          </Text>
        </View>

        <Icon name="chevronRight" size={18} color={colors.textMuted} />
      </View>

      <View style={styles.statsRow}>
        <Text style={[styles.odo, { color: colors.text }]}>{formatKm(vehicle.odoKm)}</Text>
        <Text style={[styles.serviceText, { color: serviceColor }]} numberOfLines={1}>
          {service.label.replace("Next service at ", "Next svc ").replace("Service overdue ", "Overdue ")}
        </Text>
      </View>

      <View style={[styles.progressTrack, { backgroundColor: colors.surfaceElevated }]}>
        <View
          style={[
            styles.progressFill,
            {
              width: `${pct}%`,
              backgroundColor: progressColor,
            },
          ]}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 10,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  body: {
    flex: 1,
    gap: 2,
  },
  topLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  title: {
    fontSize: 17,
    fontFamily: fonts.displaySemiBold,
    flexShrink: 1,
  },
  tag: {
    fontSize: 10,
    fontFamily: fonts.sansSemiBold,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: "hidden",
  },
  alertPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  alertText: {
    fontSize: 10,
    fontFamily: fonts.monoMedium,
    ...tabularNums,
  },
  meta: {
    fontSize: 11,
    fontFamily: fonts.sans,
  },
  chevron: {
    fontSize: 22,
    lineHeight: 22,
    fontFamily: fonts.sans,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  odo: {
    fontSize: 12,
    fontFamily: fonts.monoMedium,
    ...tabularNums,
  },
  serviceText: {
    fontSize: 11,
    fontFamily: fonts.mono,
    flexShrink: 1,
    ...tabularNums,
  },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
  },
});
