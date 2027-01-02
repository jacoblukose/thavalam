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
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
import { Icon } from "@/components/Icon";
import {
  ErrorBanner,
  ModalSheet,
  MoreMenuButton,
  triggerLightHaptic,
  triggerSuccessHaptic,
} from "@/components/ui";
import { VehicleFormModal } from "@/features/garage/VehicleFormModal";
import { BuildNotesTab } from "@/features/vehicle/BuildNotesTab";
import { DocumentsTab } from "@/features/vehicle/DocumentsTab";
import { FuelTab } from "@/features/vehicle/FuelTab";
import { ScheduleTab } from "@/features/vehicle/ScheduleTab";
import { ServicesTab } from "@/features/vehicle/ServicesTab";
import { SharingTab } from "@/features/vehicle/SharingTab";
import { useExpiryWindow } from "@/settings/ExpiryWindowProvider";
import { fonts, tabularNums } from "@/theme/fonts";
import { useTheme } from "@/theme/ThemeProvider";
import { formatKm, getDocExpiryStatus } from "@/utils/format";
import { buildServiceSchedule, formatShortDateLabel } from "@shared/service-schedule";

type TabKey = "services" | "schedule" | "fuel" | "notes" | "docs";

export default function VehicleDetailScreen() {
  const { id, tab: initialTabParam } = useLocalSearchParams<{ id: string; tab?: string }>();
  const vehicleId = Array.isArray(id) ? id[0] : id;
  const initialTab = Array.isArray(initialTabParam) ? initialTabParam[0] : initialTabParam;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { windowDays } = useExpiryWindow();
  const { user } = useAuth();
  const currency = user?.currency || "INR";

  const [tab, setTab] = useState<TabKey>(
    initialTab === "docs" || initialTab === "fuel" || initialTab === "notes" || initialTab === "schedule"
      ? initialTab
      : "services",
  );
  const [editOpen, setEditOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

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

  const urgentDocs = useMemo(
    () =>
      (docsQuery.data ?? [])
        .map((doc) => ({ doc, status: getDocExpiryStatus(doc.expiryDate, windowDays) }))
        .filter((item) => item.status.urgent),
    [docsQuery.data, windowDays],
  );

  const tabs = useMemo<Array<{ key: TabKey; label: string; alertCount?: number }>>(() => {
    return [
      { key: "services", label: "Logs" },
      { key: "schedule", label: "Schedule" },
      { key: "fuel", label: vehicle?.fuelType === "electric" ? "Charge" : "Fuel" },
      { key: "notes", label: "Build" },
      { key: "docs", label: "Docs", alertCount: urgentDocs.length },
    ];
  }, [vehicle?.fuelType, urgentDocs.length]);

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
      <View style={[styles.center, { backgroundColor: colors.headerBg }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!vehicle) {
    return (
      <View style={[styles.root, { backgroundColor: colors.headerBg }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={[styles.headerBand, { paddingTop: insets.top + 10 }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to Garage"
            onPress={() => router.back()}
            hitSlop={10}
            style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.65 : 1 }]}
          >
            <View style={{ transform: [{ rotate: "180deg" }] }}>
              <Icon name="chevronRight" size={16} color={colors.headerInk} />
            </View>
            <Text style={[styles.backText, { color: colors.headerInk }]}>Garage</Text>
          </Pressable>
        </View>
        <View style={[styles.sheet, { backgroundColor: colors.background, paddingTop: 28 }]}>
          <ErrorBanner message="Vehicle not found or you no longer have access." />
        </View>
      </View>
    );
  }

  const schedule = buildServiceSchedule(vehicle, servicesQuery.data ?? []);
  const serviceSummary = schedule.summary;
  const pct = schedule.progressPct;

  return (
    <View style={[styles.root, { backgroundColor: colors.headerBg }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.headerInk} />
        }
      >
        {/* Full-bleed Sage Header Band with merged Back Button */}
        <View style={[styles.headerBand, { paddingTop: insets.top + 8 }]}>
          <View style={styles.navRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back to Garage"
              onPress={() => {
                triggerLightHaptic();
                router.back();
              }}
              hitSlop={10}
              style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.65 : 1 }]}
            >
              <View style={{ transform: [{ rotate: "180deg" }] }}>
                <Icon name="chevronRight" size={16} color={colors.headerInk} />
              </View>
              <Text style={[styles.backText, { color: colors.headerInk }]}>Garage</Text>
            </Pressable>

            {isOwner ? (
              <MoreMenuButton
                title={vehicle.nickname}
                iconColor={colors.headerInk}
                options={[
                  { label: "Edit Vehicle", onPress: () => setEditOpen(true) },
                  {
                    label:
                      (sharesQuery.data?.length ?? 0) > 0
                        ? `Share Vehicle (${sharesQuery.data!.length})`
                        : "Share Vehicle",
                    onPress: () => setShareOpen(true),
                  },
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
            ) : (
              <View style={styles.readOnlyPill}>
                <Text style={[styles.readOnlyText, { color: colors.headerInk }]}>Shared</Text>
              </View>
            )}
          </View>

          <View style={styles.titleBlock}>
            <Text style={[styles.eyebrow, { color: colors.primary }]}>
              {vehicle.fuelType.toUpperCase()} · {vehicle.year}
            </Text>
            <Text style={[styles.title, { color: colors.headerInk }]} numberOfLines={2}>
              {vehicle.nickname}
            </Text>
            <Text style={[styles.subtitle, { color: colors.headerSub }]} numberOfLines={1}>
              {vehicle.model}
              {vehicle.location ? ` · ${vehicle.location}` : ""}
            </Text>
            {vehicle.registrationNumber || vehicle.vin ? (
              <View style={styles.idBadgeRow}>
                {vehicle.registrationNumber ? (
                  <View style={styles.idBadge}>
                    <Text style={[styles.idBadgeLabel, { color: colors.headerSub }]}>Reg no:</Text>
                    <Text style={[styles.idBadgeText, { color: colors.headerInk }]} selectable>
                      {vehicle.registrationNumber}
                    </Text>
                  </View>
                ) : null}
                {vehicle.vin ? (
                  <View style={styles.idBadge}>
                    <Text style={[styles.idBadgeLabel, { color: colors.headerSub }]}>VIN:</Text>
                    <Text style={[styles.idBadgeText, { color: colors.headerInk }]} selectable>
                      {vehicle.vin}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>

          <View style={[styles.metricsRow, { borderTopColor: colors.headerLine }]}>
            <View>
              <Text style={[styles.metricLabel, { color: colors.headerSub }]}>ODOMETER</Text>
              <Text style={[styles.metricValue, { color: colors.headerInk }]}>
                {formatKm(vehicle.odoKm)}
              </Text>
            </View>
            <Pressable
              style={{ alignItems: "flex-end" }}
              onPress={
                schedule.needsPurchaseDate
                  ? () => {
                      triggerLightHaptic();
                      setTab("schedule");
                    }
                  : undefined
              }
            >
              <Text style={[styles.metricLabel, { color: colors.headerSub }]}>NEXT SERVICE</Text>
              <Text
                style={[
                  styles.metricValue,
                  {
                    color: schedule.needsPurchaseDate
                      ? colors.headerSub
                      : serviceSummary.tone === "danger"
                        ? "#F8B3A9"
                        : colors.primary,
                    fontSize: schedule.needsPurchaseDate ? 14 : 18,
                  },
                ]}
              >
                {schedule.needsPurchaseDate
                  ? serviceSummary.shortLabel
                  : serviceSummary.isOverdue
                    ? serviceSummary.shortLabel
                    : formatKm(serviceSummary.targetKm)}
              </Text>
              {!schedule.needsPurchaseDate && serviceSummary.dueDate ? (
                <Text style={[styles.metricSub, { color: colors.headerSub }]}>
                  {serviceSummary.isOverdue
                    ? `Due ${formatShortDateLabel(serviceSummary.dueDate)} · ${formatKm(serviceSummary.targetKm)}`
                    : `or ${formatShortDateLabel(serviceSummary.dueDate)}${
                        serviceSummary.daysUntilDue !== null ? ` (${serviceSummary.daysUntilDue}d)` : ""
                      }`}
                </Text>
              ) : null}
            </Pressable>
          </View>

          {!schedule.needsPurchaseDate ? (
            <View style={{ gap: 5 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ fontSize: 10, fontFamily: fonts.mono, color: colors.headerSub, letterSpacing: 0.4 }}>
                  INTERVAL USED
                </Text>
                <Text style={{ fontSize: 10.5, fontFamily: fonts.monoMedium, color: colors.headerInk, ...tabularNums }}>
                  {Math.round(pct)}%
                  {schedule.progressDriver === "time"
                    ? " · time"
                    : schedule.progressDriver === "km"
                      ? " · distance"
                      : ""}
                </Text>
              </View>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${pct}%`,
                      backgroundColor:
                        serviceSummary.tone === "danger"
                          ? "#F8B3A9"
                          : serviceSummary.tone === "warning"
                            ? colors.apricot
                            : colors.primary,
                    },
                  ]}
                />
              </View>
            </View>
          ) : null}

          {isOwner && (sharesQuery.data?.length ?? 0) > 0 ? (
            <View style={styles.statusMetaRow}>
              <Pressable onPress={() => setShareOpen(true)} hitSlop={6}>
                <Text style={[styles.statusMetaText, { color: colors.primary }]}>
                  Shared ({sharesQuery.data!.length})
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        {/* Rising Warm Linen Beige Sheet */}
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.background, paddingBottom: Math.max(insets.bottom, 24) + 12 },
          ]}
        >
          {urgentDocs.length > 0 ? (
            <Pressable
              disabled={tab === "docs"}
              onPress={() => setTab("docs")}
              style={({ pressed }) => [
                styles.alertCard,
                {
                  backgroundColor: colors.expiryOverlayBg,
                  borderColor: colors.expiryOverlayBorder,
                  opacity: pressed && tab !== "docs" ? 0.8 : 1,
                },
              ]}
            >
              <Text style={[styles.alertCardTitle, { color: colors.expiryText }]}>
                {urgentDocs.length} document alert{urgentDocs.length === 1 ? "" : "s"} (≤{windowDays}d)
              </Text>
              {urgentDocs.map(({ doc, status }) => (
                <Text key={doc.id} style={[styles.alertCardItem, { color: colors.text }]}>
                  • {doc.type === "puc" ? "PUC" : doc.type === "warranty" ? "Warranty" : "Insurance"}
                  {doc.label ? ` (${doc.label})` : ""}: {status.label}
                </Text>
              ))}
            </Pressable>
          ) : null}

          <View style={[styles.tabRow, { borderBottomColor: colors.border }]}>
            {tabs.map((t) => {
              const active = tab === t.key;
              const label = t.alertCount ? `${t.label} (${t.alertCount})` : t.label;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => setTab(t.key)}
                  style={[
                    styles.tabButton,
                    {
                      borderBottomColor: active ? colors.sage : "transparent",
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.tabLabel,
                      {
                        color: active
                          ? colors.text
                          : t.alertCount
                            ? colors.expiryText
                            : colors.textMuted,
                        fontFamily: active ? fonts.sansSemiBold : fonts.sans,
                      },
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {tab === "services" ? (
            <ServicesTab
              vehicleId={vehicleId}
              records={servicesQuery.data ?? []}
              isOwner={isOwner}
              currency={currency}
            />
          ) : null}

          {tab === "schedule" ? (
            <ScheduleTab
              vehicleId={vehicleId}
              vehicle={vehicle}
              records={servicesQuery.data ?? []}
              isOwner={isOwner}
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
              isElectric={vehicle.fuelType === "electric"}
            />
          ) : null}
        </View>

        {isOwner ? (
          <ModalSheet
            visible={shareOpen}
            title="Share Vehicle"
            onClose={() => setShareOpen(false)}
          >
            <SharingTab vehicleId={vehicleId} shares={sharesQuery.data ?? []} />
          </ModalSheet>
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
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  headerBand: {
    paddingHorizontal: 20,
    paddingBottom: 36,
    gap: 12,
  },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 34,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
    paddingRight: 8,
    marginLeft: -4,
  },
  backText: {
    fontSize: 15,
    fontFamily: fonts.sansMedium,
  },
  readOnlyPill: {
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.45)",
    backgroundColor: "rgba(255,255,255,0.12)",
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  readOnlyText: {
    fontSize: 11,
    fontFamily: fonts.sansMedium,
  },
  titleBlock: {
    gap: 2,
  },
  eyebrow: {
    fontSize: 9.5,
    fontFamily: fonts.mono,
    letterSpacing: 0.8,
  },
  title: {
    fontSize: 27,
    fontFamily: fonts.displayBold,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    fontFamily: fonts.sans,
  },
  idBadgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 6,
  },
  idBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.38)",
    backgroundColor: "rgba(255,255,255,0.14)",
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  idBadgeLabel: {
    fontSize: 11.5,
    fontFamily: fonts.sansMedium,
  },
  idBadgeText: {
    fontSize: 12.5,
    fontFamily: fonts.mono,
    letterSpacing: 0.4,
  },
  metricsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
  },
  metricLabel: {
    fontSize: 8.8,
    fontFamily: fonts.mono,
    letterSpacing: 0.6,
  },
  metricValue: {
    fontSize: 18,
    fontFamily: fonts.mono,
    marginTop: 2,
    ...tabularNums,
  },
  metricSub: {
    fontSize: 10.5,
    fontFamily: fonts.mono,
    ...tabularNums,
    marginTop: 2,
  },
  progressTrack: {
    height: 3,
    borderRadius: 1.5,
    backgroundColor: "rgba(255,255,255,0.26)",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 1.5,
  },
  statusMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  statusMetaText: {
    fontSize: 11,
    fontFamily: fonts.mono,
    ...tabularNums,
  },
  sheet: {
    flex: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -20,
    paddingHorizontal: 20,
    paddingTop: 18,
    gap: 14,
  },
  alertCard: {
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth * 1.4,
    paddingHorizontal: 13,
    paddingVertical: 11,
    gap: 3,
  },
  alertCardTitle: {
    fontSize: 12.5,
    fontFamily: fonts.sansMedium,
  },
  alertCardItem: {
    fontSize: 12,
    fontFamily: fonts.sans,
  },
  tabRow: {
    flexDirection: "row",
    gap: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 2,
  },
  tabButton: {
    paddingVertical: 10,
    borderBottomWidth: 2,
    marginBottom: -StyleSheet.hairlineWidth,
  },
  tabLabel: {
    fontSize: 13.5,
  },
});
