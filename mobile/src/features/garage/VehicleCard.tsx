import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Vehicle, VehicleDocument } from "@/api/types";
import { Icon } from "@/components/Icon";
import { VehicleIcon } from "@/components/VehicleIcon";
import { fonts, tabularNums } from "@/theme/fonts";
import { useTheme } from "@/theme/ThemeProvider";
import { formatKm, getDocExpiryStatus } from "@/utils/format";
import { buildServiceSchedule } from "@shared/service-schedule";

function getLatestDocByType(
  docs: VehicleDocument[],
  type: "insurance" | "puc" | "warranty",
): VehicleDocument | null {
  const matches = docs.filter((d) => d.type === type);
  if (matches.length === 0) return null;
  return matches.reduce((latest, curr) =>
    curr.expiryDate > latest.expiryDate ? curr : latest,
  );
}

function shortDocStatus(doc: VehicleDocument, windowDays: number) {
  const status = getDocExpiryStatus(doc.expiryDate, windowDays);
  if (status.daysLeft < 0) {
    return { text: `Exp ${Math.abs(status.daysLeft)}d ago`, urgent: true };
  }
  if (status.daysLeft === 0) {
    return { text: "Today", urgent: true };
  }
  return { text: `${status.daysLeft}d`, urgent: status.urgent };
}

export function VehicleCard({
  vehicle,
  isOwner,
  docs = [],
  windowDays = 30,
  urgentDocCount,
  onPress,
  onAlertPress,
}: {
  vehicle: Vehicle;
  isOwner: boolean;
  docs?: VehicleDocument[];
  windowDays?: number;
  urgentDocCount: number;
  onPress: () => void;
  onAlertPress?: () => void;
}) {
  const { colors } = useTheme();
  const schedule = buildServiceSchedule(vehicle);
  const { summary } = schedule;
  const pct = schedule.progressPct;
  const isOverdue = summary.isOverdue;

  const isElectric = vehicle.fuelType === "electric";
  const insuranceDoc = getLatestDocByType(docs, "insurance");
  const pucDoc = isElectric ? null : getLatestDocByType(docs, "puc");
  const warrantyDoc = getLatestDocByType(docs, "warranty");
  const insuranceStatus = insuranceDoc ? shortDocStatus(insuranceDoc, windowDays) : null;
  const pucStatus = pucDoc ? shortDocStatus(pucDoc, windowDays) : null;
  const warrantyStatus = warrantyDoc ? shortDocStatus(warrantyDoc, windowDays) : null;

  const hasExpiry = urgentDocCount > 0 || isOverdue;

  const docPills = [
    insuranceStatus ? { key: "insurance", label: "Insurance", ...insuranceStatus } : null,
    pucStatus ? { key: "puc", label: "PUC", ...pucStatus } : null,
    warrantyStatus ? { key: "warranty", label: "Warranty", ...warrantyStatus } : null,
  ].filter((p): p is { key: string; label: string; text: string; urgent: boolean } => p !== null);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        hasExpiry
          ? {
              backgroundColor: "rgba(210, 48, 38, 0.06)",
              borderColor: colors.expiryOverlayBorder,
            }
          : {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.borderStrong,
            },
        { opacity: pressed ? 0.78 : 1 },
      ]}
    >
      <View style={styles.topRow}>
        <View
          style={[
            styles.iconWrap,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
              borderWidth: StyleSheet.hairlineWidth,
            },
          ]}
        >
          <VehicleIcon vehicle={vehicle} color={colors.text} size={36} bare />
        </View>

        <View style={styles.body}>
          <View style={styles.topLine}>
            <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
              {vehicle.nickname}
            </Text>
            {!isOwner ? (
              <Text style={[styles.tag, { color: colors.textMuted, backgroundColor: colors.background }]}>
                Shared
              </Text>
            ) : null}
          </View>
          <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
            {vehicle.model}
          </Text>
        </View>

        <Icon name="chevronRight" size={14} color={colors.textMuted} />
      </View>

      <View style={[styles.progressTrack, { backgroundColor: colors.background }]}>
        {!schedule.needsPurchaseDate && !schedule.needsLastService ? (
          <View
            style={[
              styles.progressFill,
              {
                width: `${pct}%`,
                backgroundColor:
                  summary.tone === "danger"
                    ? colors.danger
                    : summary.tone === "warning"
                      ? colors.apricot
                      : colors.sage,
              },
            ]}
          />
        ) : null}
      </View>

      <View style={styles.metricsRow}>
        <View style={styles.metricColLeft}>
          <Text style={[styles.metricLabel, { color: colors.textMuted }]}>ODO</Text>
          <Text style={[styles.metricValueMono, { color: colors.text }]} numberOfLines={1}>
            {formatKm(vehicle.odoKm)}
          </Text>
        </View>

        <View style={styles.metricColRight}>
          <Text style={[styles.metricLabel, { color: colors.textMuted }]}>NEXT SERVICE</Text>
          <Text
            style={[
              styles.metricValue,
              {
                color:
                  schedule.needsPurchaseDate || schedule.needsLastService
                    ? colors.textMuted
                    : isOverdue
                      ? colors.expiryText
                      : colors.text,
              },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
          >
            {summary.shortLabel}
          </Text>
        </View>
      </View>

      {docPills.length > 0 ? (
        <Pressable
          hitSlop={6}
          onPress={(e) => {
            e.stopPropagation();
            if (onAlertPress) onAlertPress();
            else onPress();
          }}
          style={styles.docsRow}
        >
          {docPills.map((pill) => (
            <View
              key={pill.key}
              style={[
                styles.docPill,
                {
                  backgroundColor: pill.urgent ? colors.expiryOverlayBg : colors.background,
                  borderColor: pill.urgent ? colors.expiryOverlayBorder : colors.borderStrong,
                },
              ]}
            >
              <Text
                style={[
                  styles.docPillText,
                  { color: pill.urgent ? colors.expiryText : colors.text },
                ]}
                numberOfLines={1}
              >
                {pill.label} · {pill.text}
              </Text>
            </View>
          ))}
        </Pressable>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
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
  progressTrack: {
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 2,
  },
  metricsRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 12,
  },
  metricColLeft: {
    gap: 2,
  },
  metricColRight: {
    flex: 1,
    alignItems: "flex-end",
    gap: 2,
  },
  metricLabel: {
    fontSize: 10,
    fontFamily: fonts.sansSemiBold,
    letterSpacing: 0.5,
  },
  metricValueMono: {
    fontSize: 13.5,
    fontFamily: fonts.monoMedium,
    ...tabularNums,
  },
  metricValue: {
    fontSize: 13,
    fontFamily: fonts.sansSemiBold,
    textAlign: "right",
  },
  docsRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  docPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  docPillText: {
    fontSize: 11,
    fontFamily: fonts.sansMedium,
    ...tabularNums,
  },
});
