import React, { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createVehicle, fetchAllDocuments, fetchVehicles } from "@/api";
import type { InsertVehicleInput } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { LogoMark } from "@/components/LogoMark";
import { ThemedIllustration } from "@/components/ThemedIllustration";
import { EmptyState, ErrorBanner, triggerLightHaptic, triggerSuccessHaptic } from "@/components/ui";
import { VehicleCard } from "@/features/garage/VehicleCard";
import { VehicleFormModal } from "@/features/garage/VehicleFormModal";
import { useExpiryWindow } from "@/settings/ExpiryWindowProvider";
import { fonts, tabularNums } from "@/theme/fonts";
import { useTheme } from "@/theme/ThemeProvider";
import { getDocExpiryStatus } from "@/utils/format";

export default function GarageScreen() {
  const { colors } = useTheme();
  const { windowDays, promptWindowPicker } = useExpiryWindow();
  const { user } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);

  const vehiclesQuery = useQuery({
    queryKey: ["vehicles"],
    queryFn: fetchVehicles,
  });

  const docsQuery = useQuery({
    queryKey: ["allDocuments"],
    queryFn: fetchAllDocuments,
  });

  const createMut = useMutation({
    mutationFn: (data: InsertVehicleInput) => createVehicle(data),
    onSuccess: () => {
      triggerSuccessHaptic();
      void queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      setModalOpen(false);
    },
  });

  const vehicles = vehiclesQuery.data ?? [];
  const allDocs = docsQuery.data ?? [];

  const { urgentByVehicle, totalUrgentDocs, totalKm } = useMemo(() => {
    const map = new Map<string, number>();
    let urgent = 0;
    for (const doc of allDocs) {
      if (getDocExpiryStatus(doc.expiryDate, windowDays).urgent) {
        map.set(doc.vehicleId, (map.get(doc.vehicleId) ?? 0) + 1);
        urgent += 1;
      }
    }
    const km = vehicles.reduce((sum, v) => sum + (v.odoKm || 0), 0);
    return { urgentByVehicle: map, totalUrgentDocs: urgent, totalKm: km };
  }, [allDocs, vehicles, windowDays]);

  const refreshing = vehiclesQuery.isRefetching || docsQuery.isRefetching;

  const onRefresh = () => {
    void vehiclesQuery.refetch();
    void docsQuery.refetch();
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }
    >
      <View style={styles.topRow}>
        <View style={styles.brandHeader}>
          <View
            style={[
              styles.logoCircle,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <LogoMark size={19} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.pitEyebrow, { color: colors.textMuted }]}>Pit lane</Text>
            <Text style={[styles.greeting, { color: colors.text }]} numberOfLines={1}>
              {user?.alias || user?.name || "Your garage"}
            </Text>
          </View>
        </View>
        <View style={styles.topActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Expiry alert window: ${windowDays} days. Tap to change.`}
            onPress={() => {
              triggerLightHaptic();
              promptWindowPicker();
            }}
            style={({ pressed }) => [
              styles.windowPill,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <Text style={[styles.windowPillText, { color: colors.text }]}>{windowDays}d ▾</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              setModalOpen(true);
            }}
            style={({ pressed }) => [
              styles.addPill,
              { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Text style={[styles.addPillText, { color: colors.primaryText }]}>+ Add</Text>
          </Pressable>
        </View>
      </View>

      {vehicles.length > 0 ? (
        <>
          <ThemedIllustration
            name="heroGarage"
            resizeMode="cover"
            borderRadius={18}
            style={[styles.heroBanner, { borderColor: colors.border, borderWidth: 1 }]}
          />
          <View style={[styles.kpiStrip, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <KpiTile
              value={String(vehicles.length)}
              label={vehicles.length === 1 ? "Ride" : "Rides"}
              color={colors.text}
              muted={colors.textMuted}
            />
            <View style={[styles.kpiDivider, { backgroundColor: colors.border }]} />
            <KpiTile
              value={totalKm >= 1000 ? `${(totalKm / 1000).toFixed(1)}k` : String(totalKm)}
              label="Total km"
              color={colors.text}
              muted={colors.textMuted}
            />
            <View style={[styles.kpiDivider, { backgroundColor: colors.border }]} />
            <KpiTile
              value={String(totalUrgentDocs)}
              label={`Due ≤${windowDays}d`}
              color={totalUrgentDocs > 0 ? colors.primary : colors.success}
              muted={colors.textMuted}
              onPress={() => {
                triggerLightHaptic();
                promptWindowPicker();
              }}
            />
          </View>
        </>
      ) : null}

      <ErrorBanner
        message={vehiclesQuery.error instanceof Error ? vehiclesQuery.error.message : null}
      />

      {!vehiclesQuery.isLoading && vehicles.length === 0 ? (
        <EmptyState
          illustration="emptyGarage"
          title="Your garage is empty"
          message="Add your first car or bike to track services, fuel economy, build notes, and expiry alerts."
          actionLabel="Add first vehicle"
          onAction={() => setModalOpen(true)}
        />
      ) : (
        <View style={styles.list}>
          {vehicles.map((v) => (
            <VehicleCard
              key={v.id}
              vehicle={v}
              isOwner={v.userId === user?.id}
              urgentDocCount={urgentByVehicle.get(v.id) ?? 0}
              onPress={() => router.push({ pathname: "/vehicle/[id]", params: { id: v.id } })}
              onAlertPress={() =>
                router.push({ pathname: "/vehicle/[id]", params: { id: v.id, tab: "docs" } })
              }
            />
          ))}
        </View>
      )}

      <VehicleFormModal
        visible={modalOpen}
        saving={createMut.isPending}
        onClose={() => setModalOpen(false)}
        onSubmit={async (data) => {
          await createMut.mutateAsync(data);
        }}
      />
    </ScrollView>
  );
}

function KpiTile({
  value,
  label,
  color,
  muted,
  onPress,
}: {
  value: string;
  label: string;
  color: string;
  muted: string;
  onPress?: () => void;
}) {
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.kpiTile, { opacity: pressed ? 0.7 : 1 }]}
      >
        <Text style={[styles.kpiValue, { color }]}>{value}</Text>
        <Text style={[styles.kpiLabel, { color: muted }]}>{label}</Text>
      </Pressable>
    );
  }
  return (
    <View style={styles.kpiTile}>
      <Text style={[styles.kpiValue, { color }]}>{value}</Text>
      <Text style={[styles.kpiLabel, { color: muted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 12,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  pitEyebrow: {
    fontSize: 11,
    fontFamily: fonts.sansMedium,
  },
  brandHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  logoCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  topActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  windowPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  windowPillText: {
    fontSize: 12,
    fontFamily: fonts.monoMedium,
    ...tabularNums,
  },
  greeting: {
    fontSize: 22,
    fontFamily: fonts.displaySemiBold,
    letterSpacing: -0.3,
  },
  addPill: {
    borderRadius: 999,
    paddingHorizontal: 15,
    paddingVertical: 7,
  },
  addPillText: {
    fontSize: 13,
    fontFamily: fonts.sansSemiBold,
  },
  heroBanner: {
    width: "100%",
    height: 140,
  },
  kpiStrip: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 11,
  },
  kpiDivider: {
    width: StyleSheet.hairlineWidth,
    height: 28,
  },
  kpiTile: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  kpiValue: {
    fontSize: 17,
    fontFamily: fonts.monoMedium,
    ...tabularNums,
  },
  kpiLabel: {
    fontSize: 10,
    fontFamily: fonts.sansMedium,
  },
  list: {
    gap: 10,
  },
});
