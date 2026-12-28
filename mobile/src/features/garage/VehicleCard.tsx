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
    return { text: `Expired ${Math.abs(status.daysLeft)}d ago`, urgent: true };
  }
  if (status.daysLeft === 0) {
    return { text: "Expires today", urgent: true };
  }
  return { text: `${status.daysLeft}d left`, urgent: status.urgent };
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

  const insuranceDoc = getLatestDocByType(docs, "insurance");
  const pucDoc = getLatestDocByType(docs, "puc");
  const warrantyDoc = getLatestDocByType(docs, "warranty");
  const insuranceStatus = insuranceDoc ? shortDocStatus(insuranceDoc, windowDays) : null;
  const pucStatus = pucDoc ? shortDocStatus(pucDoc, windowDays) : null;
  const warrantyStatus = warrantyDoc ? shortDocStatus(warrantyDoc, windowDays) : null;

  const hasExpiry = urgentDocCount > 0 || isOverdue;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        hasExpiry
          ? {
              backgroundColor: colors.expiryOverlayBg,
              borderColor: colors.expiryOverlayBorder,
              borderWidth: StyleSheet.hairlineWidth * 1.4,
              borderRadius: 10,
              marginHorizontal: -12,
              paddingHorizontal: 12,
              marginVertical: 5,
            }
          : {
              borderBottomColor: colors.border,
              borderBottomWidth: StyleSheet.hairlineWidth,
            },
        { opacity: pressed ? 0.72 : 1 },
      ]}
    >
      <View style={styles.topRow}>
        <View
          style={[
            styles.iconWrap,
            {
              backgroundColor: colors.surfaceElevated,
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
              <Text style={[styles.tag, { color: colors.textMuted, backgroundColor: colors.surfaceElevated }]}>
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

      <View style={[styles.progressTrack, { backgroundColor: colors.surfaceElevated }]}>
        {!schedule.needsPurchaseDate ? (
          <View
            style={[
              styles.progressFill,
              {
                width: `${pct}%`,
                backgroundColor: colors.barNeutral,
              },
            ]}
          />
        ) : null}
      </View>

      <View style={styles.statsRow}>
        <Text style={[styles.statText, { color: colors.textMuted }]} numberOfLines={1}>
          Odo: <Text style={{ color: colors.text }}>{formatKm(vehicle.odoKm)}</Text>
        </Text>
        <Text style={[styles.statDot, { color: colors.borderStrong }]}>·</Text>
        <Text style={[styles.statText, { color: colors.textMuted }]} numberOfLines={1}>
          Next svc:{" "}
          <Text
            style={{
              color: schedule.needsPurchaseDate
                ? colors.textMuted
                : isOverdue
                  ? colors.expiryText
                  : colors.text,
            }}
          >
            {summary.shortLabel}
          </Text>
        </Text>
      </View>

      {insuranceStatus || pucStatus || warrantyStatus ? (
        <Pressable
          hitSlop={6}
          onPress={(e) => {
            e.stopPropagation();
            if (onAlertPress) onAlertPress();
            else onPress();
          }}
          style={styles.docsRow}
        >
          {insuranceStatus ? (
            <Text style={[styles.docText, { color: colors.textMuted }]} numberOfLines={1}>
              Insurance:{" "}
              <Text
                style={{
                  color: insuranceStatus.urgent ? colors.expiryText : colors.textMuted,
                  fontFamily: insuranceStatus.urgent ? fonts.monoMedium : fonts.mono,
                }}
              >
                {insuranceStatus.text}
              </Text>
            </Text>
          ) : null}
          {insuranceStatus && (pucStatus || warrantyStatus) ? (
            <Text style={[styles.statDot, { color: colors.borderStrong }]}>·</Text>
          ) : null}
          {pucStatus ? (
            <Text style={[styles.docText, { color: colors.textMuted }]} numberOfLines={1}>
              PUC:{" "}
              <Text
                style={{
                  color: pucStatus.urgent ? colors.expiryText : colors.textMuted,
                  fontFamily: pucStatus.urgent ? fonts.monoMedium : fonts.mono,
                }}
              >
                {pucStatus.text}
              </Text>
            </Text>
          ) : null}
          {pucStatus && warrantyStatus ? (
            <Text style={[styles.statDot, { color: colors.borderStrong }]}>·</Text>
          ) : null}
          {warrantyStatus ? (
            <Text style={[styles.docText, { color: colors.textMuted }]} numberOfLines={1}>
              Warranty:{" "}
              <Text
                style={{
                  color: warrantyStatus.urgent ? colors.expiryText : colors.textMuted,
                  fontFamily: warrantyStatus.urgent ? fonts.monoMedium : fonts.mono,
                }}
              >
                {warrantyStatus.text}
              </Text>
            </Text>
          ) : null}
        </Pressable>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingVertical: 14,
    gap: 8,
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
    height: 2.5,
    borderRadius: 1.25,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 1.25,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  statText: {
    fontSize: 10.5,
    fontFamily: fonts.mono,
    ...tabularNums,
  },
  statDot: {
    fontSize: 10.5,
  },
  docsRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  docText: {
    fontSize: 9.8,
    fontFamily: fonts.mono,
    ...tabularNums,
  },
});
