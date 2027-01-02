import React from "react";
import {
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
import { appendUniqueTags } from "@shared/tags";
import { fonts } from "@/theme/fonts";
import { useTheme } from "@/theme/ThemeProvider";

export function triggerSuccessHaptic() {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

export function triggerLightHaptic() {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

export function AttachmentPill({
  label,
  loading = false,
  loadingLabel = "Opening...",
  onPress,
}: {
  label: string;
  loading?: boolean;
  loadingLabel?: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => {
        triggerLightHaptic();
        onPress();
      }}
      disabled={loading}
      style={({ pressed }) => [
        styles.attachmentPill,
        {
          borderColor: colors.sageSoftBorder,
          backgroundColor: colors.sageSoft,
          opacity: pressed || loading ? 0.78 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={colors.sageText}
          style={styles.attachmentSpinner}
        />
      ) : null}
      <Text style={[styles.attachmentPillText, { color: colors.sageText }]} numberOfLines={1}>
        {loading ? loadingLabel : label}
      </Text>
    </Pressable>
  );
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
        { backgroundColor: colors.surfaceElevated, borderColor: colors.borderStrong },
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
          ? colors.background
          : "transparent";
  const fg =
    variant === "primary"
      ? colors.primaryText
      : variant === "danger"
        ? colors.danger
        : colors.text;
  const borderColor =
    variant === "secondary"
      ? colors.borderStrong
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
  const isPrimary = tone === "primary";
  const borderColor = isPrimary
    ? colors.primary
    : tone === "success"
      ? colors.success
      : tone === "warning"
        ? colors.warning
        : tone === "danger"
          ? colors.danger
          : colors.textMuted;
  const bg = isPrimary ? colors.primarySoft : `${borderColor}1F`;
  const fg = isPrimary ? colors.primaryText : borderColor;

  return (
    <View style={[styles.badge, { borderColor, backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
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
            backgroundColor: colors.background,
            borderColor: colors.borderStrong,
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
                  borderColor: active ? colors.primary : colors.borderStrong,
                  backgroundColor: active ? colors.primary : colors.background,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: active ? colors.primaryText : colors.text },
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

export function TagInput({
  label,
  values,
  onChange,
  placeholder = "Add a tag...",
  suggestions = [],
  hint = "Tap return or comma to add",
}: {
  label: string;
  values: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  suggestions?: readonly string[];
  hint?: string;
}) {
  const { colors } = useTheme();
  const [draft, setDraft] = React.useState("");

  const commitDraft = (raw: string) => {
    const next = appendUniqueTags(values, raw);
    if (next.length !== values.length) {
      onChange(next);
    }
    setDraft("");
  };

  const handleChangeText = (text: string) => {
    if (text.includes(",")) {
      const parts = text.split(",");
      const remainder = parts.pop() ?? "";
      const toCommit = parts.join(",");
      if (toCommit.trim()) {
        const next = appendUniqueTags(values, toCommit);
        if (next.length !== values.length) onChange(next);
      }
      setDraft(remainder);
      return;
    }
    setDraft(text);
  };

  const existingLower = new Set(values.map((t) => t.toLowerCase()));
  const availableSuggestions = suggestions.filter(
    (s) => !existingLower.has(s.toLowerCase()),
  );

  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>{label}</Text>
      <View
        style={[
          styles.tagBox,
          {
            backgroundColor: colors.background,
            borderColor: colors.borderStrong,
          },
        ]}
      >
        {values.map((tag, idx) => (
          <Pressable
            key={`${tag}-${idx}`}
            onPress={() => {
              triggerLightHaptic();
              onChange(values.filter((_, i) => i !== idx));
            }}
            accessibilityLabel={`Remove ${tag}`}
            style={[
              styles.tagPill,
              {
                backgroundColor: colors.sageSoft,
                borderColor: colors.sageSoftBorder,
              },
            ]}
          >
            <Text style={[styles.tagPillText, { color: colors.sageText }]} numberOfLines={1}>
              {tag}
            </Text>
            <Text style={[styles.tagPillClose, { color: colors.sageText }]}>×</Text>
          </Pressable>
        ))}
        <TextInput
          value={draft}
          onChangeText={handleChangeText}
          onSubmitEditing={() => {
            if (draft.trim()) commitDraft(draft);
          }}
          onBlur={() => {
            if (draft.trim()) commitDraft(draft);
          }}
          blurOnSubmit={false}
          returnKeyType="done"
          placeholder={values.length === 0 ? placeholder : "Add another..."}
          placeholderTextColor={colors.textMuted}
          autoCorrect={false}
          style={[styles.tagTextInput, { color: colors.text }]}
        />
      </View>
      {availableSuggestions.length > 0 ? (
        <View style={styles.tagSuggestionsRow}>
          {availableSuggestions.map((s) => (
            <Pressable
              key={s}
              onPress={() => {
                triggerLightHaptic();
                onChange(appendUniqueTags(values, s));
              }}
              style={({ pressed }) => [
                styles.tagSuggestionPill,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.surfaceElevated,
                  opacity: pressed ? 0.72 : 1,
                },
              ]}
            >
              <Text style={[styles.tagSuggestionText, { color: colors.textMuted }]}>
                + {s}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {hint ? (
        <Text style={[styles.tagHint, { color: colors.textMuted }]}>{hint}</Text>
      ) : null}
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
  detail?: string;
  selected?: boolean;
  destructive?: boolean;
  onPress: () => void;
}

export function ActionSheetModal({
  visible,
  title,
  subtitle,
  options,
  onClose,
}: {
  visible: boolean;
  title?: string;
  subtitle?: string;
  options: ActionMenuOption[];
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const pendingActionRef = React.useRef<(() => void) | null>(null);

  React.useEffect(() => {
    if (visible) {
      pendingActionRef.current = null;
    }
  }, [visible]);

  const flushPendingAction = () => {
    const fn = pendingActionRef.current;
    pendingActionRef.current = null;
    if (fn) fn();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        pendingActionRef.current = null;
        onClose();
      }}
      onDismiss={flushPendingAction}
    >
      <View style={styles.actionBackdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => {
            pendingActionRef.current = null;
            onClose();
          }}
        />
        <SafeAreaView
          edges={["bottom"]}
          style={[styles.actionSheet, { backgroundColor: colors.background, borderTopColor: colors.border }]}
        >
          <View style={[styles.actionHandle, { backgroundColor: colors.borderStrong }]} />
          {title || subtitle ? (
            <View style={[styles.actionHeader, { borderBottomColor: colors.border }]}>
              {title ? (
                <Text style={[styles.actionTitle, { color: colors.text }]}>{title}</Text>
              ) : null}
              {subtitle ? (
                <Text style={[styles.actionSubtitle, { color: colors.textMuted }]}>{subtitle}</Text>
              ) : null}
            </View>
          ) : null}

          <View style={styles.actionList}>
            {options.map((option, idx) => {
              const isLast = idx === options.length - 1;
              return (
                <Pressable
                  key={`${option.label}-${idx}`}
                  accessibilityRole="button"
                  onPress={() => {
                    triggerLightHaptic();
                    if (Platform.OS === "ios") {
                      pendingActionRef.current = option.onPress;
                      onClose();
                    } else {
                      onClose();
                      option.onPress();
                    }
                  }}
                  style={({ pressed }) => [
                    styles.actionRow,
                    !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
                    option.selected && { backgroundColor: colors.sageSoft },
                    { opacity: pressed ? 0.72 : 1 },
                  ]}
                >
                  <View style={{ flex: 1, gap: 1 }}>
                    <Text
                      style={[
                        styles.actionLabel,
                        {
                          color: option.destructive
                            ? colors.expiryText
                            : option.selected
                              ? colors.sageText
                              : colors.text,
                          fontFamily: option.selected ? fonts.sansSemiBold : fonts.sansMedium,
                        },
                      ]}
                    >
                      {option.label}
                    </Text>
                    {option.detail ? (
                      <Text style={[styles.actionDetail, { color: colors.textMuted }]}>
                        {option.detail}
                      </Text>
                    ) : null}
                  </View>
                  {option.selected ? <Icon name="check" size={16} color={colors.sageText} /> : null}
                </Pressable>
              );
            })}
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              triggerLightHaptic();
              onClose();
            }}
            style={({ pressed }) => [
              styles.actionCancel,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <Text style={[styles.actionCancelText, { color: colors.text }]}>Cancel</Text>
          </Pressable>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

export function MoreMenuButton({
  title,
  options,
  style,
  iconColor,
}: {
  title?: string;
  options: ActionMenuOption[];
  style?: ViewStyle;
  iconColor?: string;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = React.useState(false);

  return (
    <>
      <Pressable
        onPress={() => {
          triggerLightHaptic();
          setOpen(true);
        }}
        hitSlop={10}
        accessibilityLabel={title || "More actions"}
        style={({ pressed }) => [
          styles.moreBtn,
          { opacity: pressed ? 0.6 : 1 },
          style,
        ]}
      >
        <Icon name="moreHorizontal" size={20} color={iconColor || colors.textMuted} />
      </Pressable>
      <ActionSheetModal
        visible={open}
        title={title}
        options={options}
        onClose={() => setOpen(false)}
      />
    </>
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
                        color: active ? colors.sageText : colors.text,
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
  actionBackdrop: {
    flex: 1,
    backgroundColor: "rgba(31, 24, 17, 0.42)",
    justifyContent: "flex-end",
  },
  actionSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 12,
  },
  actionHandle: {
    width: 36,
    height: 3,
    borderRadius: 1.5,
    alignSelf: "center",
    marginBottom: 4,
  },
  actionHeader: {
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  actionTitle: {
    fontSize: 17,
    fontFamily: fonts.displaySemiBold,
    letterSpacing: -0.2,
  },
  actionSubtitle: {
    fontSize: 12.5,
    fontFamily: fonts.sans,
  },
  actionList: {
    borderRadius: 12,
    overflow: "hidden",
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 10,
    gap: 10,
  },
  actionLabel: {
    fontSize: 15,
  },
  actionDetail: {
    fontSize: 12,
    fontFamily: fonts.sans,
  },
  actionCancel: {
    height: 44,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth * 1.4,
    alignItems: "center",
    justifyContent: "center",
  },
  actionCancelText: {
    fontSize: 14.5,
    fontFamily: fonts.sansMedium,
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
  attachmentPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginTop: 2,
    maxWidth: "100%",
  },
  attachmentSpinner: {
    transform: [{ scale: 0.72 }],
    width: 14,
    height: 14,
  },
  attachmentPillText: {
    fontSize: 12,
    fontFamily: fonts.sansMedium,
    flexShrink: 1,
  },
  tagBox: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  tagPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingLeft: 10,
    paddingRight: 8,
    paddingVertical: 4,
    maxWidth: "100%",
  },
  tagPillText: {
    fontSize: 12.5,
    fontFamily: fonts.sansMedium,
    flexShrink: 1,
  },
  tagPillClose: {
    fontSize: 14,
    lineHeight: 15,
    fontFamily: fonts.sansSemiBold,
  },
  tagTextInput: {
    flexGrow: 1,
    minWidth: 96,
    height: 28,
    fontSize: 14.5,
    fontFamily: fonts.sans,
    paddingVertical: 0,
    paddingHorizontal: 4,
  },
  tagSuggestionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 6,
  },
  tagSuggestionPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  tagSuggestionText: {
    fontSize: 11.5,
    fontFamily: fonts.sansMedium,
  },
  tagHint: {
    fontSize: 11.5,
    fontFamily: fonts.sans,
    marginTop: 4,
  },
});
