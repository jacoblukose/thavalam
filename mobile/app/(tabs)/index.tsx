import React, { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createVehicle, fetchAllDocuments, fetchVehicles } from "@/api";
import type { InsertVehicleInput } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { EmptyState, ErrorBanner, triggerLightHaptic, triggerSuccessHaptic } from "@/components/ui";
import { VehicleCard } from "@/features/garage/VehicleCard";
import { VehicleFormModal } from "@/features/garage/VehicleFormModal";
import { useTheme } from "@/theme/ThemeProvider";
import { getDocExpiryStatus } from "@/utils/format";

export default function GarageScreen() {
  const { colors } = useTheme();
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
      if (getDocExpiryStatus(doc.expiryDate).urgent) {
        map.set(doc.vehicleId, (map.get(doc.vehicleId) ?? 0) + 1);
        urgent += 1;
      }
    }
    const km = vehicles.reduce((sum, v) => sum + (v.odoKm || 0), 0);
    return { urgentByVehicle: map, totalUrgentDocs: urgent, totalKm: km };
  }, [allDocs, vehicles]);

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
        <Text style={[styles.greeting, { color: colors.textMuted }]} numberOfLines={1}>
          {user?.alias || user?.name || "My Garage"}
        </Text>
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

      {vehicles.length > 0 ? (
        <View style={styles.kpiRow}>
          <KpiTile
            value={String(vehicles.length)}
            label={vehicles.length === 1 ? "Vehicle" : "Vehicles"}
            color={colors.text}
            surface={colors.surface}
            border={colors.border}
            muted={colors.textMuted}
          />
          <KpiTile
            value={totalKm >= 1000 ? `${(totalKm / 1000).toFixed(1)}k` : String(totalKm)}
            label="Total km"
            color={colors.text}
            surface={colors.surface}
            border={colors.border}
            muted={colors.textMuted}
          />
          <KpiTile
            value={String(totalUrgentDocs)}
            label="Doc alerts"
            color={totalUrgentDocs > 0 ? colors.danger : colors.success}
            surface={colors.surface}
            border={totalUrgentDocs > 0 ? `${colors.danger}4D` : colors.border}
            muted={colors.textMuted}
          />
        </View>
      ) : null}

      <ErrorBanner
        message={vehiclesQuery.error instanceof Error ? vehiclesQuery.error.message : null}
      />

      {!vehiclesQuery.isLoading && vehicles.length === 0 ? (
        <EmptyState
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
  surface,
  border,
  muted,
}: {
  value: string;
  label: string;
  color: string;
  surface: string;
  border: string;
  muted: string;
}) {
  return (
    <View style={[styles.kpiTile, { backgroundColor: surface, borderColor: border }]}>
      <Text style={[styles.kpiValue, { color }]}>{value}</Text>
      <Text style={[styles.kpiLabel, { color: muted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 10,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  greeting: {
    fontSize: 13,
    fontWeight: "600",
  },
  addPill: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  addPillText: {
    fontSize: 13,
    fontWeight: "700",
  },
  kpiRow: {
    flexDirection: "row",
    gap: 8,
  },
  kpiTile: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: "center",
    gap: 2,
  },
  kpiValue: {
    fontSize: 18,
    fontWeight: "800",
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  list: {
    gap: 8,
  },
});
