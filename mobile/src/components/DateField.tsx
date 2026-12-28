import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { TextField, triggerLightHaptic } from "./ui";

function addMonthsIso(months: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

export function DateField({
  label,
  value,
  onChangeText,
  presets = "past",
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  presets?: "past" | "expiry";
}) {
  const { colors } = useTheme();
  const options =
    presets === "expiry"
      ? [
          { label: "Today", value: addMonthsIso(0) },
          { label: "+6 months", value: addMonthsIso(6) },
          { label: "+1 year", value: addMonthsIso(12) },
        ]
      : [{ label: "Today", value: addMonthsIso(0) }];

  const isInvalid = Boolean(value.trim()) && !/^\d{4}-\d{2}-\d{2}$/.test(value.trim());

  return (
    <View style={styles.wrapper}>
      <TextField
        label={label}
        value={value}
        onChangeText={onChangeText}
        placeholder="YYYY-MM-DD"
        autoCapitalize="none"
        keyboardType={Platform.OS === "ios" ? "numbers-and-punctuation" : "default"}
      />
      <View style={styles.presets}>
        {options.map((opt) => (
          <Pressable
            key={opt.label}
            onPress={() => {
              triggerLightHaptic();
              onChangeText(opt.value);
            }}
            style={[
              styles.chip,
              {
                borderColor: colors.border,
                backgroundColor: colors.surfaceElevated,
              },
            ]}
          >
            <Text style={[styles.chipText, { color: colors.sageText }]}>{opt.label}</Text>
          </Pressable>
        ))}
        {isInvalid ? (
          <Text style={[styles.hint, { color: colors.danger }]}>Use YYYY-MM-DD</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 6 },
  presets: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  chipText: { fontSize: 12, fontWeight: "600" },
  hint: { fontSize: 12, fontWeight: "500" },
});
