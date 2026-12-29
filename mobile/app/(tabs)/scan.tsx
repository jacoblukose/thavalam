import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createDocument,
  createFuelLog,
  createServiceRecord,
  fetchVehicles,
  parseReceiptEntry,
  updateVehicle,
} from "@/api";
import type {
  DocumentType,
  ParseCategory,
  ParseEntryResult,
  ParsedDocumentFields,
  ParsedFuelFields,
  ParsedOdometerFields,
  ParsedServiceFields,
  UploadFileAsset,
} from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { Icon } from "@/components/Icon";
import { ThemedIllustration } from "@/components/ThemedIllustration";
import {
  Button,
  Card,
  ChipSelector,
  EmptyState,
  ErrorBanner,
  TextField,
  triggerLightHaptic,
  triggerSuccessHaptic,
} from "@/components/ui";
import { fonts, tabularNums } from "@/theme/fonts";
import { useTheme } from "@/theme/ThemeProvider";
import { isPeriodicServiceTitle } from "@shared/service-schedule";
import { formatKm, formatMajorMoney, formatMinorMoney, todayIsoDate } from "@/utils/format";
import {
  pickReceiptFromSource,
  promptReceiptSource,
  type ReceiptSource,
} from "@/utils/receiptPicker";

type ServiceKind = "periodic" | "misc";

const SERVICE_KIND_OPTIONS: Array<{ value: ServiceKind; label: string }> = [
  { value: "periodic", label: "Periodic" },
  { value: "misc", label: "Misc / top-up" },
];

const CATEGORY_OPTIONS: Array<{ value: ParseCategory; label: string }> = [
  { value: "service", label: "Service" },
  { value: "fuel", label: "Fuel" },
  { value: "insurance", label: "Insurance" },
  { value: "pollution", label: "PUC" },
  { value: "warranty", label: "Warranty" },
  { value: "odometer", label: "Odometer" },
];

