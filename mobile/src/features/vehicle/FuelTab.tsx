import React, { useState } from "react";
import { Alert, StyleSheet, Switch, Text, View } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFuelLog, deleteFuelLog, parseReceiptEntry, updateFuelLog } from "@/api";
import type { FuelLog, Vehicle } from "@/api/types";
import { DateField } from "@/components/DateField";
import { ReceiptAutoFillBanner, type AutoFillSummary } from "@/components/ReceiptAutoFillBanner";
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
import { fonts, tabularNums } from "@/theme/fonts";
import { useTheme } from "@/theme/ThemeProvider";
import {
  calculateFuelStats,
  efficiencyUnit,
  formatKm,
  formatMinorMoney,
  fuelUnit,
  getFuelEfficiencySeries,
  todayIsoDate,
} from "@/utils/format";
import {
  pickReceiptFromSource,
  promptReceiptSource,
  type ReceiptSource,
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
  const efficiencySeries = getFuelEfficiencySeries(logs, 6);
  const maxEff = efficiencySeries.reduce((m, p) => Math.max(m, p.value), 0);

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
  const [autoFillInfo, setAutoFillInfo] = useState<AutoFillSummary | null>(null);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["fuelLogs", vehicleId] });
    void queryClient.invalidateQueries({ queryKey: ["vehicles"] });
    void queryClient.invalidateQueries({ queryKey: ["vehicle", vehicleId] });
  };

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

  const handleScanReceipt = async (source: ReceiptSource) => {
    setError(null);
    setAutoFillInfo(null);
    try {
      const asset = await pickReceiptFromSource(source);
      if (!asset) return;

      // Open modal immediately so user sees live progress while parsing.
      if (!modalOpen) {
        setEditing(null);
        setDate("");
        setAmount("");
        setCost("");
        setOdoKm("");
        setFullTank(true);
        setStation("");
        setNotes("");
        setModalOpen(true);
      }

      setScanning(true);
      const parsed = await parseReceiptEntry("fuel", asset);
      const hasUseful = Boolean(
        parsed.fields.date ||
          parsed.fields.amount ||
          parsed.fields.cost !== null ||
          parsed.fields.odoKm !== null ||
          parsed.fields.station ||
          parsed.fields.notes,
      );
      if (!hasUseful) {
        const msg =
          parsed.warnings.length > 0
            ? `No usable fuel details were found. (${parsed.warnings[0]})`
            : "No usable fuel details were found in this file. Try a clearer photo or PDF, or enter manually.";
        setError(msg);
        return;
      }
      const filled: string[] = [];

      setDate(parsed.fields.date ?? "");
      if (parsed.fields.date) filled.push("date");

      setAmount(parsed.fields.amount ?? "");
      if (parsed.fields.amount) filled.push("quantity");

      setCost(parsed.fields.cost !== null ? String(parsed.fields.cost / 100) : "");
      if (parsed.fields.cost !== null) filled.push("cost");

      setOdoKm(parsed.fields.odoKm !== null ? String(parsed.fields.odoKm) : "");
      if (parsed.fields.odoKm !== null) filled.push("odometer");

      setFullTank(parsed.fields.fullTank ?? true);
      if (parsed.fields.fullTank !== null) filled.push("full tank");

      setStation(parsed.fields.station ?? "");
      if (parsed.fields.station) filled.push("station");

      setNotes(parsed.fields.notes ?? "");
      if (parsed.fields.notes) filled.push("notes");

      triggerSuccessHaptic();
      setAutoFillInfo({
        fields: filled,
        warnings: parsed.warnings,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not scan receipt.";
      setError(msg);
      if (!modalOpen) Alert.alert("Could not scan receipt", msg);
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
          {efficiencySeries.length > 0 && maxEff > 0 ? (
            <View style={[styles.chartWrap, { borderTopColor: colors.border }]}>
              <View style={styles.chartHeader}>
                <Text style={[styles.chartTitle, { color: colors.textMuted }]}>
                  Recent efficiency ({effUnit})
                </Text>
                <Text style={[styles.chartLatest, { color: colors.sageText }]}>
                  {efficiencySeries[efficiencySeries.length - 1].value.toFixed(1)}
                </Text>
              </View>
              <View style={styles.barsRow}>
                {efficiencySeries.map((pt, idx) => {
                  const isLatest = idx === efficiencySeries.length - 1;
                  const barHeight = Math.max(12, Math.round((pt.value / maxEff) * 64));
                  return (
                    <View key={`${pt.label}-${idx}`} style={styles.barCol}>
                      <Text style={[styles.barValue, { color: isLatest ? colors.text : colors.textMuted }]}>
                        {pt.value.toFixed(1)}
                      </Text>
                      <View
                        style={[
                          styles.bar,
                          {
                            height: barHeight,
                            backgroundColor: isLatest ? colors.primary : "#D7DEC4",
                          },
                        ]}
                      />
                      <Text style={[styles.barLabel, { color: colors.textMuted }]}>{pt.label}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          ) : null}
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
          illustration={vehicle.fuelType === "electric" ? "charge" : "fuel"}
          title={vehicle.fuelType === "electric" ? "No charge logs yet" : "No fuel logs yet"}
          message={
            isOwner
              ? vehicle.fuelType === "electric"
                ? "Log charging sessions to track spending and efficiency."
                : "Log fill-ups to track spending and efficiency."
              : vehicle.fuelType === "electric"
                ? "No charge logs yet."
                : "No fuel logs yet."
          }
          actionLabel={isOwner ? (vehicle.fuelType === "electric" ? "Add charge log" : "Add first log") : undefined}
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
                <Text style={[styles.cost, { color: colors.text }]}>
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
        title={
          editing
            ? vehicle.fuelType === "electric"
              ? "Edit Charge Log"
              : "Edit Fuel Log"
            : vehicle.fuelType === "electric"
              ? "Add Charge Log"
              : "Add Fuel Log"
        }
        onClose={() => setModalOpen(false)}
      >
        <ErrorBanner message={error} />
        {!editing ? (
          <Button
            label={scanning ? "Reading receipt..." : "Auto-fill from Receipt (max 10 MB)"}
            variant="secondary"
            loading={scanning}
            disabled={scanning}
            onPress={() => promptReceiptSource((src) => void handleScanReceipt(src))}
          />
        ) : null}
        <ReceiptAutoFillBanner info={autoFillInfo} />
        <DateField label="Date" value={date} onChangeText={setDate} />
        <TextField label={`Quantity (${unit}) *`} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
        <TextField label={`Total Cost (${currency}) *`} value={cost} onChangeText={setCost} keyboardType="decimal-pad" />
        <TextField label="Odometer (km) *" value={odoKm} onChangeText={setOdoKm} keyboardType="number-pad" />
        <View style={styles.switchRow}>
          <Text style={[styles.switchLabel, { color: colors.text }]}>
            {vehicle.fuelType === "electric" ? "Full charge" : "Full tank"}
          </Text>
          <Switch value={fullTank} onValueChange={setFullTank} trackColor={{ true: colors.primary }} />
        </View>
        <TextField
          label={vehicle.fuelType === "electric" ? "Charger / Station" : "Station"}
          value={station}
          onChangeText={setStation}
          placeholder="Optional"
        />
        <TextField label="Notes" value={notes} onChangeText={setNotes} multiline placeholder="Optional" />
        <Button label={editing ? "Save Changes" : "Add Log"} onPress={() => void handleSave()} loading={saveMut.isPending} />
      </ModalSheet>
    </View>
  );
}

function Stat({ label, value, color, muted }: { label: string; value: string; color: string; muted: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ fontSize: 10, fontFamily: fonts.sansSemiBold, color: muted, textTransform: "uppercase", letterSpacing: 0.45 }}>{label}</Text>
      <Text style={{ fontSize: 15, fontFamily: fonts.monoMedium, color, marginTop: 2, ...tabularNums }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  topActions: { flexDirection: "row", gap: 8 },
  statsRow: { flexDirection: "row", gap: 8 },
  chartWrap: {
    marginTop: 10,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  chartHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  chartTitle: {
    fontSize: 11,
    fontFamily: fonts.sansSemiBold,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  chartLatest: {
    fontSize: 13,
    fontFamily: fonts.monoMedium,
    ...tabularNums,
  },
  barsRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 8,
    height: 98,
  },
  barCol: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 4,
  },
  barValue: {
    fontSize: 10,
    fontFamily: fonts.mono,
    ...tabularNums,
  },
  bar: {
    width: "100%",
    maxWidth: 34,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  barLabel: {
    fontSize: 9,
    fontFamily: fonts.mono,
    ...tabularNums,
  },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rightGroup: { flexDirection: "row", alignItems: "center", gap: 4 },
  title: { fontSize: 16, fontFamily: fonts.sansSemiBold },
  cost: { fontSize: 14, fontFamily: fonts.monoMedium, ...tabularNums },
  metaRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  meta: { fontSize: 12, fontFamily: fonts.mono, flex: 1, ...tabularNums },
  notes: { fontSize: 13, fontFamily: fonts.sans },
  switchRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 4 },
  switchLabel: { fontSize: 15, fontFamily: fonts.sansMedium },
});
