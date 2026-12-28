import React, { useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createServiceRecord, deleteServiceRecord, parseReceiptEntry, updateServiceRecord } from "@/api";
import type { ServiceRecord } from "@/api/types";
import { DateField } from "@/components/DateField";
import { ReceiptAutoFillBanner, type AutoFillSummary } from "@/components/ReceiptAutoFillBanner";
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  ModalSheet,
  MoreMenuButton,
  TextField,
  triggerSuccessHaptic,
} from "@/components/ui";
import { fonts, tabularNums } from "@/theme/fonts";
import { useTheme } from "@/theme/ThemeProvider";
import { formatKm, formatMajorMoney, todayIsoDate } from "@/utils/format";
import {
  pickReceiptFromSource,
  promptReceiptSource,
  type ReceiptSource,
} from "@/utils/receiptPicker";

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
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [autoFillInfo, setAutoFillInfo] = useState<AutoFillSummary | null>(null);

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
    setError(null);
    setAutoFillInfo(null);
    setModalOpen(true);
  };

  const handleScanBill = async (source: ReceiptSource) => {
    setError(null);
    setAutoFillInfo(null);
    try {
      const asset = await pickReceiptFromSource(source);
      if (!asset) return;

      if (!modalOpen) {
        setEditing(null);
        setTitle("");
        setDate(todayIsoDate());
        setOdometerKm("");
        setAmount("");
        setWorkshop("");
        setItems("");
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

      {records.length === 0 ? (
        <EmptyState
          illustration="service"
          title="No service records yet"
          message={isOwner ? "Log oil changes, periodic services, and repairs." : "No service history shared yet."}
          actionLabel={isOwner ? "Add first service" : undefined}
          onAction={isOwner ? openAdd : undefined}
        />
      ) : (
        records.map((r) => (
          <Card key={r.id}>
            <View style={styles.row}>
              <Text style={[styles.title, { color: colors.text }]}>{r.title}</Text>
              <Text style={[styles.amount, { color: colors.text }]}>
                {r.amount === 0 ? "Free" : formatMajorMoney(r.amount, currency)}
              </Text>
              {isOwner ? (
                <MoreMenuButton
                  title={r.title}
                  options={[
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
        <TextField label="Title *" value={title} onChangeText={setTitle} placeholder="e.g. 10,000 km Service" />
        <DateField label="Date" value={date} onChangeText={setDate} />
        <TextField label="Odometer (km)" value={odometerKm} onChangeText={setOdometerKm} keyboardType="number-pad" />
        <TextField label={`Amount (${currency})`} value={amount} onChangeText={setAmount} keyboardType="number-pad" />
        <TextField label="Workshop" value={workshop} onChangeText={setWorkshop} placeholder="Service center name" />
        <TextField label="Items (comma-separated)" value={items} onChangeText={setItems} placeholder="Engine oil, Filter" />
        <Button label={editing ? "Save Changes" : "Add Service"} onPress={() => void handleSave()} loading={saveMut.isPending} />
      </ModalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  topActions: { flexDirection: "row", gap: 8 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  title: { fontSize: 16, fontFamily: fonts.sansSemiBold, flex: 1 },
  amount: { fontSize: 14, fontFamily: fonts.monoMedium, ...tabularNums },
  meta: { fontSize: 12, fontFamily: fonts.mono, ...tabularNums },
  items: { fontSize: 13, fontFamily: fonts.sans, lineHeight: 18 },
});
