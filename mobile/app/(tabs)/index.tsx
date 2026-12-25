import React, { useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createVehicle, fetchAllDocuments, fetchVehicles } from "@/api";
import type { InsertVehicleInput } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { Button, Card, EmptyState, ErrorBanner, triggerSuccessHaptic } from "@/components/ui";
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

  const urgentByVehicle = useMemo(() => {
    const map = new Map<string, number>();
    for (const doc of allDocs) {
      if (getDocExpiryStatus(doc.expiryDate).urgent) {
        map.set(doc.vehicleId, (map.get(doc.vehicleId) ?? 0) + 1);
      }
    }
    return map;
  }, [allDocs]);

  const totalUrgentDocs = Array.from(urgentByVehicle.values()).reduce((a, b) => a + b, 0);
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
        <View>
          <Text style={[styles.greeting, { color: colors.textMuted }]}>
            {user?.alias || user?.name || "Welcome back"}
          </Text>
          <Text style={[styles.heading, { color: colors.text }]}>
            {vehicles.length} {vehicles.length === 1 ? "Vehicle" : "Vehicles"}
          </Text>
        </View>
        <Button label="+ Add" onPress={() => setModalOpen(true)} style={{ minHeight: 40, paddingVertical: 8 }} />
      </View>

      {totalUrgentDocs > 0 ? (
        <Card style={{ borderColor: colors.warning, backgroundColor: `${colors.warning}1A` }}>
          <Text style={{ color: colors.warning, fontWeight: "700", fontSize: 14 }}>
            {totalUrgentDocs} upcoming or expired document {totalUrgentDocs === 1 ? "alert" : "alerts"}
          </Text>
          <Text style={{ color: colors.textMuted, fontSize: 13 }}>
            Open a vehicle card below to review and renew documents.
          </Text>
        </Card>
      ) : null}

      <ErrorBanner
        message={vehiclesQuery.error instanceof Error ? vehiclesQuery.error.message : null}
      />

      {!vehiclesQuery.isLoading && vehicles.length === 0 ? (
        <EmptyState
          title="Your garage is empty"
          message="Add your first car or bike to track services, fuel economy, build notes, and insurance/PUC expiry dates."
          actionLabel="Add first vehicle"
          onAction={() => setModalOpen(true)}
        />
      ) : (
        vehicles.map((v) => (
          <VehicleCard
            key={v.id}
            vehicle={v}
            isOwner={v.userId === user?.id}
            urgentDocCount={urgentByVehicle.get(v.id) ?? 0}
            onPress={() => router.push({ pathname: "/vehicle/[id]", params: { id: v.id } })}
          />
        ))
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

const styles = StyleSheet.create({
  container: {
    padding: 16,
    gap: 12,
    paddingBottom: 32,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  greeting: {
    fontSize: 13,
    fontWeight: "600",
  },
  heading: {
    fontSize: 26,
    fontWeight: "800",
  },
});
