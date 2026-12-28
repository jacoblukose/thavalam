import React, { useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Icon } from "@/components/Icon";
import { fonts, tabularNums } from "@/theme/fonts";
import { useTheme } from "@/theme/ThemeProvider";
import { triggerLightHaptic } from "./ui";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTH_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function toIsoDate(year: number, monthIdx: number, day: number): string {
  return `${year}-${pad2(monthIdx + 1)}-${pad2(day)}`;
}

function parseIsoParts(value: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  const dt = new Date(year, month, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month || dt.getDate() !== day) {
    return null;
  }
  return { year, month, day };
}

function formatDisplayDate(iso: string): string | null {
  const parts = parseIsoParts(iso);
  if (!parts) return null;
  return `${pad2(parts.day)} ${MONTH_SHORT[parts.month]} ${parts.year}`;
}

function addMonthsIso(months: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return toIsoDate(d.getFullYear(), d.getMonth(), d.getDate());
}

function todayIsoLocal(): string {
  const d = new Date();
  return toIsoDate(d.getFullYear(), d.getMonth(), d.getDate());
}

function buildMonthGrid(year: number, month: number): Array<number | null> {
  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<number | null> = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function DateField({
  label,
  value,
  onChangeText,
  presets = "past",
  clearable = true,
  placeholder = "Pick a date",
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  presets?: "past" | "expiry";
  clearable?: boolean;
  placeholder?: string;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"days" | "years">("days");

  const todayIso = useMemo(() => todayIsoLocal(), []);
  const selectedParts = useMemo(() => parseIsoParts(value), [value]);

  const [viewYear, setViewYear] = useState(() => selectedParts?.year ?? new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => selectedParts?.month ?? new Date().getMonth());

  const options =
    presets === "expiry"
      ? [
          { label: "Today", value: todayIso },
          { label: "+6 months", value: addMonthsIso(6) },
          { label: "+1 year", value: addMonthsIso(12) },
        ]
      : [{ label: "Today", value: todayIso }];

  const openPicker = () => {
    triggerLightHaptic();
    const parts = parseIsoParts(value);
    const now = new Date();
    setViewYear(parts?.year ?? now.getFullYear());
    setViewMonth(parts?.month ?? now.getMonth());
    setMode("days");
    setOpen(true);
  };

  const shiftMonth = (delta: number) => {
    triggerLightHaptic();
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const grid = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);
  const years = useMemo(() => {
    const endYear = new Date().getFullYear() + 10;
    const list: number[] = [];
    for (let y = endYear; y >= 1980; y--) list.push(y);
    return list;
  }, []);

  const display = formatDisplayDate(value);

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
      <View
        style={[
          styles.field,
          {
            backgroundColor: colors.background,
            borderColor: colors.borderStrong,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={openPicker}
          style={({ pressed }) => [styles.fieldTouch, { opacity: pressed ? 0.72 : 1 }]}
        >
          <View
            style={[
              styles.calIcon,
              { borderColor: colors.textMuted },
            ]}
          >
            <View style={[styles.calIconBar, { backgroundColor: colors.textMuted }]} />
            <View style={styles.calIconLegs}>
              <View style={[styles.calIconLeg, { backgroundColor: colors.textMuted }]} />
              <View style={[styles.calIconLeg, { backgroundColor: colors.textMuted }]} />
            </View>
          </View>
          <Text
            style={[
              styles.fieldValue,
              {
                color: display ? colors.text : colors.textMuted,
              },
            ]}
            numberOfLines={1}
          >
            {display ?? (value.trim() ? value : placeholder)}
          </Text>
        </Pressable>
        {clearable && value.trim() ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Clear ${label}`}
            hitSlop={8}
            onPress={() => {
              triggerLightHaptic();
              onChangeText("");
            }}
            style={styles.clearBtn}
          >
            <Text style={[styles.clearText, { color: colors.textMuted }]}>×</Text>
          </Pressable>
        ) : null}
      </View>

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
      </View>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
              },
            ]}
          >
            {/* Header */}
            <View style={styles.calHeader}>
              {mode === "days" ? (
                <Pressable
                  accessibilityLabel="Previous month"
                  onPress={() => shiftMonth(-1)}
                  hitSlop={8}
                  style={[styles.navBtn, { borderColor: colors.border, backgroundColor: colors.surfaceElevated }]}
                >
                  <View style={{ transform: [{ rotate: "180deg" }] }}>
                    <Icon name="chevronRight" size={14} color={colors.text} />
                  </View>
                </Pressable>
              ) : (
                <View style={styles.navBtnSpacer} />
              )}

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  triggerLightHaptic();
                  setMode((m) => (m === "days" ? "years" : "days"));
                }}
                style={[
                  styles.monthYearBtn,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.monthYearText, { color: colors.text }]}>
                  {mode === "days" ? `${MONTH_NAMES[viewMonth]} ${viewYear}` : "Select year"}
                </Text>
              </Pressable>

              {mode === "days" ? (
                <Pressable
                  accessibilityLabel="Next month"
                  onPress={() => shiftMonth(1)}
                  hitSlop={8}
                  style={[styles.navBtn, { borderColor: colors.border, backgroundColor: colors.surfaceElevated }]}
                >
                  <Icon name="chevronRight" size={14} color={colors.text} />
                </Pressable>
              ) : (
                <View style={styles.navBtnSpacer} />
              )}
            </View>

            {mode === "years" ? (
              <ScrollView
                style={styles.yearScroll}
                contentContainerStyle={styles.yearGrid}
                showsVerticalScrollIndicator={false}
              >
                {years.map((y) => {
                  const active = y === viewYear;
                  return (
                    <Pressable
                      key={y}
                      onPress={() => {
                        triggerLightHaptic();
                        setViewYear(y);
                        setMode("days");
                      }}
                      style={[
                        styles.yearCell,
                        {
                          backgroundColor: active ? colors.primary : colors.surfaceElevated,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.yearCellText,
                          { color: active ? colors.primaryText : colors.text },
                        ]}
                      >
                        {y}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : (
              <>
                <View style={styles.weekRow}>
                  {WEEKDAYS.map((wd) => (
                    <Text key={wd} style={[styles.weekday, { color: colors.textMuted }]}>
                      {wd}
                    </Text>
                  ))}
                </View>

                <View style={styles.daysGrid}>
                  {grid.map((day, idx) => {
                    if (day === null) {
                      return <View key={`empty-${idx}`} style={styles.dayCell} />;
                    }
                    const iso = toIsoDate(viewYear, viewMonth, day);
                    const isSelected = value.trim() === iso;
                    const isToday = iso === todayIso;
                    return (
                      <Pressable
                        key={iso}
                        onPress={() => {
                          triggerLightHaptic();
                          onChangeText(iso);
                          setOpen(false);
                        }}
                        style={styles.dayCell}
                      >
                        <View
                          style={[
                            styles.dayInner,
                            isToday && !isSelected
                              ? { backgroundColor: colors.sageSoft }
                              : null,
                            isSelected ? { backgroundColor: colors.primary } : null,
                          ]}
                        >
                          <Text
                            style={[
                              styles.dayText,
                              {
                                color: isSelected
                                  ? colors.primaryText
                                  : isToday
                                    ? colors.sageText
                                    : colors.text,
                                fontFamily: isSelected || isToday ? fonts.sansSemiBold : fonts.sans,
                              },
                            ]}
                          >
                            {day}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}

            <View style={[styles.footer, { borderTopColor: colors.border }]}>
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  onChangeText(todayIso);
                  setOpen(false);
                }}
                style={styles.footerBtn}
              >
                <Text style={[styles.footerBtnText, { color: colors.sageText }]}>Today</Text>
              </Pressable>
              <Pressable
                onPress={() => setOpen(false)}
                style={styles.footerBtn}
              >
                <Text style={[styles.footerBtnText, { color: colors.textMuted }]}>Close</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 6 },
  label: {
    fontSize: 12,
    fontFamily: fonts.sansMedium,
  },
  field: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 10,
    minHeight: 44,
    paddingRight: 8,
  },
  fieldTouch: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  fieldValue: {
    flex: 1,
    fontSize: 14,
    fontFamily: fonts.mono,
    ...tabularNums,
  },
  clearBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  clearText: {
    fontSize: 18,
    lineHeight: 18,
    fontFamily: fonts.sans,
  },
  calIcon: {
    width: 14,
    height: 13,
    borderRadius: 3,
    borderWidth: 1.3,
    position: "relative",
    marginTop: 1,
  },
  calIconBar: {
    height: 1.3,
    marginTop: 3.5,
  },
  calIconLegs: {
    position: "absolute",
    top: -3,
    left: 2.5,
    right: 2.5,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  calIconLeg: {
    width: 1.3,
    height: 3.5,
    borderRadius: 1,
  },
  presets: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  chipText: { fontSize: 12, fontFamily: fonts.sansSemiBold },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(38, 32, 26, 0.45)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  card: {
    width: "100%",
    maxWidth: 356,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  calHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  navBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  navBtnSpacer: {
    width: 34,
    height: 34,
  },
  monthYearBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  monthYearText: {
    fontSize: 14,
    fontFamily: fonts.sansSemiBold,
  },
  weekRow: {
    flexDirection: "row",
  },
  weekday: {
    width: `${100 / 7}%`,
    textAlign: "center",
    fontSize: 11.5,
    fontFamily: fonts.sansMedium,
    paddingBottom: 4,
  },
  daysGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  dayCell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 2,
  },
  dayInner: {
    width: "100%",
    height: "100%",
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  dayText: {
    fontSize: 13.5,
    ...tabularNums,
  },
  yearScroll: {
    maxHeight: 248,
  },
  yearGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingVertical: 4,
  },
  yearCell: {
    width: "22.5%",
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
  },
  yearCellText: {
    fontSize: 13,
    fontFamily: fonts.monoMedium,
    ...tabularNums,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
  },
  footerBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  footerBtnText: {
    fontSize: 13,
    fontFamily: fonts.sansSemiBold,
  },
});
