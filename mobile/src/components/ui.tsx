import React from "react";
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { useTheme } from "@/theme/ThemeProvider";

export function triggerSuccessHaptic() {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

export function triggerLightHaptic() {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Button({
  label,
  onPress,
  variant = "primary",
  loading = false,
  disabled = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const { colors } = useTheme();
  const bg =
    variant === "primary"
      ? colors.primary
      : variant === "danger"
        ? `${colors.danger}1A`
        : variant === "secondary"
          ? colors.surfaceElevated
          : "transparent";
  const fg =
    variant === "primary"
      ? colors.primaryText
      : variant === "danger"
        ? colors.danger
        : colors.text;
  const borderColor =
    variant === "secondary"
      ? colors.border
      : variant === "danger"
        ? `${colors.danger}4D`
        : "transparent";

  return (
    <Pressable
      onPress={() => {
        triggerLightHaptic();
        onPress();
      }}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: variant === "secondary" || variant === "danger" ? 1 : 0,
          opacity: disabled || loading ? 0.55 : pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <Text style={[styles.buttonText, { color: fg }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Badge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: "neutral" | "primary" | "success" | "warning" | "danger";
}) {
  const { colors } = useTheme();
  const color =
    tone === "primary"
      ? colors.primary
      : tone === "success"
        ? colors.success
        : tone === "warning"
          ? colors.warning
          : tone === "danger"
            ? colors.danger
            : colors.textMuted;

  return (
    <View style={[styles.badge, { borderColor: color, backgroundColor: `${color}1F` }]}>
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

export function TextField({
  label,
  style,
  ...props
}: TextInputProps & { label: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.textMuted}
        {...props}
        style={[
          styles.input,
          {
            backgroundColor: colors.surfaceElevated,
            borderColor: colors.border,
            color: colors.text,
          },
          props.multiline ? styles.multiline : null,
          style,
        ]}
      />
    </View>
  );
}

export function ChipSelector<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label?: string;
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.field}>
      {label ? <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>{label}</Text> : null}
      <View style={styles.chipRow}>
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <Pressable
              key={opt.value}
              onPress={() => {
                triggerLightHaptic();
                onChange(opt.value);
              }}
              style={[
                styles.chip,
                {
                  borderColor: active ? colors.primary : colors.border,
                  backgroundColor: active ? `${colors.primary}22` : colors.surfaceElevated,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: active ? colors.primary : colors.text },
                ]}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function ErrorBanner({ message }: { message: string | null }) {
  const { colors } = useTheme();
  if (!message) return null;
  return (
    <View
      style={[
        styles.banner,
        { borderColor: colors.danger, backgroundColor: `${colors.danger}1A` },
      ]}
    >
      <Text style={[styles.bannerText, { color: colors.danger }]}>{message}</Text>
    </View>
  );
}

export function EmptyState({
  title,
  message,
  actionLabel,
  onAction,
}: {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Card style={styles.emptyCard}>
      <Text style={[styles.emptyTitle, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.emptyMessage, { color: colors.textMuted }]}>{message}</Text>
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} style={{ marginTop: 8, alignSelf: "stretch" }} />
      ) : null}
    </Card>
  );
}

export function ModalSheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "bottom"]}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={[styles.sheetHeader, { borderBottomColor: colors.border }]}>
            <Text style={[styles.sheetTitle, { color: colors.text }]}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Text style={[styles.sheetClose, { color: colors.primary }]}>Close</Text>
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={styles.sheetBody}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

export interface ActionMenuOption {
  label: string;
  destructive?: boolean;
  onPress: () => void;
}

