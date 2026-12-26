import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Vehicle } from "@/api/types";
import { VehicleIcon } from "@/components/VehicleIcon";
import { useTheme } from "@/theme/ThemeProvider";
import { formatKm, getServiceSummary } from "@/utils/format";

export function VehicleCard({
  vehicle,
  isOwner,
  urgentDocCount,
  onPress,
}: {
  vehicle: Vehicle;
  isOwner: boolean;
  urgentDocCount: number;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const service = getServiceSummary(vehicle);
  const healthColor =
    vehicle.health >= 70
      ? colors.success
      : vehicle.health >= 40
        ? colors.warning
        : colors.danger;
  const serviceColor =
    service.tone === "danger"
      ? colors.danger
      : service.tone === "warning"
        ? colors.warning
        : colors.textMuted;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        {
          backgroundColor: colors.surface,
          borderColor: urgentDocCount > 0 ? `${colors.warning}55` : colors.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <VehicleIcon vehicle={vehicle} color={healthColor} size={44} />

      <View style={styles.body}>
        <View style={styles.topLine}>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
            {vehicle.nickname}
          </Text>
          {!isOwner ? (
            <Text style={[styles.tag, { color: colors.primary, backgroundColor: `${colors.primary}1F` }]}>
              Shared
            </Text>
          ) : null}
          {vehicle.status !== "owned" ? (
            <Text style={[styles.tag, { color: colors.textMuted, backgroundColor: colors.surfaceElevated }]}>
              {vehicle.status.toUpperCase()}
            </Text>
          ) : null}
          {urgentDocCount > 0 ? (
            <View style={[styles.alertPill, { backgroundColor: `${colors.danger}22` }]}>
              <Text style={[styles.alertText, { color: colors.danger }]}>! {urgentDocCount}</Text>
            </View>
          ) : null}
        </View>

        <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
          {vehicle.model} · {vehicle.year} · {formatKm(vehicle.odoKm)} · {vehicle.fuelType.toUpperCase()}
        </Text>

        <View style={styles.bottomLine}>
          <View style={[styles.healthTrack, { backgroundColor: colors.surfaceElevated }]}>
            <View
              style={[
                styles.healthFill,
                {
                  width: `${Math.max(0, Math.min(100, vehicle.health))}%`,
                  backgroundColor: healthColor,
                },
              ]}
            />
          </View>
          <Text style={[styles.healthPct, { color: healthColor }]}>{vehicle.health}%</Text>
          <Text style={[styles.serviceText, { color: serviceColor }]} numberOfLines={1}>
            {service.label.replace("Next service at ", "Svc ").replace("Service overdue ", "Overdue ")}
          </Text>
        </View>
      </View>

      <Text style={[styles.chevron, { color: colors.textMuted }]}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 12,
  },
  body: {
    flex: 1,
    gap: 4,
  },
  topLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    flexShrink: 1,
  },
  tag: {
    fontSize: 10,
    fontWeight: "700",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: "hidden",
  },
  alertPill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 999,
  },
  alertText: {
    fontSize: 10,
    fontWeight: "800",
  },
  meta: {
    fontSize: 12,
    fontWeight: "500",
  },
  bottomLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 2,
  },
  healthTrack: {
    width: 48,
    height: 4,
    borderRadius: 999,
    overflow: "hidden",
  },
  healthFill: {
    height: "100%",
    borderRadius: 999,
  },
  healthPct: {
    fontSize: 11,
    fontWeight: "700",
  },
  serviceText: {
    fontSize: 11,
    fontWeight: "500",
    flexShrink: 1,
  },
  chevron: {
    fontSize: 22,
    lineHeight: 22,
    fontWeight: "400",
  },
});
