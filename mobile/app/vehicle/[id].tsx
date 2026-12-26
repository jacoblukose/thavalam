import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deleteVehicle,
  fetchBuildNotes,
  fetchDocuments,
  fetchFuelLogs,
  fetchServiceRecords,
  fetchShares,
  fetchVehicle,
  updateVehicle,
} from "@/api";
import type { InsertVehicleInput } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { Badge, Card, ErrorBanner, MoreMenuButton, triggerSuccessHaptic } from "@/components/ui";
import { VehicleFormModal } from "@/features/garage/VehicleFormModal";
import { BuildNotesTab } from "@/features/vehicle/BuildNotesTab";
import { DocumentsTab } from "@/features/vehicle/DocumentsTab";
import { FuelTab } from "@/features/vehicle/FuelTab";
import { ServicesTab } from "@/features/vehicle/ServicesTab";
import { SharingTab } from "@/features/vehicle/SharingTab";
import { useTheme } from "@/theme/ThemeProvider";
import { formatKm, getServiceSummary } from "@/utils/format";

type TabKey = "services" | "fuel" | "notes" | "docs" | "sharing";

export default function VehicleDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const vehicleId = Array.isArray(id) ? id[0] : id;
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { user } = useAuth();
  const currency = user?.currency || "INR";

  const [tab, setTab] = useState<TabKey>("services");
  const [editOpen, setEditOpen] = useState(false);

  const vehicleQuery = useQuery({
    queryKey: ["vehicle", vehicleId],
    queryFn: () => fetchVehicle(vehicleId),
    enabled: Boolean(vehicleId),
  });

  const vehicle = vehicleQuery.data;
  const isOwner = Boolean(vehicle && user && vehicle.userId === user.id);

  const servicesQuery = useQuery({
    queryKey: ["services", vehicleId],
    queryFn: () => fetchServiceRecords(vehicleId),
    enabled: Boolean(vehicleId),
  });

  const fuelQuery = useQuery({
    queryKey: ["fuelLogs", vehicleId],
    queryFn: () => fetchFuelLogs(vehicleId),
    enabled: Boolean(vehicleId),
  });

  const notesQuery = useQuery({
    queryKey: ["notes", vehicleId],
    queryFn: () => fetchBuildNotes(vehicleId),
    enabled: Boolean(vehicleId),
  });

  const docsQuery = useQuery({
    queryKey: ["documents", vehicleId],
    queryFn: () => fetchDocuments(vehicleId),
    enabled: Boolean(vehicleId),
  });

  const sharesQuery = useQuery({
    queryKey: ["shares", vehicleId],
    queryFn: () => fetchShares(vehicleId),
    enabled: Boolean(vehicleId) && isOwner,
  });

  const updateMut = useMutation({
    mutationFn: (data: Partial<InsertVehicleInput>) => updateVehicle(vehicleId, data),
    onSuccess: () => {
      triggerSuccessHaptic();
      void queryClient.invalidateQueries({ queryKey: ["vehicle", vehicleId] });
      void queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      setEditOpen(false);
    },
  });

  const deleteMut = useMutation({
    mutationFn: () => deleteVehicle(vehicleId),
    onSuccess: () => {
      triggerSuccessHaptic();
      void queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      router.back();
    },
  });

  const tabs = useMemo<Array<{ key: TabKey; label: string }>>(() => {
    const base: Array<{ key: TabKey; label: string }> = [
      { key: "services", label: "Services" },
      { key: "fuel", label: vehicle?.fuelType === "electric" ? "Charge" : "Fuel" },
      { key: "notes", label: "Notes" },
      { key: "docs", label: "Docs" },
    ];
    if (isOwner) base.push({ key: "sharing", label: "Share" });
    return base;
  }, [isOwner, vehicle?.fuelType]);

  const refreshing =
    vehicleQuery.isRefetching ||
    servicesQuery.isRefetching ||
    fuelQuery.isRefetching ||
    notesQuery.isRefetching ||
    docsQuery.isRefetching;

  const onRefresh = () => {
    void vehicleQuery.refetch();
    void servicesQuery.refetch();
    void fuelQuery.refetch();
    void notesQuery.refetch();
    void docsQuery.refetch();
    if (isOwner) void sharesQuery.refetch();
  };

  if (vehicleQuery.isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!vehicle) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background, padding: 24 }]}>
        <ErrorBanner message="Vehicle not found or you no longer have access." />
      </View>
    );
  }

  const serviceSummary = getServiceSummary(vehicle);

  return (
    <>
      <Stack.Screen
        options={{
          title: vehicle.nickname,
          headerBackTitle: "Garage",
          headerRight: isOwner
            ? () => (
                <MoreMenuButton
                  title={vehicle.nickname}
                  options={[
                    { label: "Edit Vehicle", onPress: () => setEditOpen(true) },
                    {
                      label: "Delete Vehicle",
                      destructive: true,
                      onPress: () =>
                        Alert.alert(
                          "Delete vehicle?",
                          `Delete "${vehicle.nickname}" and all its service, fuel, note, and document records?`,
                          [
                            { text: "Cancel", style: "cancel" },
                            {
                              text: "Delete",
                              style: "destructive",
                              onPress: () => deleteMut.mutate(),
                            },
                          ],
                        ),
                    },
                  ]}
                />
              )
            : undefined,
        }}
      />
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
        <Card>
          <View style={styles.headerRow}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.title, { color: colors.text }]}>{vehicle.nickname}</Text>
              <Text style={[styles.subtitle, { color: colors.textMuted }]}>
                {vehicle.model} • {vehicle.year} • {formatKm(vehicle.odoKm)}
              </Text>
            </View>
            {!isOwner ? <Badge label="Shared (Read-only)" tone="primary" /> : null}
          </View>
          <View style={styles.badges}>
            <Badge label={serviceSummary.label} tone={serviceSummary.tone} />
            <Badge label={vehicle.fuelType.toUpperCase()} tone="neutral" />
            {vehicle.location ? <Badge label={vehicle.location} tone="neutral" /> : null}
          </View>
        </Card>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabRow}
        >
          {tabs.map((t) => {
            const active = tab === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => setTab(t.key)}
                style={[
                  styles.tabButton,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.tabLabel,
                    { color: active ? colors.primaryText : colors.text },
                  ]}
                >
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {tab === "services" ? (
          <ServicesTab
            vehicleId={vehicleId}
            records={servicesQuery.data ?? []}
            isOwner={isOwner}
            currency={currency}
          />
        ) : null}

        {tab === "fuel" ? (
          <FuelTab
            vehicleId={vehicleId}
            vehicle={vehicle}
            logs={fuelQuery.data ?? []}
            isOwner={isOwner}
            currency={currency}
          />
        ) : null}

        {tab === "notes" ? (
          <BuildNotesTab
            vehicleId={vehicleId}
            notes={notesQuery.data ?? []}
            isOwner={isOwner}
            currency={currency}
          />
        ) : null}

        {tab === "docs" ? (
          <DocumentsTab
            vehicleId={vehicleId}
            documents={docsQuery.data ?? []}
            isOwner={isOwner}
          />
        ) : null}

        {tab === "sharing" && isOwner ? (
          <SharingTab vehicleId={vehicleId} shares={sharesQuery.data ?? []} />
        ) : null}

        <VehicleFormModal
          visible={editOpen}
          initial={vehicle}
          saving={updateMut.isPending}
          onClose={() => setEditOpen(false)}
          onSubmit={async (data) => {
            await updateMut.mutateAsync(data);
          }}
        />
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  container: { padding: 16, gap: 12, paddingBottom: 36 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 },
  title: { fontSize: 22, fontWeight: "800" },
  subtitle: { fontSize: 13 },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  tabRow: { flexDirection: "row", gap: 8, paddingVertical: 2 },
  tabButton: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  tabLabel: { fontSize: 13, fontWeight: "700" },
});
