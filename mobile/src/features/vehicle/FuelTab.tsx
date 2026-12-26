import React, { useState } from "react";
import { Alert, StyleSheet, Switch, Text, View } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFuelLog, deleteFuelLog, parseReceiptEntry, updateFuelLog } from "@/api";
import type { FuelLog, Vehicle } from "@/api/types";
import { DateField } from "@/components/DateField";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  ModalSheet,
  MoreMenuButton,
  TextField,
  triggerSuccessHaptic,
} from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import {
  calculateFuelStats,
  efficiencyUnit,
  formatKm,
  formatMinorMoney,
  fuelUnit,
  todayIsoDate,
} from "@/utils/format";
import {
  pickReceiptFile,
  pickReceiptFromCamera,
  pickReceiptFromLibrary,
  promptReceiptSource,
} from "@/utils/receiptPicker";

export function FuelTab({
  vehicleId,
  vehicle,
  logs,
  isOwner,
  currency,
}: {
  vehicleId: string;
  vehicle: Vehicle;
  logs: FuelLog[];
  isOwner: boolean;
  currency: string;
}) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const unit = fuelUnit(vehicle.fuelType);
  const effUnit = efficiencyUnit(vehicle.fuelType);
  const stats = calculateFuelStats(logs);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FuelLog | null>(null);
  const [date, setDate] = useState(todayIsoDate());
  const [amount, setAmount] = useState("");
  const [cost, setCost] = useState("");
  const [odoKm, setOdoKm] = useState("");
  const [fullTank, setFullTank] = useState(true);
  const [station, setStation] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [autoFillInfo, setAutoFillInfo] = useState<{
    fields: string[];
    warnings: string[];
  } | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["fuelLogs", vehicleId] });

  const saveMut = useMutation({
    mutationFn: async () => {
      const payload = {
        date: date.trim() || todayIsoDate(),
        amount: amount.trim(),
        cost: Math.round((parseFloat(cost) || 0) * 100),
        odoKm: parseInt(odoKm, 10) || 0,
        fullTank,
        station: station.trim() || null,
        notes: notes.trim() || null,
      };
      if (editing) {
        return updateFuelLog(vehicleId, editing.id, payload);
      }
      return createFuelLog(vehicleId, payload);
    },
    onSuccess: () => {
      triggerSuccessHaptic();
      void invalidate();
      setModalOpen(false);
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteFuelLog(vehicleId, id),
    onSuccess: () => {
      triggerSuccessHaptic();
      void invalidate();
    },
  });

  const openAdd = () => {
    setEditing(null);
    setDate(todayIsoDate());
    setAmount("");
    setCost("");
    setOdoKm(String(vehicle.odoKm || ""));
    setFullTank(true);
    setStation("");
    setNotes("");
    setError(null);
    setAutoFillInfo(null);
    setModalOpen(true);
  };

  const openEdit = (log: FuelLog) => {
    setEditing(log);
    setDate(log.date);
    setAmount(log.amount);
    setCost(String(log.cost / 100));
    setOdoKm(String(log.odoKm));
    setFullTank(log.fullTank);
    setStation(log.station ?? "");
    setNotes(log.notes ?? "");
    setError(null);
    setAutoFillInfo(null);
    setModalOpen(true);
  };

  const handleScanReceipt = async (source: "camera" | "photos" | "file") => {
    setError(null);
    setAutoFillInfo(null);
    try {
      const asset =
        source === "camera"
          ? await pickReceiptFromCamera()
          : source === "photos"
            ? await pickReceiptFromLibrary()
            : await pickReceiptFile();
      if (!asset) return;

      // Open modal immediately so user sees live progress while parsing.
      if (!modalOpen) {
        setEditing(null);
        setDate(todayIsoDate());
        setAmount("");
        setCost("");
        setOdoKm(String(vehicle.odoKm || ""));
        setFullTank(true);
        setStation("");
        setNotes("");
        setModalOpen(true);
      }

      setScanning(true);
      const parsed = await parseReceiptEntry("fuel", asset);
      const filled: string[] = [];

      if (parsed.fields.date) {
        setDate(parsed.fields.date);
        filled.push("date");
      }
      if (parsed.fields.amount) {
        setAmount(parsed.fields.amount);
        filled.push("quantity");
      }
      if (parsed.fields.cost !== null) {
        setCost(String(parsed.fields.cost / 100));
        filled.push("cost");
      }
      if (parsed.fields.odoKm !== null) {
        setOdoKm(String(parsed.fields.odoKm));
        filled.push("odometer");
      }
      if (parsed.fields.fullTank !== null) {
        setFullTank(parsed.fields.fullTank);
        filled.push("full tank");
      }
      if (parsed.fields.station) {
        setStation(parsed.fields.station);
        filled.push("station");
      }
      if (parsed.fields.notes) {
        setNotes(parsed.fields.notes);
        filled.push("notes");
      }

      triggerSuccessHaptic();
      setAutoFillInfo({
        fields: filled,
        warnings: parsed.warnings,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not scan receipt.");
    } finally {
      setScanning(false);
    }
  };

  const handleSave = async () => {
    if (!amount.trim() || !cost.trim() || !odoKm.trim()) {
      setError("Quantity, cost, and odometer are required.");
      return;
    }
    setError(null);
    try {
      await saveMut.mutateAsync();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save fuel log.");
    }
  };

  return (
    <View style={styles.container}>
      {logs.length > 0 ? (
        <Card>
          <View style={styles.statsRow}>
            <Stat
              label="Total Spend"
              value={formatMinorMoney(stats.totalCostMinor, currency)}
              color={colors.text}
              muted={colors.textMuted}
            />
            <Stat
              label="Avg Efficiency"
              value={stats.avgEfficiency ? `${stats.avgEfficiency.toFixed(1)} ${effUnit}` : "—"}
              color={colors.primary}
              muted={colors.textMuted}
            />
            <Stat
              label="Cost / km"
              value={stats.costPerKmMinor ? formatMinorMoney(stats.costPerKmMinor, currency) : "—"}
              color={colors.text}
              muted={colors.textMuted}
            />
          </View>
        </Card>
      ) : null}

      {isOwner ? (
        <View style={styles.topActions}>
          <Button
            label={`+ Log ${vehicle.fuelType === "electric" ? "Charge" : "Fuel"}`}
            onPress={openAdd}
            style={{ flex: 1 }}
          />
          <Button
            label="Scan Receipt"
            variant="secondary"
            loading={scanning}
            onPress={() => promptReceiptSource((src) => void handleScanReceipt(src))}
            style={{ flex: 1 }}
          />
        </View>
      ) : null}

      {logs.length === 0 ? (
        <EmptyState
          title="No logs yet"
          message={isOwner ? "Log fill-ups or charges to track spending and efficiency." : "No fuel logs yet."}
          actionLabel={isOwner ? "Add first log" : undefined}
          onAction={isOwner ? openAdd : undefined}
        />
      ) : (
        logs.map((log) => (
          <Card key={log.id}>
            <View style={styles.row}>
              <Text style={[styles.title, { color: colors.text }]}>
                {log.amount} {unit}
              </Text>
              <View style={styles.rightGroup}>
                <Text style={[styles.cost, { color: colors.primary }]}>
                  {formatMinorMoney(log.cost, currency)}
                </Text>
                {isOwner ? (
                  <MoreMenuButton
                    title={`${log.date} — ${log.amount} ${unit}`}
                    options={[
                      { label: "Edit Log", onPress: () => openEdit(log) },
                      {
                        label: "Delete",
                        destructive: true,
                        onPress: () =>
                          Alert.alert("Delete log?", `${log.date} — ${log.amount} ${unit}`, [
                            { text: "Cancel", style: "cancel" },
                            { text: "Delete", style: "destructive", onPress: () => deleteMut.mutate(log.id) },
                          ]),
                      },
                    ]}
                  />
                ) : null}
              </View>
            </View>
            <View style={styles.metaRow}>
              <Text style={[styles.meta, { color: colors.textMuted }]}>
                {log.date} • {formatKm(log.odoKm)}{log.station ? ` • ${log.station}` : ""}
              </Text>
              {log.fullTank ? <Badge label="Full" tone="success" /> : null}
            </View>
            {log.notes ? <Text style={[styles.notes, { color: colors.text }]}>{log.notes}</Text> : null}
          </Card>
        ))
      )}

      <ModalSheet
        visible={modalOpen}
        title={editing ? "Edit Fuel Log" : "Add Fuel Log"}
        onClose={() => setModalOpen(false)}
      >
        <ErrorBanner message={error} />
        {!editing ? (
          <Button
            label={scanning ? "Reading receipt..." : "Auto-fill from Receipt (max 5 MB)"}
            variant="secondary"
            loading={scanning}
            disabled={scanning}
            onPress={() => promptReceiptSource((src) => void handleScanReceipt(src))}
          />
        ) : null}
        {autoFillInfo ? (
          <Card style={{ borderColor: colors.primary, backgroundColor: `${colors.primary}14` }}>
            <Text style={{ color: colors.primary, fontSize: 13, fontWeight: "700" }}>
              {autoFillInfo.fields.length > 0
                ? `Auto-filled: ${autoFillInfo.fields.join(", ")}`
                : "No fields detected — enter manually"}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 12 }}>
              Please review and edit any field before saving.
            </Text>
            {autoFillInfo.warnings.map((w, i) => (
              <Text key={i} style={{ color: colors.warning, fontSize: 12 }}>
                • {w}
              </Text>
            ))}
          </Card>
        ) : null}
        <DateField label="Date" value={date} onChangeText={setDate} />
        <TextField label={`Quantity (${unit}) *`} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
        <TextField label={`Total Cost (${currency}) *`} value={cost} onChangeText={setCost} keyboardType="decimal-pad" />
        <TextField label="Odometer (km) *" value={odoKm} onChangeText={setOdoKm} keyboardType="number-pad" />
        <View style={styles.switchRow}>
          <Text style={[styles.switchLabel, { color: colors.text }]}>Full tank / Full charge</Text>
          <Switch value={fullTank} onValueChange={setFullTank} trackColor={{ true: colors.primary }} />
        </View>
        <TextField label="Station" value={station} onChangeText={setStation} placeholder="Optional" />
        <TextField label="Notes" value={notes} onChangeText={setNotes} multiline placeholder="Optional" />
        <Button label={editing ? "Save Changes" : "Add Log"} onPress={() => void handleSave()} loading={saveMut.isPending} />
      </ModalSheet>
    </View>
  );
}

function Stat({ label, value, color, muted }: { label: string; value: string; color: string; muted: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ fontSize: 11, fontWeight: "600", color: muted, textTransform: "uppercase" }}>{label}</Text>
      <Text style={{ fontSize: 15, fontWeight: "700", color, marginTop: 2 }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  topActions: { flexDirection: "row", gap: 8 },
  statsRow: { flexDirection: "row", gap: 8 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rightGroup: { flexDirection: "row", alignItems: "center", gap: 4 },
  title: { fontSize: 16, fontWeight: "700" },
  cost: { fontSize: 15, fontWeight: "700" },
  metaRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  meta: { fontSize: 13, flex: 1 },
  notes: { fontSize: 13 },
  switchRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 4 },
  switchLabel: { fontSize: 15, fontWeight: "500" },
});