export default function ScanScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const currency = user?.currency || "INR";

  const [category, setCategory] = useState<ParseCategory>("service");
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>("");
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pickedFile, setPickedFile] = useState<UploadFileAsset | null>(null);
  const [parsed, setParsed] = useState<ParseEntryResult | null>(null);
  const [serviceKind, setServiceKind] = useState<ServiceKind>("periodic");
  const [odoInput, setOdoInput] = useState("");
  const [savedTab, setSavedTab] = useState<"services" | "fuel" | "docs" | "odometer" | null>(null);

  const scanLineAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!scanning) {
      scanLineAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineAnim, {
          toValue: 1,
          duration: 720,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(scanLineAnim, {
          toValue: 0,
          duration: 720,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [scanning, scanLineAnim]);

  const vehiclesQuery = useQuery({
    queryKey: ["vehicles"],
    queryFn: fetchVehicles,
  });

  const ownedVehicles = useMemo(
    () => (vehiclesQuery.data ?? []).filter((v) => v.userId === user?.id),
    [vehiclesQuery.data, user?.id],
  );

  const activeVehicle =
    ownedVehicles.find((v) => v.id === selectedVehicleId) ?? ownedVehicles[0] ?? null;
  const isElectric = activeVehicle?.fuelType === "electric";
  const visibleCategoryOptions = useMemo(
    () =>
      isElectric
        ? CATEGORY_OPTIONS.filter((opt) => opt.value !== "pollution")
        : CATEGORY_OPTIONS,
    [isElectric],
  );

  useEffect(() => {
    if (isElectric && category === "pollution") {
      setCategory("insurance");
      setParsed(null);
      setSavedTab(null);
      setError(null);
    }
  }, [isElectric, category]);

  useEffect(() => {
    if (!selectedVehicleId && ownedVehicles[0]) {
      setSelectedVehicleId(ownedVehicles[0].id);
    }
  }, [ownedVehicles, selectedVehicleId]);

  const handleStartScan = async (source: ReceiptSource) => {
    setError(null);
    setParsed(null);
    setSavedTab(null);
    try {
      const asset = await pickReceiptFromSource(source);
      if (!asset) return;
      setPickedFile(asset);
      setScanning(true);
      const result = await parseReceiptEntry(category, asset);
      setParsed(result);
      if (result.category === "service") {
        const f = result.fields as ParsedServiceFields;
        const periodic = f.isPeriodicService ?? isPeriodicServiceTitle(f.title, f.items);
        setServiceKind(periodic ? "periodic" : "misc");
      } else if (result.category === "odometer") {
        const f = result.fields as ParsedOdometerFields;
        setOdoInput(f.odoKm != null ? String(f.odoKm) : "");
      }
      triggerSuccessHaptic();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read receipt. Try a clearer photo.");
    } finally {
      setScanning(false);
    }
  };

  const saveMut = useMutation({
    mutationFn: async () => {
      if (!activeVehicle || !parsed) throw new Error("Pick a vehicle and scan a receipt first.");
      if (parsed.category === "odometer") {
        const nextOdo = parseInt(odoInput.replace(/,/g, "").trim(), 10);
        if (!Number.isFinite(nextOdo) || nextOdo <= 0) {
          throw new Error("Enter a valid odometer reading in km.");
        }
        await updateVehicle(activeVehicle.id, { odoKm: nextOdo });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["vehicles"] }),
          queryClient.invalidateQueries({ queryKey: ["vehicle", activeVehicle.id] }),
        ]);
        return "odometer" as const;
      }
      if (parsed.category === "service") {
        const f = parsed.fields as ParsedServiceFields;
        await createServiceRecord(activeVehicle.id, {
          title: f.title || "Workshop Service",
          date: f.date || todayIsoDate(),
          odometerKm: f.odometerKm ?? activeVehicle.odoKm ?? 0,
          amount: f.amount ?? 0,
          workshop: f.workshop || "",
          items: f.items || [],
          resetsInterval: serviceKind === "periodic",
          file: pickedFile || undefined,
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["services", activeVehicle.id] }),
          queryClient.invalidateQueries({ queryKey: ["vehicles"] }),
          queryClient.invalidateQueries({ queryKey: ["vehicle", activeVehicle.id] }),
        ]);
        return "services" as const;
      }
      if (parsed.category === "fuel") {
        const f = parsed.fields as ParsedFuelFields;
        await createFuelLog(activeVehicle.id, {
          date: f.date || todayIsoDate(),
          amount: f.amount || "0",
          cost: f.cost ?? 0,
          odoKm: f.odoKm ?? activeVehicle.odoKm ?? 0,
          fullTank: f.fullTank ?? true,
          station: f.station || null,
          notes: f.notes || null,
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["fuelLogs", activeVehicle.id] }),
          queryClient.invalidateQueries({ queryKey: ["vehicles"] }),
          queryClient.invalidateQueries({ queryKey: ["vehicle", activeVehicle.id] }),
        ]);
        return "fuel" as const;
      }
      const f = parsed.fields as ParsedDocumentFields;
      const docType: DocumentType =
        parsed.category === "pollution"
          ? "puc"
          : parsed.category === "warranty"
            ? "warranty"
            : "insurance";
      await createDocument(activeVehicle.id, {
        type: docType,
        label: f.label || undefined,
        expiryDate: f.expiryDate || todayIsoDate(),
        notes: f.notes || undefined,
        file: pickedFile || undefined,
      });
      await queryClient.invalidateQueries({ queryKey: ["documents", activeVehicle.id] });
      await queryClient.invalidateQueries({ queryKey: ["allDocuments"] });
      return "docs" as const;
    },
    onSuccess: (destTab) => {
      triggerSuccessHaptic();
      setSavedTab(destTab);
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : "Could not save entry.");
    },
  });

  const scanTranslateY = scanLineAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [12, 135],
  });

  if (!vehiclesQuery.isLoading && ownedVehicles.length === 0) {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={styles.container}
      >
        <EmptyState
          illustration="emptyGarage"
          title="Add a vehicle first"
          message="Once a car or bike is in your garage, snap receipts here to log services, fuel, or renewals."
          actionLabel="Go to Garage"
          onAction={() => router.replace("/(tabs)")}
        />
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
    >
      <View style={[styles.header, { backgroundColor: colors.headerBg, paddingTop: insets.top + 14, marginHorizontal: -16, marginTop: -12, paddingHorizontal: 20, paddingBottom: 24, marginBottom: 4 }]}>
        <Text style={[styles.eyebrow, { color: colors.primary }]}>QUICK LOG</Text>
        <Text style={[styles.heading, { color: colors.headerInk }]}>Scan receipt</Text>
        <Text style={[styles.sub, { color: colors.headerSub }]}>
          Auto-extract odometer, workshop, fuel volume, or expiry date from a photo or PDF.
        </Text>
      </View>

      <View
        style={[
          styles.artWrap,
          {
            backgroundColor: colors.headerBg,
            borderRadius: 12,
            height: 150,
            justifyContent: "center",
            alignItems: "center",
            marginTop: 4,
          },
        ]}
      >
        <View
          style={{
            width: 84,
            height: 84,
            borderRadius: 18,
            borderWidth: 1.5,
            borderColor: colors.primary,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "rgba(255,255,255,0.08)",
          }}
        >
          <Icon name="scanLine" size={34} color={colors.primary} />
        </View>
        {scanning ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.scanBeam,
              {
                backgroundColor: colors.primary,
                transform: [{ translateY: scanTranslateY }],
              },
            ]}
          />
        ) : null}
      </View>

      <ErrorBanner message={error} />

      <Card style={styles.selectors}>
        <ChipSelector
          label="Entry type"
          options={visibleCategoryOptions}
          value={category}
          onChange={(next) => {
            setCategory(next);
            setParsed(null);
            setSavedTab(null);
            setError(null);
          }}
        />
        {ownedVehicles.length > 0 ? (
          <ChipSelector
            label="Vehicle"
            options={ownedVehicles.map((v) => ({ value: v.id, label: v.nickname }))}
            value={activeVehicle?.id ?? ""}
            onChange={(next) => {
              setSelectedVehicleId(next);
              setSavedTab(null);
            }}
          />
        ) : null}
      </Card>

      {savedTab && activeVehicle ? (
        <Card style={styles.resultCard}>
          <View style={styles.successRow}>
            <Icon name="check" size={14} color={colors.success} />
            <Text style={[styles.successBadge, { color: colors.success }]}>Saved to {activeVehicle.nickname}</Text>
          </View>
          <Text style={[styles.resultNote, { color: colors.textMuted }]}>
            {savedTab === "odometer"
              ? "Your vehicle odometer has been updated."
              : "Your entry has been logged and your garage history is up to date."}
          </Text>
          <Button
            label={`Open ${activeVehicle.nickname}`}
            onPress={() => {
              setParsed(null);
              setPickedFile(null);
              const nextTab = savedTab === "odometer" ? "services" : savedTab;
              setSavedTab(null);
              router.push({
                pathname: "/vehicle/[id]",
                params: { id: activeVehicle.id, tab: nextTab },
              });
            }}
          />
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              setParsed(null);
              setPickedFile(null);
              setSavedTab(null);
            }}
            style={styles.resetLink}
          >
            <Text style={[styles.resetLinkText, { color: colors.sageText }]}>Scan another</Text>
          </Pressable>
        </Card>
      ) : parsed ? (
        <Card style={styles.resultCard}>
          <View style={styles.successRow}>
            <Icon name="check" size={14} color={colors.success} />
            <Text style={[styles.successBadge, { color: colors.success }]}>Receipt parsed</Text>
          </View>

          {parsed.category === "service" ? (() => {
            const f = parsed.fields as ParsedServiceFields;
            return (
              <View style={styles.rows}>
                <SummaryRow label="Title" value={f.title || "Workshop Service"} colors={colors} />
                <SummaryRow label="Workshop" value={f.workshop || "—"} colors={colors} />
                <SummaryRow label="Date" value={f.date || todayIsoDate()} colors={colors} mono />
                <SummaryRow
                  label="Odometer"
                  value={f.odometerKm != null ? formatKm(f.odometerKm) : "—"}
                  colors={colors}
                  mono
                />
                <SummaryRow
                  label="Total"
                  value={f.amount != null ? formatMajorMoney(f.amount, currency) : "—"}
                  colors={colors}
                  accent
                  mono
                />
                <View style={{ marginTop: 4, gap: 4 }}>
                  <ChipSelector<ServiceKind>
                    label="Service type"
                    options={SERVICE_KIND_OPTIONS}
                    value={serviceKind}
                    onChange={setServiceKind}
                  />
                  <Text style={[styles.warnings, { color: colors.textMuted }]}>
                    {serviceKind === "periodic"
                      ? "Resets your next service schedule."
                      : "Logs spend & updates odometer without resetting periodic service."}
                  </Text>
                </View>
              </View>
            );
          })() : null}

          {parsed.category === "fuel" ? (() => {
            const f = parsed.fields as ParsedFuelFields;
            return (
              <View style={styles.rows}>
                <SummaryRow label="Station" value={f.station || "—"} colors={colors} />
                <SummaryRow label="Date" value={f.date || todayIsoDate()} colors={colors} mono />
                <SummaryRow label="Volume" value={f.amount ? `${f.amount}` : "—"} colors={colors} mono />
                <SummaryRow
                  label="Odometer"
                  value={f.odoKm != null ? formatKm(f.odoKm) : "—"}
                  colors={colors}
                  mono
                />
                <SummaryRow
                  label="Total"
                  value={f.cost != null ? formatMinorMoney(f.cost, currency) : "—"}
                  colors={colors}
                  accent
                  mono
                />
              </View>
            );
          })() : null}

          {parsed.category === "insurance" || parsed.category === "pollution" || parsed.category === "warranty" ? (() => {
            const f = parsed.fields as ParsedDocumentFields;
            return (
              <View style={styles.rows}>
                <SummaryRow
                  label="Document"
                  value={
                    parsed.category === "pollution"
                      ? "PUC Certificate"
                      : parsed.category === "warranty"
                        ? "Warranty Certificate"
                        : "Insurance Policy"
                  }
                  colors={colors}
                />
                <SummaryRow label="Label" value={f.label || "—"} colors={colors} />
                <SummaryRow label="Expiry date" value={f.expiryDate || todayIsoDate()} colors={colors} mono />
              </View>
            );
          })() : null}

          {parsed.category === "odometer" ? (() => {
            const f = parsed.fields as ParsedOdometerFields;
            const parsedNum = parseInt(odoInput.replace(/,/g, "").trim(), 10);
            const currentOdo = activeVehicle?.odoKm ?? 0;
            const isLower = Number.isFinite(parsedNum) && parsedNum > 0 && parsedNum < currentOdo;
            return (
              <View style={styles.rows}>
                <SummaryRow
                  label="Current odometer"
                  value={formatKm(currentOdo)}
                  colors={colors}
                  mono
                />
                <TextField
                  label="Detected odometer (km)"
                  keyboardType="number-pad"
                  value={odoInput}
                  onChangeText={setOdoInput}
                  placeholder="e.g. 15420"
                />
                {f.notes ? (
                  <Text style={[styles.warnings, { color: colors.textMuted }]}>{f.notes}</Text>
                ) : null}
                {isLower ? (
                  <Text style={[styles.warnings, { color: colors.expiryText }]}>
                    This reading is lower than your current odometer ({formatKm(currentOdo)}). Double-check before saving.
                  </Text>
                ) : null}
              </View>
            );
          })() : null}

          {parsed.warnings.length > 0 ? (
            <Text style={[styles.warnings, { color: colors.textMuted }]}>
              Note: {parsed.warnings.join(" · ")}
            </Text>
          ) : null}

          <Button
            label={
              parsed.category === "odometer"
                ? `Update odometer${activeVehicle ? ` · ${activeVehicle.nickname}` : ""}`
                : activeVehicle
                  ? `Save to ${activeVehicle.nickname}`
                  : "Save entry"
            }
            loading={saveMut.isPending}
            onPress={() => saveMut.mutate()}
            style={{ marginTop: 4 }}
          />
          <Button
            label="Scan a different file"
            variant="secondary"
            disabled={saveMut.isPending}
            onPress={() =>
              promptReceiptSource(
                (src) => void handleStartScan(src),
                `Scan ${CATEGORY_OPTIONS.find((c) => c.value === category)?.label ?? "Receipt"}`,
              )
            }
          />
        </Card>
      ) : (
        <Button
          label={scanning ? "Reading receipt..." : "Choose camera, photo, or PDF"}
          loading={scanning}
          disabled={scanning || !activeVehicle}
          onPress={() =>
            promptReceiptSource(
              (src) => void handleStartScan(src),
              `Scan ${CATEGORY_OPTIONS.find((c) => c.value === category)?.label ?? "Receipt"}`,
            )
          }
        />
      )}
    </ScrollView>
  );
}