export function MoreMenuButton({
  title,
  options,
  style,
}: {
  title?: string;
  options: ActionMenuOption[];
  style?: ViewStyle;
}) {
  const { colors } = useTheme();

  const openMenu = () => {
    triggerLightHaptic();
    if (Platform.OS === "ios") {
      const labels = [...options.map((o) => o.label), "Cancel"];
      const cancelButtonIndex = labels.length - 1;
      const destructiveButtonIndex = options.findIndex((o) => o.destructive);
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title,
          options: labels,
          cancelButtonIndex,
          destructiveButtonIndex: destructiveButtonIndex >= 0 ? destructiveButtonIndex : undefined,
        },
        (buttonIndex) => {
          const picked = options[buttonIndex];
          if (picked) picked.onPress();
        },
      );
    } else {
      Alert.alert(
        title || "Actions",
        undefined,
        [
          ...options.map((o) => ({
            text: o.label,
            style: (o.destructive ? "destructive" : "default") as "destructive" | "default",
            onPress: o.onPress,
          })),
          { text: "Cancel", style: "cancel" as const },
        ],
      );
    }
  };

  return (
    <Pressable
      onPress={openMenu}
      hitSlop={10}
      accessibilityLabel={title || "More actions"}
      style={({ pressed }) => [
        styles.moreBtn,
        { opacity: pressed ? 0.55 : 1 },
        style,
      ]}
    >
      <Text style={[styles.moreDots, { color: colors.textMuted }]}>•••</Text>
    </Pressable>
  );
}

export function SelectRow<T extends string>({
  label,
  value,
  options,
  onChange,
  subtitle,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string; detail?: string }>;
  onChange: (value: T) => void;
  subtitle?: string;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = React.useState(false);
  const current = options.find((o) => o.value === value);

  return (
    <>
      <Pressable
        onPress={() => {
          triggerLightHaptic();
          setOpen(true);
        }}
        style={({ pressed }) => [styles.selectRow, { opacity: pressed ? 0.65 : 1 }]}
      >
        <View style={{ flex: 1 }}>
          <Text style={[styles.selectLabel, { color: colors.text }]}>{label}</Text>
          {subtitle ? (
            <Text style={[styles.selectSubtitle, { color: colors.textMuted }]}>{subtitle}</Text>
          ) : null}
        </View>
        <View style={styles.selectRight}>
          <Text style={[styles.selectValue, { color: colors.textMuted }]} numberOfLines={1}>
            {current?.label ?? value}
          </Text>
          <Text style={[styles.selectChevron, { color: colors.textMuted }]}>›</Text>
        </View>
      </Pressable>

      <ModalSheet visible={open} title={label} onClose={() => setOpen(false)}>
        <View style={[styles.optionList, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          {options.map((opt, idx) => {
            const active = opt.value === value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => {
                  triggerLightHaptic();
                  setOpen(false);
                  if (!active) onChange(opt.value);
                }}
                style={({ pressed }) => [
                  styles.optionRow,
                  idx < options.length - 1 ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border } : null,
                  { opacity: pressed ? 0.65 : 1 },
                ]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text
                    style={[
                      styles.optionLabel,
                      { color: active ? colors.primary : colors.text, fontWeight: active ? "700" : "500" },
                    ]}
                  >
                    {opt.label}
                  </Text>
                  {opt.detail ? (
                    <Text style={[styles.optionDetail, { color: colors.textMuted }]}>{opt.detail}</Text>
                  ) : null}
                </View>
                {active ? <Text style={[styles.optionCheck, { color: colors.primary }]}>✓</Text> : null}
              </Pressable>
            );
          })}
        </View>
      </ModalSheet>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  button: {
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 46,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: "700",
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: "flex-start",
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  field: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
  },
  multiline: {
    minHeight: 76,
    textAlignVertical: "top",
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipText: {
    fontSize: 13,
    fontWeight: "600",
  },
  banner: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
  },
  bannerText: {
    fontSize: 13,
    fontWeight: "500",
  },
  emptyCard: {
    alignItems: "center",
    paddingVertical: 28,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "700",
    textAlign: "center",
  },
  emptyMessage: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  sheetClose: {
    fontSize: 16,
    fontWeight: "600",
  },
  sheetBody: {
    padding: 20,
    gap: 14,
  },
  moreBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  moreDots: {
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 1,
  },
  selectRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 6,
    gap: 12,
  },
  selectLabel: {
    fontSize: 15,
    fontWeight: "600",
  },
  selectSubtitle: {
    fontSize: 12,
    marginTop: 1,
  },
  selectRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    maxWidth: "58%",
  },
  selectValue: {
    fontSize: 15,
  },
  selectChevron: {
    fontSize: 20,
    lineHeight: 20,
    fontWeight: "400",
  },
  optionList: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: "hidden",
  },
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
  },
  optionLabel: {
    fontSize: 16,
  },
  optionDetail: {
    fontSize: 12,
  },
  optionCheck: {
    fontSize: 16,
    fontWeight: "800",
  },
});
