import React, { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createVehicle, fetchAllDocuments, fetchVehicles } from "@/api";
import type { InsertVehicleInput } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { Icon } from "@/components/Icon";
import { LogoMark } from "@/components/LogoMark";
import { EmptyState, ErrorBanner, triggerLightHaptic, triggerSuccessHaptic } from "@/components/ui";
import { VehicleCard } from "@/features/garage/VehicleCard";
import { VehicleFormModal } from "@/features/garage/VehicleFormModal";
import { useExpiryWindow } from "@/settings/ExpiryWindowProvider";
import { fonts, tabularNums } from "@/theme/fonts";
import { useTheme } from "@/theme/ThemeProvider";
import { formatKm, getDocExpiryStatus } from "@/utils/format";

export default function GarageScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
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
  const initials = (user?.alias || user?.name || "PG")
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  const onRefresh = () => {
    void vehiclesQuery.refetch();
    void docsQuery.refetch();
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.headerBg }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.headerInk} />
        }
      >
        {/* Full-bleed Sage Header Band */}
        <View style={[styles.headerBand, { paddingTop: insets.top + 12 }]}>
          <View style={styles.topRow}>
            <View style={styles.brandGroup}>
              <LogoMark size={20} color={colors.headerInk} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.brandName, { color: colors.headerInk }]} numberOfLines={1}>
                  Pocket Garage
                </Text>
                <Text style={[styles.brandSub, { color: colors.headerSub }]} numberOfLines={1}>
                  {vehicles.length} {vehicles.length === 1 ? "ride" : "rides"} · {formatKm(totalKm)} total
                </Text>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open profile"
              onPress={() => router.push("/(tabs)/profile")}
              style={({ pressed }) => [
                styles.avatarBtn,
                { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
              ]}
            >
              <Text style={[styles.avatarText, { color: colors.primaryText }]}>{initials}</Text>
            </Pressable>
          </View>

          <View style={[styles.kpiBand, { borderTopColor: colors.headerLine }]}>
            <View style={styles.kpiItem}>
              <Text style={[styles.kpiLabel, { color: colors.headerSub }]}>RIDES</Text>
              <Text style={[styles.kpiValue, { color: colors.headerInk }]}>{vehicles.length}</Text>
            </View>
            <View style={[styles.kpiSep, { backgroundColor: colors.headerLine }]} />
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                promptWindowPicker();
              }}
              style={styles.kpiItem}
            >
              <Text style={[styles.kpiLabel, { color: colors.headerSub }]}>
                DUE ≤{windowDays}D
              </Text>
              <Text
                style={[
                  styles.kpiValue,
                  { color: totalUrgentDocs > 0 ? colors.apricot : colors.headerInk },
                ]}
              >
                {totalUrgentDocs}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Rising Warm Linen Beige Sheet */}
        <View style={[styles.sheet, { backgroundColor: colors.background }]}>
          <View style={[styles.handle, { backgroundColor: colors.borderStrong }]} />

          {totalUrgentDocs > 0 ? (
            <Pressable
              onPress={() => router.push("/(tabs)/notifications")}
              style={[
                styles.alertStrip,
                { backgroundColor: colors.alertBg, borderColor: colors.alertBorder },
              ]}
            >
              <View style={[styles.alertBar, { backgroundColor: colors.apricot }]} />
              <Text style={[styles.alertStripText, { color: colors.danger }]}>
                {totalUrgentDocs} renewal {totalUrgentDocs === 1 ? "alert" : "alerts"} in next {windowDays} days
              </Text>
              <Icon name="chevronRight" size={14} color={colors.danger} />
            </Pressable>
          ) : null}

          <ErrorBanner
            message={vehiclesQuery.error instanceof Error ? vehiclesQuery.error.message : null}
          />

          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionEyebrow, { color: colors.textMuted }]}>VEHICLES</Text>
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                setModalOpen(true);
              }}
              hitSlop={8}
            >
              <Text style={[styles.addLink, { color: colors.sageText }]}>+ Add</Text>
            </Pressable>
          </View>

          {!vehiclesQuery.isLoading && vehicles.length === 0 ? (
            <EmptyState
              title="Your garage is empty"
              message="Add your first car or bike to track services, fuel economy, build notes, and expiry alerts."
              actionLabel="Add first vehicle"
              onAction={() => setModalOpen(true)}
            />
          ) : (
            <View style={[styles.list, { borderTopColor: colors.border }]}>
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

          {vehicles.length > 0 ? (
            <View style={styles.quickLog}>
              <Text style={[styles.sectionEyebrow, { color: colors.textMuted }]}>QUICK LOG</Text>
              <View style={styles.quickRow}>
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    router.push({
                      pathname: "/vehicle/[id]",
                      params: { id: vehicles[0].id, tab: "fuel" },
                    });
                  }}
                  style={({ pressed }) => [
                    styles.quickBtn,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.borderStrong,
                      borderWidth: StyleSheet.hairlineWidth * 1.5,
                      opacity: pressed ? 0.78 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.quickBtnText, { color: colors.text }]}>+ Fuel fill-up</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    router.push("/(tabs)/scan");
                  }}
                  style={({ pressed }) => [
                    styles.quickBtn,
                    { backgroundColor: colors.primary, opacity: pressed ? 0.82 : 1 },
                  ]}
                >
                  <Text style={[styles.quickBtnText, { color: colors.primaryText }]}>
                    Scan receipt
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>

      <VehicleFormModal
        visible={modalOpen}
        saving={createMut.isPending}
        onClose={() => setModalOpen(false)}
        onSubmit={async (data) => {
          await createMut.mutateAsync(data);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  headerBand: {
    paddingHorizontal: 20,
    paddingBottom: 38,
    gap: 14,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  brandGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  brandName: {
    fontSize: 19,
    fontFamily: fonts.displayBold,
    letterSpacing: -0.3,
  },
  brandSub: {
    fontSize: 10.5,
    fontFamily: fonts.mono,
    marginTop: 1,
    ...tabularNums,
  },
  avatarBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 12,
    fontFamily: fonts.sansSemiBold,
  },
  kpiBand: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
  },
  kpiItem: {
    flex: 1,
    gap: 2,
  },
  kpiSep: {
    width: StyleSheet.hairlineWidth,
    height: 32,
    marginHorizontal: 14,
  },
  kpiLabel: {
    fontSize: 9,
    fontFamily: fonts.mono,
    letterSpacing: 0.6,
  },
  kpiValue: {
    fontSize: 20,
    fontFamily: fonts.displayBold,
    ...tabularNums,
  },
  sheet: {
    flex: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -20,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
    gap: 14,
  },
  handle: {
    width: 36,
    height: 3,
    borderRadius: 1.5,
    alignSelf: "center",
    marginBottom: 4,
  },
  alertStrip: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 10,
    paddingRight: 12,
    gap: 10,
  },
  alertBar: {
    width: 3,
    height: 22,
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
  },
  alertStripText: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: fonts.sansMedium,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  sectionEyebrow: {
    fontSize: 9.5,
    fontFamily: fonts.mono,
    letterSpacing: 0.7,
  },
  addLink: {
    fontSize: 12.5,
    fontFamily: fonts.sansMedium,
  },
  list: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  quickLog: {
    marginTop: 8,
    gap: 10,
  },
  quickRow: {
    flexDirection: "row",
    gap: 10,
  },
  quickBtn: {
    flex: 1,
    height: 40,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  quickBtnText: {
    fontSize: 12.5,
    fontFamily: fonts.sansMedium,
  },
});
