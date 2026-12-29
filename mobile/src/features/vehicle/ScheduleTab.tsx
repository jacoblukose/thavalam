import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateVehicle } from "@/api";
import type { ServiceRecord, Vehicle } from "@/api/types";
import { DateField } from "@/components/DateField";
import {
  Button,
  Card,
  ChipSelector,
  ErrorBanner,
  ModalSheet,
  TextField,
  triggerLightHaptic,
  triggerSuccessHaptic,
} from "@/components/ui";
import { fonts, tabularNums } from "@/theme/fonts";
import { useTheme } from "@/theme/ThemeProvider";
import { formatKm, todayIsoDate } from "@/utils/format";
import {
  buildServiceSchedule,
  parseScheduleOverrides,
  serializeScheduleOverrides,
  type ServiceScheduleOverride,
  type ServiceScheduleSlot,
} from "@shared/service-schedule";

const SLOT_MODE_OPTIONS: Array<{ value: "active" | "completed" | "skipped"; label: string }> = [
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
  { value: "skipped", label: "Skipped" },
];

export function ScheduleTab({
  vehicleId,
  vehicle,
  records,
  isOwner,
}: {
  vehicleId: string;
  vehicle: Vehicle;
  records: ServiceRecord[];
  isOwner: boolean;
}) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const schedule = useMemo(
    () => buildServiceSchedule(vehicle, records),
    [vehicle, records],
  );

  const [editingSlot, setEditingSlot] = useState<ServiceScheduleSlot | null>(null);
  const [addingExtra, setAddingExtra] = useState(false);
  const [label, setLabel] = useState("");
  const [targetKm, setTargetKm] = useState("");
  const [dueDate, setDueDate] = useState(todayIsoDate());
  const [notes, setNotes] = useState("");
  const [slotMode, setSlotMode] = useState<"active" | "completed" | "skipped">("active");
  // "__auto__" -> undefined (auto-match), "__none__" -> null (unlinked), else record ID
  const [linkedChoice, setLinkedChoice] = useState<string>("__auto__");
  const [regDateInput, setRegDateInput] = useState(vehicle.purchaseDate ?? "");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsDateInput, setSettingsDateInput] = useState(vehicle.purchaseDate ?? "");
  const [intervalKmInput, setIntervalKmInput] = useState(String(schedule.intervalKm));
  const [intervalMonthsInput, setIntervalMonthsInput] = useState(String(schedule.intervalMonths));
  const [error, setError] = useState<string | null>(null);

  const saveSettingsMut = useMutation({
    mutationFn: (payload: {
      purchaseDate: string;
      serviceIntervalKm: number;
      serviceIntervalMonths: number;
    }) => updateVehicle(vehicleId, payload),
    onSuccess: () => {
      triggerSuccessHaptic();
      void queryClient.invalidateQueries({ queryKey: ["vehicle", vehicleId] });
      void queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      setSettingsOpen(false);
      setError(null);
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : "Could not save schedule settings.");
    },
  });

  const openSettings = () => {
    setError(null);
    setSettingsDateInput(vehicle.purchaseDate ?? "");
    setIntervalKmInput(String(schedule.intervalKm));
    setIntervalMonthsInput(String(schedule.intervalMonths));
    setSettingsOpen(true);
  };

  const submitSettings = (dateIso: string, kmStr: string, monthsStr: string) => {
    const trimmed = dateIso.trim();
    if (!trimmed) {
      setError("Pick a valid registration or purchase date.");
      return;
    }
    setError(null);
    const kmVal = Math.max(500, Math.round(parseInt(kmStr, 10) || schedule.intervalKm));
    const monthsVal = Math.max(1, Math.round(parseInt(monthsStr, 10) || schedule.intervalMonths));
    saveSettingsMut.mutate({
      purchaseDate: trimmed,
      serviceIntervalKm: kmVal,
      serviceIntervalMonths: monthsVal,
    });
  };

  const saveMut = useMutation({
    mutationFn: (nextOverrides: ServiceScheduleOverride[]) =>
      updateVehicle(vehicleId, {
        serviceScheduleOverrides: serializeScheduleOverrides(nextOverrides),
      }),
    onSuccess: () => {
      triggerSuccessHaptic();
      void queryClient.invalidateQueries({ queryKey: ["vehicle", vehicleId] });
      void queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      setEditingSlot(null);
      setAddingExtra(false);
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : "Could not update schedule.");
    },
  });

  const openEdit = (slot: ServiceScheduleSlot) => {
    setError(null);
    setAddingExtra(false);
    setEditingSlot(slot);
    setLabel(slot.label);
    setTargetKm(String(slot.targetKm));
    setDueDate(slot.dueDate);
    setNotes(slot.notes);
    setSlotMode(slot.skipped ? "skipped" : slot.manuallyCompleted ? "completed" : "active");
    setLinkedChoice(
      slot.linkedRecordOverride === null
        ? "__none__"
        : typeof slot.linkedRecordOverride === "string"
          ? slot.linkedRecordOverride
          : "__auto__",
    );
  };

  const openAddExtra = () => {
    setError(null);
    setEditingSlot(null);
    setAddingExtra(true);
    setLabel("");
    setTargetKm(String((schedule.nextService?.targetKm ?? vehicle.odoKm) + schedule.intervalKm));
    setDueDate(schedule.nextService?.dueDate ?? todayIsoDate());
    setNotes("");
    setSlotMode("active");
    setLinkedChoice("__auto__");
  };

  const handleSave = () => {
    if (!label.trim()) {
      setError("Enter a label for this service.");
      return;
    }
    setError(null);
    const current = parseScheduleOverrides(vehicle.serviceScheduleOverrides);
    const parsedKm = Math.max(0, parseInt(targetKm, 10) || 0);
    const linkedRecordId =
      linkedChoice === "__auto__"
        ? undefined
        : linkedChoice === "__none__"
          ? null
          : linkedChoice;

    if (addingExtra) {
      saveMut.mutate([
        ...current,
        {
          id: `custom-${Date.now().toString(36)}`,
          label: label.trim(),
          targetKm: parsedKm,
          dueDate: dueDate || undefined,
          notes: notes.trim() || undefined,
          skipped: slotMode === "skipped",
          completed: slotMode === "completed",
          isExtra: true,
          ...(linkedRecordId !== undefined ? { linkedRecordId } : {}),
        },
      ]);
      return;
    }

    if (!editingSlot) return;
    const filtered = current.filter((ov) => ov.id !== editingSlot.id);
    saveMut.mutate([
      ...filtered,
      {
        id: editingSlot.id,
        ...(editingSlot.isExtra ? { isExtra: true } : {}),
        label: label.trim(),
        targetKm: parsedKm,
        dueDate: dueDate || undefined,
        notes: notes.trim() || undefined,
        skipped: slotMode === "skipped",
        completed: slotMode === "completed",
        ...(linkedRecordId !== undefined ? { linkedRecordId } : {}),
      },
    ]);
  };

  const handleResetSlot = () => {
    if (!editingSlot) return;
    const current = parseScheduleOverrides(vehicle.serviceScheduleOverrides);
    saveMut.mutate(current.filter((ov) => ov.id !== editingSlot.id));
  };

  const statusMeta = (slot: ServiceScheduleSlot) => {
    switch (slot.status) {
      case "completed":
        return { label: "Completed", bg: colors.sageSoft, fg: colors.sageText, border: colors.sageSoftBorder };
      case "prior":
        return { label: "Prior", bg: colors.background, fg: colors.textMuted, border: colors.borderStrong };
      case "overdue":
        return { label: "Overdue", bg: colors.expiryOverlayBg, fg: colors.expiryText, border: colors.expiryOverlayBorder };
      case "due_soon":
        return { label: "Due soon", bg: colors.primarySoft, fg: "#8A5A00", border: colors.primary };
      case "skipped":
        return { label: "Skipped", bg: colors.background, fg: colors.textMuted, border: colors.borderStrong };
      default:
        return { label: "Upcoming", bg: colors.background, fg: colors.textMuted, border: colors.borderStrong };
    }
  };

  if (schedule.needsPurchaseDate) {
    return (
      <View style={styles.container}>
        <Card style={styles.gateCard}>
          <Text style={[styles.gateTitle, { color: colors.text }]}>
            Add registration / purchase date
          </Text>
          <Text style={[styles.gateMeta, { color: colors.textMuted }]}>
            We don&apos;t guess due dates from model year alone. Enter your vehicle&apos;s real registration or purchase date to activate the service schedule.
          </Text>
          <ErrorBanner message={error} />
          {isOwner ? (
            <View style={{ gap: 10, marginTop: 4 }}>
              <DateField
                label="Registration / purchase date"
                value={regDateInput}
                onChangeText={setRegDateInput}
                presets="past"
              />
              <View style={styles.intervalRow}>
                <View style={{ flex: 1 }}>
                  <TextField
                    label="Interval (km)"
                    value={intervalKmInput}
                    onChangeText={setIntervalKmInput}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <TextField
                    label="Interval (months)"
                    value={intervalMonthsInput}
                    onChangeText={setIntervalMonthsInput}
                    keyboardType="number-pad"
                  />
                </View>
              </View>
              <Button
                label={saveSettingsMut.isPending ? "Saving..." : "Save settings"}
                loading={saveSettingsMut.isPending}
                disabled={!regDateInput.trim()}
                onPress={() => submitSettings(regDateInput, intervalKmInput, intervalMonthsInput)}
              />
            </View>
          ) : (
            <Text style={[styles.gateMeta, { color: colors.textMuted, marginTop: 4 }]}>
              Ask the vehicle owner to add the registration date.
            </Text>
          )}
        </Card>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Card style={styles.summaryCard}>
        <Text style={[styles.summaryTitle, { color: colors.text }]}>
          Every {formatKm(schedule.intervalKm)} or {schedule.intervalMonths} months
        </Text>
        <Text style={[styles.summaryMeta, { color: colors.textMuted }]}>
          Whichever comes first · Anchored from {schedule.anchorDate}
        </Text>
        {schedule.needsLastService ? (
          <Text style={[styles.summaryMeta, { color: colors.textMuted, marginTop: 4 }]}>
            No service history yet — log your last service or mark your latest completed milestone below.
          </Text>
        ) : null}
        {schedule.overdueCount > 0 ? (
          <Text style={[styles.overdueCount, { color: colors.expiryText }]}>
            {schedule.overdueCount} service{schedule.overdueCount === 1 ? "" : "s"} overdue
          </Text>
        ) : null}
        {isOwner ? (
          <View style={styles.summaryActions}>
            <Button
              label="Edit Settings"
              variant="secondary"
              onPress={() => {
                triggerLightHaptic();
                openSettings();
              }}
              style={styles.summaryActionBtn}
            />
            <Button
              label="+ Milestone"
              onPress={() => {
                triggerLightHaptic();
                openAddExtra();
              }}
              style={styles.summaryActionBtn}
            />
          </View>
        ) : null}
      </Card>

      {schedule.slots.map((slot) => {
        const badge = statusMeta(slot);
        return (
          <Pressable
            key={slot.id}
            disabled={!isOwner}
            onPress={() => {
              triggerLightHaptic();
              openEdit(slot);
            }}
            style={({ pressed }) => [
              styles.slotCard,
              {
                backgroundColor:
                  slot.status === "overdue" ? colors.expiryOverlayBg : colors.surfaceElevated,
                borderColor:
                  slot.status === "overdue" ? colors.expiryOverlayBorder : colors.borderStrong,
                opacity: pressed && isOwner ? 0.78 : slot.status === "skipped" ? 0.65 : 1,
              },
            ]}
          >
            <View style={styles.slotTop}>
              <View style={{ flex: 1, gap: 2 }}>
                <View style={styles.titleRow}>
                  <Text style={[styles.slotTitle, { color: colors.text }]} numberOfLines={1}>
                    {slot.label}
                  </Text>
                  {slot.isCustom ? (
                    <Text
                      style={[
                        styles.customTag,
                        { color: colors.textMuted, backgroundColor: colors.background },
                      ]}
                    >
                      {slot.isExtra ? "Custom" : "Edited"}
                    </Text>
                  ) : null}
                </View>
                <Text style={[styles.slotMeta, { color: colors.textMuted }]}>
                  {formatKm(slot.targetKm)} or {slot.dueDate}
                </Text>
              </View>

              <View
                style={[
                  styles.statusPill,
                  { backgroundColor: badge.bg, borderColor: badge.border },
                ]}
              >
                <Text style={[styles.statusText, { color: badge.fg }]}>{badge.label}</Text>
              </View>
            </View>

            {slot.status === "overdue" ? (
              <Text style={[styles.deltaText, { color: colors.expiryText }]}>
                {slot.overdueReason === "both"
                  ? `${formatKm(Math.abs(slot.remainingKm))} & ${Math.abs(slot.daysUntilDue)}d past due`
                  : slot.overdueReason === "date"
                    ? `${Math.abs(slot.daysUntilDue)}d past due`
                    : `${formatKm(Math.abs(slot.remainingKm))} past due`}
              </Text>
            ) : slot.status === "due_soon" ? (
              <Text style={[styles.deltaText, { color: colors.textMuted }]}>
                {slot.daysUntilDue <= 30
                  ? `Due in ${slot.daysUntilDue}d`
                  : `Due in ${formatKm(slot.remainingKm)}`}
              </Text>
            ) : null}

            {slot.matchedRecordTitle ? (
              <Text style={[styles.noteText, { color: colors.sageText }]}>
                Done at {formatKm(slot.matchedRecordKm ?? 0)} · {slot.matchedRecordDate} — {slot.matchedRecordTitle}
              </Text>
            ) : slot.manuallyCompleted ? (
              <Text style={[styles.noteText, { color: colors.sageText }]}>
                Marked completed{slot.notes ? ` · ${slot.notes}` : " (no bill linked)"}
              </Text>
            ) : slot.notes ? (
              <Text style={[styles.noteText, { color: colors.textMuted }]}>{slot.notes}</Text>
            ) : null}
          </Pressable>
        );
      })}

      <ModalSheet
        visible={Boolean(editingSlot) || addingExtra}
        title={addingExtra ? "Add Milestone" : `Edit ${editingSlot?.label ?? "Service"}`}
        onClose={() => {
          setEditingSlot(null);
          setAddingExtra(false);
        }}
      >
        <ErrorBanner message={error} />
        <TextField
          label="Label *"
          value={label}
          onChangeText={setLabel}
          placeholder="e.g. Major post-warranty service"
        />
        <TextField
          label="Target km *"
          value={targetKm}
          onChangeText={setTargetKm}
          keyboardType="number-pad"
        />
        <DateField label="Due date" value={dueDate} onChangeText={setDueDate} presets="expiry" />
        <TextField
          label="Notes"
          value={notes}
          onChangeText={setNotes}
          placeholder="Optional checklist or parts note"
        />
        {records.length > 0 ? (
          <View style={styles.linkSection}>
            <Text style={[styles.linkLabel, { color: colors.textMuted }]}>
              Linked service record
            </Text>
            <View style={styles.linkList}>
              {[
                { id: "__auto__", title: "Auto-match by odometer", meta: "Default ±60% interval window" },
                { id: "__none__", title: "None (leave unmatched)", meta: "Do not auto-link any bill" },
                ...records.map((r) => ({
                  id: r.id,
                  title: `${r.title}${r.resetsInterval === false ? " (Misc)" : ""}`,
                  meta: `${r.date} · ${formatKm(r.odometerKm)}`,
                })),
              ].map((opt) => {
                const selected = linkedChoice === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => {
                      triggerLightHaptic();
                      setLinkedChoice(opt.id);
                    }}
                    style={[
                      styles.linkOption,
                      {
                        borderColor: selected ? colors.sageText : colors.border,
                        backgroundColor: selected ? colors.sageSoft : colors.background,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.radioOuter,
                        { borderColor: selected ? colors.sageText : colors.borderStrong },
                      ]}
                    >
                      {selected ? (
                        <View style={[styles.radioInner, { backgroundColor: colors.sageText }]} />
                      ) : null}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.linkOptTitle,
                          { color: selected ? colors.sageText : colors.text },
                        ]}
                        numberOfLines={1}
                      >
                        {opt.title}
                      </Text>
                      <Text style={[styles.linkOptMeta, { color: colors.textMuted }]}>
                        {opt.meta}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
        <ChipSelector
          label="Status"
          options={SLOT_MODE_OPTIONS}
          value={slotMode}
          onChange={setSlotMode}
        />
        <Button label="Save" onPress={handleSave} loading={saveMut.isPending} />
        {editingSlot?.isCustom ? (
          <Button
            label={editingSlot.isExtra ? "Remove Milestone" : "Reset to Default"}
            variant="secondary"
            disabled={saveMut.isPending}
            onPress={handleResetSlot}
          />
        ) : null}
      </ModalSheet>

      <ModalSheet
        visible={settingsOpen}
        title="Schedule Settings"
        onClose={() => setSettingsOpen(false)}
      >
        <ErrorBanner message={error} />
        <DateField
          label="Registration / purchase date"
          value={settingsDateInput}
          onChangeText={setSettingsDateInput}
          presets="past"
        />
        <View style={styles.intervalRow}>
          <View style={{ flex: 1 }}>
            <TextField
              label="Interval (km)"
              value={intervalKmInput}
              onChangeText={setIntervalKmInput}
              keyboardType="number-pad"
            />
          </View>
          <View style={{ flex: 1 }}>
            <TextField
              label="Interval (months)"
              value={intervalMonthsInput}
              onChangeText={setIntervalMonthsInput}
              keyboardType="number-pad"
            />
          </View>
        </View>
        <Button
          label={saveSettingsMut.isPending ? "Saving..." : "Save Settings"}
          loading={saveSettingsMut.isPending}
          disabled={!settingsDateInput.trim()}
          onPress={() => submitSettings(settingsDateInput, intervalKmInput, intervalMonthsInput)}
        />
      </ModalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  gateCard: { gap: 8, paddingVertical: 16 },
  gateTitle: { fontSize: 15, fontFamily: fonts.sansSemiBold },
  gateMeta: { fontSize: 12.5, fontFamily: fonts.sans, lineHeight: 18 },
  summaryCard: { gap: 4 },
  summaryTitle: { fontSize: 14.5, fontFamily: fonts.sansSemiBold },
  summaryMeta: { fontSize: 11.5, fontFamily: fonts.mono, ...tabularNums },
  overdueCount: { fontSize: 12, fontFamily: fonts.sansMedium, marginTop: 2 },
  summaryActions: { flexDirection: "row", gap: 8, marginTop: 8 },
  summaryActionBtn: { flex: 1, minHeight: 38, paddingVertical: 8 },
  intervalRow: { flexDirection: "row", gap: 10 },
  slotCard: {
    borderWidth: StyleSheet.hairlineWidth * 1.4,
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 11,
    gap: 4,
  },
  slotTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  slotTitle: {
    fontSize: 13.5,
    fontFamily: fonts.sansMedium,
    flexShrink: 1,
  },
  customTag: {
    fontSize: 9.5,
    fontFamily: fonts.sansMedium,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    overflow: "hidden",
  },
  slotMeta: {
    fontSize: 10.5,
    fontFamily: fonts.mono,
    ...tabularNums,
  },
  statusPill: {
    borderWidth: StyleSheet.hairlineWidth * 1.2,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusText: {
    fontSize: 10,
    fontFamily: fonts.sansMedium,
  },
  deltaText: {
    fontSize: 10.5,
    fontFamily: fonts.mono,
    ...tabularNums,
  },
  noteText: {
    fontSize: 11,
    fontFamily: fonts.sans,
  },
  linkSection: {
    gap: 6,
  },
  linkLabel: {
    fontSize: 12,
    fontFamily: fonts.sansMedium,
  },
  linkList: {
    gap: 6,
  },
  linkOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth * 1.4,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  radioOuter: {
    width: 16,
    height: 16,
    borderRadius: 999,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  radioInner: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  linkOptTitle: {
    fontSize: 12.5,
    fontFamily: fonts.sansMedium,
  },
  linkOptMeta: {
    fontSize: 10.5,
    fontFamily: fonts.mono,
    ...tabularNums,
  },
});