function SummaryRow({
  label,
  value,
  colors,
  mono = false,
  accent = false,
}: {
  label: string;
  value: string;
  colors: { text: string; textMuted: string; sageText: string };
  mono?: boolean;
  accent?: boolean;
}) {
  return (
    <View style={styles.summaryRow}>
      <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text
        style={[
          styles.summaryValue,
          {
            color: accent ? colors.sageText : colors.text,
            fontFamily: mono ? fonts.monoMedium : fonts.sansSemiBold,
          },
          mono ? tabularNums : null,
        ]}
        numberOfLines={1}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 112,
    gap: 14,
  },
  header: {
    gap: 3,
  },
  eyebrow: {
    fontSize: 12,
    fontFamily: fonts.sansSemiBold,
  },
  heading: {
    fontSize: 28,
    fontFamily: fonts.displaySemiBold,
    letterSpacing: -0.4,
  },
  sub: {
    fontSize: 13,
    fontFamily: fonts.sans,
    lineHeight: 19,
  },
  artWrap: {
    alignSelf: "center",
    width: 196,
    height: 184,
    position: "relative",
    overflow: "hidden",
    borderRadius: 20,
  },
  art: {
    width: "100%",
    height: "100%",
  },
  scanBeam: {
    position: "absolute",
    top: 0,
    left: 20,
    right: 20,
    height: 3,
    borderRadius: 2,
    opacity: 0.92,
    zIndex: 2,
  },
  selectors: {
    gap: 12,
  },
  resultCard: {
    gap: 10,
  },
  successRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  successBadge: {
    fontSize: 13,
    fontFamily: fonts.sansSemiBold,
  },
  resultNote: {
    fontSize: 13,
    fontFamily: fonts.sans,
    lineHeight: 19,
  },
  rows: {
    gap: 7,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  summaryLabel: {
    fontSize: 13,
    fontFamily: fonts.sans,
  },
  summaryValue: {
    fontSize: 13,
    flexShrink: 1,
    textAlign: "right",
  },
  warnings: {
    fontSize: 12,
    fontFamily: fonts.sans,
    lineHeight: 17,
  },
  resetLink: {
    alignItems: "center",
    paddingVertical: 6,
  },
  resetLinkText: {
    fontSize: 13,
    fontFamily: fonts.sansSemiBold,
  },
});
