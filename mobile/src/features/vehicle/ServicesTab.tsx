import React, { useMemo, useState } from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  createServiceRecord,
  deleteServiceRecord,
  fetchServiceRecordFileBytes,
  parseReceiptEntry,
  updateServiceRecord,
} from "@/api";
import type { ServiceRecord, UploadFileAsset } from "@/api/types";
import { DateField } from "@/components/DateField";
import { ReceiptAutoFillBanner, type AutoFillSummary } from "@/components/ReceiptAutoFillBanner";
import {
  Button,
  Card,
  ChipSelector,
  EmptyState,
  ErrorBanner,
  ModalSheet,
  MoreMenuButton,
  TextField,
  triggerSuccessHaptic,
} from "@/components/ui";
import { previewFileAsync } from "../../../modules/quick-look";
import {
  isPeriodicServiceTitle,
  SERVICE_LOG_SORT_OPTIONS,
  sortServiceRecords,
  type ServiceLogSortMode,
} from "@shared/service-schedule";
import { fonts, tabularNums } from "@/theme/fonts";
import { useTheme } from "@/theme/ThemeProvider";
import { formatKm, formatMajorMoney, todayIsoDate } from "@/utils/format";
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

export function ServicesTab({
  vehicleId,
  records,
  isOwner,
  currency,
}: {
  vehicleId: string;
  records: ServiceRecord[];
  isOwner: boolean;
  currency: string;
}) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceRecord | null>(null);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(todayIsoDate());
  const [odometerKm, setOdometerKm] = useState("");
  const [amount, setAmount] = useState("");
  const [workshop, setWorkshop] = useState("");
  const [items, setItems] = useState("");
  const [serviceKind, setServiceKind] = useState<ServiceKind>("periodic");
  const [kindTouched, setKindTouched] = useState(false);
  const [billFile, setBillFile] = useState<UploadFileAsset | null>(null);
  const [removeExistingBill, setRemoveExistingBill] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [autoFillInfo, setAutoFillInfo] = useState<AutoFillSummary | null>(null);
  const [sortMode, setSortMode] = useState<ServiceLogSortMode>("date_desc");

  const sortedRecords = useMemo(
    () => sortServiceRecords(records, sortMode),
    [records, sortMode],
  );

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["services", vehicleId] });
    void queryClient.invalidateQueries({ queryKey: ["vehicles"] });
    void queryClient.invalidateQueries({ queryKey: ["vehicle", vehicleId] });
  };

  const saveMut = useMutation({
    mutationFn: async () => {
      const payload = {
        title: title.trim(),
        date: date.trim() || todayIsoDate(),
        odometerKm: parseInt(odometerKm, 10) || 0,
        amount: parseInt(amount, 10) || 0,
        workshop: workshop.trim(),
        items: items
          .split(",")
          .map((i) => i.trim())
          .filter(Boolean),
        resetsInterval: serviceKind === "periodic",
        file: billFile || undefined,
        ...(editing && removeExistingBill && !billFile ? { removeFile: true } : {}),
      };
      if (editing) {
        return updateServiceRecord(vehicleId, editing.id, payload);
      }
      return createServiceRecord(vehicleId, payload);
    },
    onSuccess: () => {
      triggerSuccessHaptic();
      void invalidate();
      setModalOpen(false);
    },
  });

  const deleteMut = useMutation({
    mutationFn: (serviceId: string) => deleteServiceRecord(vehicleId, serviceId),
    onSuccess: () => {
      triggerSuccessHaptic();
      void invalidate();
    },
  });

  const openAdd = () => {
    setEditing(null);
    setTitle("");
    setDate(todayIsoDate());
    setOdometerKm("");
    setAmount("");
    setWorkshop("");
    setItems("");
    setServiceKind("periodic");
    setKindTouched(false);
    setBillFile(null);
    setRemoveExistingBill(false);
    setError(null);
    setAutoFillInfo(null);
    setModalOpen(true);
  };

  const openEdit = (record: ServiceRecord) => {
    setEditing(record);
    setTitle(record.title);
    setDate(record.date);
    setOdometerKm(String(record.odometerKm));
    setAmount(String(record.amount));
    setWorkshop(record.workshop);
    setItems(record.items.join(", "));
    setServiceKind(record.resetsInterval === false ? "misc" : "periodic");
    setKindTouched(true);
    setBillFile(null);
    setRemoveExistingBill(false);
    setError(null);
    setAutoFillInfo(null);
    setModalOpen(true);
  };

  const handleAttachBill = async (source: ReceiptSource) => {
    try {
      const asset = await pickReceiptFromSource(source);
      if (!asset) return;
      setBillFile(asset);
      setRemoveExistingBill(false);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not attach file.");
    }
  };

  const handleOpenBill = async (record: ServiceRecord) => {
    setOpeningId(record.id);
    let tempFile: File | null = null;
    try {
      const { bytes, mimeType } = await fetchServiceRecordFileBytes(vehicleId, record.id);
      const safeName = (record.fileName || `bill-${record.id}.pdf`)
        .replace(/[^a-zA-Z0-9._-]/g, "_")
        .slice(0, 100);
      tempFile = new File(Paths.cache, `preview-${Date.now()}-${safeName}`);
      await tempFile.write(bytes);

      const titleText = record.fileName || record.title;
      const previewed = await previewFileAsync(tempFile.uri, titleText, mimeType);
      if (!previewed) {
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(tempFile.uri, {
            mimeType,
            dialogTitle: titleText,
          });
        } else {
          Alert.alert("Preview unavailable", "Document preview is not available on this device.");
        }
      }
    } catch (err) {
      Alert.alert("Could not open bill", err instanceof Error ? err.message : "Try again.");
    } finally {
      if (tempFile && Platform.OS !== "android") {
        try {
          if (tempFile.exists) tempFile.delete();
        } catch {
          // ignore cache cleanup errors
        }
      }
      setOpeningId(null);
    }
  };

  const handleScanBill = async (source: ReceiptSource) => {
    setError(null);
    setAutoFillInfo(null);
    try {
      const asset = await pickReceiptFromSource(source);
      if (!asset) return;
      setBillFile(asset);
      setRemoveExistingBill(false);

      if (!modalOpen) {
        setEditing(null);
        setTitle("");
        setDate(todayIsoDate());
        setOdometerKm("");
        setAmount("");
        setWorkshop("");
        setItems("");
        setServiceKind("periodic");
        setKindTouched(false);
        setModalOpen(true);
      }

      setScanning(true);
      const parsed = await parseReceiptEntry("service", asset);
      const filled: string[] = [];

      if (parsed.fields.title) {
        setTitle(parsed.fields.title);
        filled.push("title");
      }
      if (parsed.fields.date) {
        setDate(parsed.fields.date);
        filled.push("date");
      }
      if (parsed.fields.odometerKm !== null) {
        setOdometerKm(String(parsed.fields.odometerKm));
        filled.push("odometer");
      }
      if (parsed.fields.amount !== null) {
        setAmount(String(parsed.fields.amount));
        filled.push("amount");
      }
      if (parsed.fields.workshop) {
        setWorkshop(parsed.fields.workshop);
        filled.push("workshop");
      }
      if (parsed.fields.items.length > 0) {
        setItems(parsed.fields.items.join(", "));
        filled.push("items");
      }
      const nextTitle = parsed.fields.title ?? title;
      const nextItems =
        parsed.fields.items.length > 0
          ? parsed.fields.items
          : items
              .split(",")
              .map((i) => i.trim())
              .filter(Boolean);
      const periodic =
        parsed.fields.isPeriodicService ?? isPeriodicServiceTitle(nextTitle, nextItems);
      setServiceKind(periodic ? "periodic" : "misc");
      setKindTouched(true);
      if (parsed.fields.isPeriodicService != null) {
        filled.push(parsed.fields.isPeriodicService ? "periodic service" : "misc work");
      }

      triggerSuccessHaptic();
      setAutoFillInfo({ fields: filled, warnings: parsed.warnings });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not scan service bill.";
      setError(msg);
      if (!modalOpen) Alert.alert("Could not scan service bill", msg);
    } finally {
      setScanning(false);
    }
  };

  const handleSave = async () => {
    if (!title.trim()) {
      setError("Title is required.");
      return;
    }
    setError(null);
    try {
      await saveMut.mutateAsync();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save service record.");
    }
  };

  const confirmDelete = (record: ServiceRecord) => {
    Alert.alert("Delete service record?", record.title, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteMut.mutate(record.id) },
    ]);
  };

  return (
    <View style={styles.container}>
      {isOwner ? (
        <View style={styles.topActions}>
          <Button label="+ Add Service" onPress={openAdd} style={{ flex: 1 }} />
          <Button
            label="Scan Bill"
            variant="secondary"
            loading={scanning}
            onPress={() =>
              promptReceiptSource(
                (src) => void handleScanBill(src),
                "Scan Service Bill (max 10 MB)",
              )
            }
            style={{ flex: 1 }}
          />
        </View>
      ) : null}

      {records.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sortRow}
        >
          <Text style={[styles.sortLabel, { color: colors.textMuted }]}>Sort:</Text>
          {SERVICE_LOG_SORT_OPTIONS.map((opt) => {
            const active = sortMode === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setSortMode(opt.value)}
                style={[
                  styles.sortChip,
                  {
                    backgroundColor: active ? colors.primary : colors.surfaceElevated,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.sortChipText,
                    { color: active ? colors.primaryText : colors.text },
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {sortedRecords.length === 0 ? (
        <EmptyState
          illustration="service"
          title="No service records yet"
          message={isOwner ? "Log oil changes, periodic services, and repairs." : "No service history shared yet."}
          actionLabel={isOwner ? "Add first service" : undefined}
          onAction={isOwner ? openAdd : undefined}
        />
      ) : (
        sortedRecords.map((r) => (
          <Card key={r.id}>
            <View style={styles.row}>
              <View style={styles.titleWrap}>
                <Text style={[styles.title, { color: colors.text }]}>{r.title}</Text>
                {r.resetsInterval === false ? (
                  <View style={[styles.miscBadge, { backgroundColor: colors.background, borderColor: colors.borderStrong }]}>
                    <Text style={[styles.miscBadgeText, { color: colors.textMuted }]}>Misc</Text>
                  </View>
                ) : null}
              </View>
              <Text style={[styles.amount, { color: colors.text }]}>
                {r.amount === 0 ? "Free" : formatMajorMoney(r.amount, currency)}
              </Text>
              {isOwner ? (
                <MoreMenuButton
                  title={r.title}
                  options={[
                    ...(r.fileUrl ? [{ label: "View Bill", onPress: () => void handleOpenBill(r) }] : []),
                    { label: "Edit Service", onPress: () => openEdit(r) },
                    { label: "Delete", destructive: true, onPress: () => confirmDelete(r) },
                  ]}
                />
              ) : null}
            </View>
            <Text style={[styles.meta, { color: colors.textMuted }]}>
              {r.date} • {formatKm(r.odometerKm)}{r.workshop ? ` • ${r.workshop}` : ""}
            </Text>
            {r.items.length > 0 ? (
              <Text style={[styles.items, { color: colors.text }]}>{r.items.join(", ")}</Text>
            ) : null}
            {r.fileUrl ? (
              <Pressable
                onPress={() => void handleOpenBill(r)}
                disabled={openingId === r.id}
                style={({ pressed }) => [
                  styles.billLink,
                  {
                    borderColor: colors.sageSoftBorder,
                    backgroundColor: colors.sageSoft,
                    opacity: pressed || openingId === r.id ? 0.7 : 1,
                  },
                ]}
              >
                <Text style={[styles.billLinkText, { color: colors.sageText }]} numberOfLines={1}>
                  {openingId === r.id ? "Opening bill..." : `Bill: ${r.fileName || "View attachment"}`}
                </Text>
              </Pressable>
            ) : null}
          </Card>
        ))
      )}

      <ModalSheet
        visible={modalOpen}
        title={editing ? "Edit Service Record" : "Add Service Record"}
        onClose={() => setModalOpen(false)}
      >
        <ErrorBanner message={error} />
        {!editing ? (
          <Button
            label={scanning ? "Reading bill..." : "Auto-fill from Bill (max 10 MB)"}
            variant="secondary"
            loading={scanning}
            disabled={scanning}
            onPress={() =>
              promptReceiptSource(
                (src) => void handleScanBill(src),
                "Scan Service Bill (max 10 MB)",
              )
            }
          />
        ) : null}
        <ReceiptAutoFillBanner info={autoFillInfo} />
        <TextField
          label="Title *"
          value={title}
          onChangeText={(next) => {
            setTitle(next);
            if (!kindTouched) {
              const parsedItems = items
                .split(",")
                .map((i) => i.trim())
                .filter(Boolean);
              setServiceKind(isPeriodicServiceTitle(next, parsedItems) ? "periodic" : "misc");
            }
          }}
          placeholder="e.g. 10,000 km Service"
        />
        <DateField label="Date" value={date} onChangeText={setDate} />
        <TextField label="Odometer (km)" value={odometerKm} onChangeText={setOdometerKm} keyboardType="number-pad" />
        <TextField label={`Amount (${currency})`} value={amount} onChangeText={setAmount} keyboardType="number-pad" />
        <TextField label="Workshop" value={workshop} onChangeText={setWorkshop} placeholder="Service center name" />
        <TextField
          label="Items (comma-separated)"
          value={items}
          onChangeText={(next) => {
            setItems(next);
            if (!kindTouched) {
              const parsedItems = next
                .split(",")
                .map((i) => i.trim())
                .filter(Boolean);
              setServiceKind(isPeriodicServiceTitle(title, parsedItems) ? "periodic" : "misc");
            }
          }}
          placeholder="Engine oil, Filter"
        />
        <ChipSelector<ServiceKind>
          label="Service type"
          options={SERVICE_KIND_OPTIONS}
          value={serviceKind}
          onChange={(next) => {
            setServiceKind(next);
            setKindTouched(true);
          }}
        />
        <Text style={[styles.hint, { color: colors.textMuted }]}>
          {serviceKind === "periodic"
            ? "Links to your periodic service schedule."
            : "Logs spend & updates odometer without linking to a schedule slot."}
        </Text>
        <View style={styles.attachBlock}>
          <Button
            label={
              billFile
                ? `Attached: ${billFile.name}`
                : editing?.fileUrl && !removeExistingBill
                  ? `Replace Bill (${editing.fileName || "current"})`
                  : "Attach Bill PDF / Photo (optional)"
            }
            variant="secondary"
            onPress={() =>
              promptReceiptSource(
                (src) => void handleAttachBill(src),
                "Attach Service Bill (PDF / image)",
              )
            }
          />
          {billFile ? (
            <Pressable onPress={() => setBillFile(null)} style={styles.removeBillBtn}>
              <Text style={[styles.removeBillText, { color: colors.danger }]}>Remove selected file</Text>
            </Pressable>
          ) : editing?.fileUrl && !removeExistingBill ? (
            <Pressable onPress={() => setRemoveExistingBill(true)} style={styles.removeBillBtn}>
              <Text style={[styles.removeBillText, { color: colors.danger }]}>Remove current bill</Text>
            </Pressable>
          ) : null}
        </View>
        <Button label={editing ? "Save Changes" : "Add Service"} onPress={() => void handleSave()} loading={saveMut.isPending} />
      </ModalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  topActions: { flexDirection: "row", gap: 8 },
  sortRow: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 2 },
  sortLabel: { fontSize: 12, fontFamily: fonts.sansMedium, marginRight: 2 },
  sortChip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  sortChipText: { fontSize: 12, fontFamily: fonts.sansMedium },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  titleWrap: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  title: { fontSize: 16, fontFamily: fonts.sansSemiBold, flexShrink: 1 },
  miscBadge: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 7, paddingVertical: 1 },
  miscBadgeText: { fontSize: 10, fontFamily: fonts.sansMedium },
  hint: { fontSize: 12, fontFamily: fonts.sans, marginTop: -4 },
  amount: { fontSize: 14, fontFamily: fonts.monoMedium, ...tabularNums },
  meta: { fontSize: 12, fontFamily: fonts.mono, ...tabularNums },
  items: { fontSize: 13, fontFamily: fonts.sans, lineHeight: 18 },
  billLink: {
    alignSelf: "flex-start",
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 2,
    maxWidth: "100%",
  },
  billLinkText: { fontSize: 12, fontFamily: fonts.sansMedium },
  attachBlock: { gap: 4 },
  removeBillBtn: { alignSelf: "flex-start", paddingVertical: 2 },
  removeBillText: { fontSize: 12, fontFamily: fonts.sansMedium },
});
