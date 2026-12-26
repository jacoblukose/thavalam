import React, { useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createServiceRecord, deleteServiceRecord, updateServiceRecord } from "@/api";
import type { ServiceRecord } from "@/api/types";
import { DateField } from "@/components/DateField";
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  ModalSheet,
  TextField,
  triggerSuccessHaptic,
} from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { formatKm, formatMajorMoney, todayIsoDate } from "@/utils/format";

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

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["services", vehicleId] });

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
    setModalOpen(true);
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
      {isOwner ? <Button label="+ Add Service Record" onPress={openAdd} /> : null}

      {records.length === 0 ? (
        <EmptyState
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
              <Text style={[styles.amount, { color: colors.primary }]}>
                {r.amount === 0 ? "Free" : formatMajorMoney(r.amount, currency)}
              </Text>
            </View>
            <Text style={[styles.meta, { color: colors.textMuted }]}>
              {r.date} • {formatKm(r.odometerKm)}{r.workshop ? ` • ${r.workshop}` : ""}
            </Text>
            {r.items.length > 0 ? (
              <Text style={[styles.items, { color: colors.text }]}>{r.items.join(", ")}</Text>
            ) : null}
            {isOwner ? (
              <View style={styles.actions}>
                <Button label="Edit" variant="secondary" onPress={() => openEdit(r)} style={styles.actionBtn} />
                <Button label="Delete" variant="danger" onPress={() => confirmDelete(r)} style={styles.actionBtn} />
              </View>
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
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  title: { fontSize: 16, fontWeight: "700", flex: 1 },
  amount: { fontSize: 15, fontWeight: "700" },
  meta: { fontSize: 13 },
  items: { fontSize: 13, lineHeight: 18 },
  actions: { flexDirection: "row", gap: 8, marginTop: 6 },
  actionBtn: { flex: 1, minHeight: 38, paddingVertical: 8 },
});
