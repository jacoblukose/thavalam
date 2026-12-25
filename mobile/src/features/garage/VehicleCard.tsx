import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Vehicle } from "@/api/types";
import { Badge, Card } from "@/components/ui";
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

  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      <Card>
        <View style={styles.header}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
              {vehicle.nickname}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]} numberOfLines={1}>
              {vehicle.model} • {vehicle.year}
            </Text>
          </View>
          <View style={styles.badges}>
            {!isOwner ? <Badge label="Shared" tone="primary" /> : null}
            {vehicle.status !== "owned" ? (
              <Badge label={vehicle.status.toUpperCase()} tone="neutral" />
            ) : null}
          </View>
        </View>

        <View style={styles.metrics}>
          <View>
            <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Odometer</Text>
            <Text style={[styles.metricValue, { color: colors.text }]}>{formatKm(vehicle.odoKm)}</Text>
          </View>
          <View>
            <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Fuel</Text>
            <Text style={[styles.metricValue, { color: colors.text }]}>
              {vehicle.fuelType.toUpperCase()}
            </Text>
          </View>
          <View>
            <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Health</Text>
            <Text style={[styles.metricValue, { color: colors.text }]}>{vehicle.health}%</Text>
          </View>
        </View>

        <View style={[styles.healthTrack, { backgroundColor: colors.surfaceElevated }]}>
          <View
            style={[
              styles.healthFill,
              {
                width: `${Math.max(0, Math.min(100, vehicle.health))}%`,
                backgroundColor:
                  vehicle.health >= 70
                    ? colors.success
                    : vehicle.health >= 40
                      ? colors.warning
                      : colors.danger,
              },
            ]}
          />
        </View>

        <View style={styles.footer}>
          <Badge label={service.label} tone={service.tone} />
          {urgentDocCount > 0 ? (
            <Badge
              label={`${urgentDocCount} doc ${urgentDocCount === 1 ? "alert" : "alerts"}`}
              tone="danger"
            />
          ) : null}
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
  },
  subtitle: {
    fontSize: 13,
  },
  badges: {
    flexDirection: "row",
    gap: 6,
  },
  metrics: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 4,
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  metricValue: {
    fontSize: 15,
    fontWeight: "700",
    marginTop: 1,
  },
  healthTrack: {
    height: 6,
    borderRadius: 999,
    overflow: "hidden",
    marginTop: 4,
  },
  healthFill: {
    height: "100%",
    borderRadius: 999,
  },
  footer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 4,
  },
});
