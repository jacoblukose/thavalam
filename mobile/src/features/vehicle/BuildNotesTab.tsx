import React, { useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { upsertBuildNotes } from "@/api";
import type { BuildNote, BuildNoteInput } from "@/api/types";
import { DateField } from "@/components/DateField";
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
import { formatMinorMoney } from "@/utils/format";

function toInputs(notes: BuildNote[]): BuildNoteInput[] {
  return notes.map((n) => ({
    key: n.key,
    value: n.value,
    date: n.date ?? null,
    cost: n.cost ?? null,
    notes: n.notes ?? null,
  }));
}

export function BuildNotesTab({
  vehicleId,
  notes,
  isOwner,
  currency,
}: {
  vehicleId: string;
  notes: BuildNote[];
  isOwner: boolean;
  currency: string;
}) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [keyText, setKeyText] = useState("");
  const [valueText, setValueText] = useState("");
  const [date, setDate] = useState("");
  const [cost, setCost] = useState("");
  const [extraNotes, setExtraNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const totalMinor = notes.reduce((sum, n) => sum + (n.cost ?? 0), 0);

  const saveMut = useMutation({
    mutationFn: (next: BuildNoteInput[]) => upsertBuildNotes(vehicleId, next),
    onSuccess: () => {
      triggerSuccessHaptic();
      void queryClient.invalidateQueries({ queryKey: ["notes", vehicleId] });
      setModalOpen(false);
    },
  });

  const openAdd = () => {
    setEditIndex(null);
    setKeyText("");
    setValueText("");
    setDate("");
    setCost("");
    setExtraNotes("");
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (index: number, note: BuildNote) => {
    setEditIndex(index);
    setKeyText(note.key);
    setValueText(note.value);
    setDate(note.date ?? "");
    setCost(note.cost ? String(note.cost / 100) : "");
    setExtraNotes(note.notes ?? "");
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!keyText.trim() || !valueText.trim()) {
      setError("Both key and value are required.");
      return;
    }
    setError(null);
    const entry: BuildNoteInput = {
      key: keyText.trim(),
      value: valueText.trim(),
      date: date.trim() || null,
      cost: cost.trim() ? Math.round((parseFloat(cost) || 0) * 100) : null,
      notes: extraNotes.trim() || null,
    };
    const next = toInputs(notes);
    if (editIndex === null) {
      next.push(entry);
    } else {
      next[editIndex] = entry;
    }
    try {
      await saveMut.mutateAsync(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save build note.");
    }
  };

  const confirmDelete = (index: number, note: BuildNote) => {
    Alert.alert("Delete note?", note.key, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          const next = toInputs(notes).filter((_, i) => i !== index);
          saveMut.mutate(next);
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      {totalMinor > 0 ? (
        <Card>
          <Text style={[styles.totalLabel, { color: colors.textMuted }]}>Total Build Spend</Text>
          <Text style={[styles.totalValue, { color: colors.text }]}>
            {formatMinorMoney(totalMinor, currency)}
          </Text>
        </Card>
      ) : null}

      {isOwner ? <Button label="+ Add Build Note" onPress={openAdd} /> : null}

      {notes.length === 0 ? (
        <EmptyState
          illustration="build"
          title="No build notes yet"
          message={isOwner ? "Track specs, upgrades, tire sizes, torque values, or mods." : "No build notes shared yet."}
          actionLabel={isOwner ? "Add first note" : undefined}
          onAction={isOwner ? openAdd : undefined}
        />
      ) : (
        notes.map((n, idx) => (
          <Card key={`${n.id}-${idx}`}>
            <View style={styles.row}>
              <Text style={[styles.key, { color: colors.textMuted }]}>{n.key}</Text>
              <View style={styles.rightGroup}>
                {n.cost ? (
                  <Text style={[styles.cost, { color: colors.text }]}>
                    {formatMinorMoney(n.cost, currency)}
                  </Text>
                ) : null}
                {isOwner ? (
                  <MoreMenuButton
                    title={n.key}
                    options={[
                      { label: "Edit Note", onPress: () => openEdit(idx, n) },
                      { label: "Delete", destructive: true, onPress: () => confirmDelete(idx, n) },
                    ]}
                  />
                ) : null}
              </View>
            </View>
            <Text style={[styles.value, { color: colors.text }]}>{n.value}</Text>
            {n.date ? <Text style={[styles.meta, { color: colors.textMuted }]}>{n.date}</Text> : null}
            {n.notes ? <Text style={[styles.meta, { color: colors.text }]}>{n.notes}</Text> : null}
          </Card>
        ))
      )}

      <ModalSheet
        visible={modalOpen}
        title={editIndex === null ? "Add Build Note" : "Edit Build Note"}
        onClose={() => setModalOpen(false)}
      >
        <ErrorBanner message={error} />
        <TextField label="Key *" value={keyText} onChangeText={setKeyText} placeholder="e.g. Tires / Exhaust" />
        <TextField label="Value *" value={valueText} onChangeText={setValueText} placeholder="e.g. Metzeler Tourance" />
        <DateField label="Date (optional)" value={date} onChangeText={setDate} />
        <TextField label={`Cost (${currency})`} value={cost} onChangeText={setCost} keyboardType="decimal-pad" placeholder="Optional" />
        <TextField label="Notes" value={extraNotes} onChangeText={setExtraNotes} multiline placeholder="Optional" />
        <Button label="Save Note" onPress={() => void handleSave()} loading={saveMut.isPending} />
      </ModalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  totalLabel: { fontSize: 10, fontFamily: fonts.sansSemiBold, textTransform: "uppercase", letterSpacing: 0.45 },
  totalValue: { fontSize: 22, fontFamily: fonts.monoMedium, ...tabularNums },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rightGroup: { flexDirection: "row", alignItems: "center", gap: 4 },
  key: { fontSize: 11, fontFamily: fonts.sansSemiBold, textTransform: "uppercase", letterSpacing: 0.5 },
  cost: { fontSize: 14, fontFamily: fonts.monoMedium, ...tabularNums },
  value: { fontSize: 16, fontFamily: fonts.sansSemiBold },
  meta: { fontSize: 12, fontFamily: fonts.mono, ...tabularNums },
});
