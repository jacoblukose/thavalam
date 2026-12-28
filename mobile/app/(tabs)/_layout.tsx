import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Tabs } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { fetchNotifications } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { TabIcon } from "@/components/TabIcon";
import { triggerLightHaptic } from "@/components/ui";
import { fonts } from "@/theme/fonts";
import { useTheme } from "@/theme/ThemeProvider";

type TabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>
>[0];

const PILL_BG = "#FCFBF8";
const INACTIVE_INK = "#8B7E6F";
const PILL_HEIGHT = 68;
const DOME_SIZE = 68;
const DOME_TOP = -16;
const FAB_SIZE = 48;

const TAB_META: Record<
  string,
  { label: string; icon: "garage" | "scan" | "alerts" | "profile" }
> = {
  index: { label: "Garage", icon: "garage" },
  scan: { label: "Scan", icon: "scan" },
  notifications: { label: "Alerts", icon: "alerts" },
  profile: { label: "Profile", icon: "profile" },
};

function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
  hasUnread,
}: TabBarProps & { hasUnread: boolean }) {
  const { colors } = useTheme();
  const bottomOffset = Math.max(insets.bottom, 10) + 6;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.outer, { paddingBottom: bottomOffset }]}
    >
      <View
        style={[
          styles.pill,
          {
            backgroundColor: PILL_BG,
            borderColor: colors.border,
          },
        ]}
      >
        {state.routes.map((route, index) => {
          const meta = TAB_META[route.name];
          if (!meta) return null;

          const isFocused = state.index === index;
          const isScan = route.name === "scan";
          const options = descriptors[route.key]?.options;
          const label = options?.title ?? meta.label;

          const onPress = () => {
            const event = emitter.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              triggerLightHaptic();
              navigateToTab(route.key);
            }
          };

          const onLongPress = () => {
            emitter.emit({
              type: "tabLongPress",
              target: route.key,
            });
          };

          if (isScan) {
            return (
              <View key={route.key} style={styles.tabSlot}>
                {/* Seamless upward curved dome behind the elevated circular Scan button */}
                <View
                  pointerEvents="none"
                  style={[
                    styles.domeRing,
                    {
                      backgroundColor: PILL_BG,
                      borderColor: colors.border,
                    },
                  ]}
                />
                {/* Masks the pill's horizontal top border inside the dome chord */}
                <View
                  pointerEvents="none"
                  style={[styles.domeMask, { backgroundColor: PILL_BG }]}
                />

                <Pressable
                  accessibilityRole="button"
                  accessibilityState={isFocused ? { selected: true } : {}}
                  accessibilityLabel={options?.tabBarAccessibilityLabel ?? "Scan receipt"}
                  onPress={onPress}
                  onLongPress={onLongPress}
                  style={({ pressed }) => [
                    styles.scanPressable,
                    { transform: [{ scale: pressed ? 0.94 : 1 }] },
                  ]}
                >
                  <View
                    style={[
                      styles.scanFab,
                      {
                        backgroundColor: colors.primary,
                        borderColor: isFocused ? colors.primaryText : "transparent",
                      },
                    ]}
                  >
                    <TabIcon
                      name="scan"
                      color={colors.primaryText}
                      focused
                    />
                  </View>
                  <Text
                    style={[
                      styles.label,
                      styles.scanLabel,
                      {
                        color: isFocused ? colors.sageText : colors.text,
                        fontFamily: isFocused ? fonts.sansSemiBold : fonts.sansMedium,
                      },
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              </View>
            );
          }

          const tint = isFocused ? colors.sageText : INACTIVE_INK;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options?.tabBarAccessibilityLabel ?? label}
              onPress={onPress}
              onLongPress={onLongPress}
              style={({ pressed }) => [
                styles.tabSlot,
                styles.regularPressable,
                { opacity: pressed ? 0.72 : 1 },
              ]}
            >
              <View style={styles.regularIconWrap}>
                <TabIcon
                  name={meta.icon}
                  color={tint}
                  focused={isFocused}
                  showDot={route.name === "notifications" && hasUnread}
                  dotColor={colors.expiryText}
                />
              </View>
              <Text
                style={[
                  styles.label,
                  {
                    color: tint,
                    fontFamily: isFocused ? fonts.sansSemiBold : fonts.sansMedium,
                  },
                ]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const { user } = useAuth();
  const { data: notifications = [] } = useQuery({
    queryKey: ["notifications"],
    queryFn: fetchNotifications,
    enabled: Boolean(user),
  });
  const hasUnread = notifications.some((n) => !n.read);

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <FloatingTabBar {...props} hasUnread={hasUnread} />}
    >
      <Tabs.Screen name="index" options={{ title: "Garage" }} />
      <Tabs.Screen name="scan" options={{ title: "Scan" }} />
      <Tabs.Screen name="notifications" options={{ title: "Alerts" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  outer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    paddingHorizontal: 14,
  },
  pill: {
    width: "100%",
    maxWidth: 420,
    height: PILL_HEIGHT,
    borderRadius: PILL_HEIGHT / 2,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "stretch",
    paddingHorizontal: 12,
    overflow: "visible",
    shadowColor: "#2B2219",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 22,
    elevation: 14,
  },
  tabSlot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    paddingBottom: 10,
    overflow: "visible",
  },
  regularPressable: {
    zIndex: 2,
  },
  regularIconWrap: {
    height: 26,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 3,
  },
  domeRing: {
    position: "absolute",
    top: DOME_TOP,
    width: DOME_SIZE,
    height: DOME_SIZE,
    borderRadius: DOME_SIZE / 2,
    borderWidth: 1,
    zIndex: 0,
  },
  domeMask: {
    position: "absolute",
    top: -1,
    width: 56,
    height: 36,
    zIndex: 1,
  },
  scanPressable: {
    alignItems: "center",
    justifyContent: "flex-end",
    zIndex: 3,
    width: "100%",
  },
  scanFab: {
    position: "absolute",
    bottom: 18,
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#473C33",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 8,
  },
  label: {
    fontSize: 10.5,
    lineHeight: 13,
    letterSpacing: 0.1,
  },
  scanLabel: {
    marginTop: 3,
  },
});
