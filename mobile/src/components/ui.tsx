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
import { Icon } from "@/components/Icon";
import { ThemedIllustration, type IllustrationName } from "@/components/ThemedIllustration";
import { fonts } from "@/theme/fonts";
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
  illustration,
}: {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  illustration?: IllustrationName;
}) {
  const { colors } = useTheme();
  return (
    <Card style={styles.emptyCard}>
      {illustration ? (
        <ThemedIllustration
          name={illustration}
          style={styles.emptyIllustration}
          borderRadius={16}
        />
      ) : null}
      <Text style={[styles.emptyTitle, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.emptyMessage, { color: colors.textMuted }]}>{message}</Text>
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} style={{ marginTop: 10, alignSelf: "stretch" }} />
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
              <Text style={[styles.sheetClose, { color: colors.sageText }]}>Close</Text>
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
      <Icon name="moreHorizontal" size={20} color={colors.textMuted} />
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
          <Icon name="chevronRight" size={18} color={colors.textMuted} />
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
                      {
                        color: active ? colors.primary : colors.text,
                        fontFamily: active ? fonts.sansSemiBold : fonts.sansMedium,
                      },
                    ]}
                  >
                    {opt.label}
                  </Text>
                  {opt.detail ? (
                    <Text style={[styles.optionDetail, { color: colors.textMuted }]}>{opt.detail}</Text>
                  ) : null}
                </View>
                {active ? <Icon name="check" size={18} color={colors.sageText} /> : null}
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
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    gap: 8,
  },
  button: {
    borderRadius: 8,
    paddingVertical: 11,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 42,
  },
  buttonText: {
    fontSize: 14,
    fontFamily: fonts.sansSemiBold,
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: "flex-start",
  },
  badgeText: {
    fontSize: 11,
    fontFamily: fonts.sansSemiBold,
    letterSpacing: 0.15,
  },
  field: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 11,
    fontFamily: fonts.sansSemiBold,
    textTransform: "uppercase",
    letterSpacing: 0.45,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    fontFamily: fonts.sans,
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
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  chipText: {
    fontSize: 13,
    fontFamily: fonts.sansSemiBold,
  },
  banner: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  bannerText: {
    fontSize: 13,
    fontFamily: fonts.sansMedium,
  },
  emptyCard: {
    alignItems: "center",
    paddingVertical: 24,
    paddingHorizontal: 20,
    gap: 8,
  },
  emptyIllustration: {
    width: 180,
    height: 132,
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: fonts.displaySemiBold,
    textAlign: "center",
  },
  emptyMessage: {
    fontSize: 14,
    fontFamily: fonts.sans,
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
    fontSize: 20,
    fontFamily: fonts.displaySemiBold,
  },
  sheetClose: {
    fontSize: 15,
    fontFamily: fonts.sansSemiBold,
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
    fontFamily: fonts.sansBold,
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
    fontFamily: fonts.sansSemiBold,
  },
  selectSubtitle: {
    fontSize: 12,
    fontFamily: fonts.sans,
    marginTop: 1,
  },
  selectRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    maxWidth: "58%",
  },
  selectValue: {
    fontSize: 14,
    fontFamily: fonts.sans,
  },
  selectChevron: {
    fontSize: 20,
    lineHeight: 20,
    fontFamily: fonts.sans,
  },
  optionList: {
    borderRadius: 16,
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
    fontSize: 15,
  },
  optionDetail: {
    fontSize: 12,
    fontFamily: fonts.sans,
  },
  optionCheck: {
    fontSize: 16,
    fontFamily: fonts.sansBold,
  },
});
