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

  const isDue = urgentDocCount > 0 || service.tone === "danger";
  const isWarning = !isDue && service.tone === "warning";

  const iconTintBg = isDue
    ? colors.apricot
    : isWarning
      ? colors.primary
      : colors.sageSoft;
  const iconColor = isDue || isWarning ? colors.primaryText : colors.sageText;
  const progressColor = isDue
    ? colors.apricot
    : isWarning
      ? colors.primary
      : colors.sage;
  const statusColor = isDue || isWarning ? colors.danger : colors.sageText;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          borderBottomColor: colors.border,
          opacity: pressed ? 0.72 : 1,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View
          style={[
            styles.iconWrap,
            {
              backgroundColor: iconTintBg,
              borderColor: !isDue && !isWarning ? colors.sageSoftBorder : "transparent",
              borderWidth: !isDue && !isWarning ? StyleSheet.hairlineWidth : 0,
            },
          ]}
        >
          <VehicleIcon vehicle={vehicle} color={iconColor} size={36} bare />
        </View>

        <View style={styles.body}>
          <View style={styles.topLine}>
            <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
              {vehicle.nickname}
            </Text>
            {!isOwner ? (
              <Text style={[styles.tag, { color: colors.sageText, backgroundColor: colors.sageSoft }]}>
                Shared
              </Text>
            ) : null}
          </View>
          <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
            {vehicle.model} · {vehicle.year}
          </Text>
        </View>

        <View style={styles.rightCol}>
          {urgentDocCount > 0 ? (
            <Pressable
              hitSlop={8}
              onPress={(e) => {
                e.stopPropagation();
                if (onAlertPress) onAlertPress();
                else onPress();
              }}
            >
              <Text style={[styles.statusText, { color: statusColor }]}>
                {urgentDocCount} due
              </Text>
            </Pressable>
          ) : (
            <Text style={[styles.statusText, { color: statusColor }]} numberOfLines={1}>
              {service.label
                .replace("Next service at ", "Svc ")
                .replace("Service overdue ", "Overdue ")}
            </Text>
          )}
          <Icon name="chevronRight" size={14} color={colors.textMuted} />
        </View>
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

      <Text style={[styles.odo, { color: colors.textMuted }]}>
        {formatKm(vehicle.odoKm)} / {formatKm(vehicle.nextServiceKm || vehicle.lastServiceKm + span)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 9,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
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
    fontSize: 14.5,
    fontFamily: fonts.sansMedium,
    flexShrink: 1,
  },
  tag: {
    fontSize: 9.5,
    fontFamily: fonts.sansMedium,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
    overflow: "hidden",
  },
  meta: {
    fontSize: 11.5,
    fontFamily: fonts.sans,
  },
  rightCol: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  statusText: {
    fontSize: 10.5,
    fontFamily: fonts.mono,
    ...tabularNums,
  },
  progressTrack: {
    height: 2.5,
    borderRadius: 1.25,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 1.25,
  },
  odo: {
    fontSize: 9.8,
    fontFamily: fonts.mono,
    ...tabularNums,
  },
});
