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

const BAR_BG = "#FCFBF8";
const INACTIVE_INK = "#8B7E6F";
const BAR_CONTENT_HEIGHT = 60;
const DOME_SIZE = 112;
const DOME_TOP = -8;

const TAB_META: Record<
  string,
  { label: string; icon: "garage" | "scan" | "alerts" | "profile" }
> = {
  index: { label: "Garage", icon: "garage" },
  scan: { label: "Scan", icon: "scan" },
  notifications: { label: "Alerts", icon: "alerts" },
  profile: { label: "Profile", icon: "profile" },
};

function BottomTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
  hasUnread,
}: TabBarProps & { hasUnread: boolean }) {
  const { colors } = useTheme();
  const safeBottom = Math.max(insets.bottom, 8);

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: BAR_BG,
          borderTopColor: colors.border,
          paddingBottom: safeBottom,
        },
      ]}
    >
      <View style={styles.row}>
        {state.routes.map((route, index) => {
          const meta = TAB_META[route.name];
          if (!meta) return null;

          const isFocused = state.index === index;
          const isScan = route.name === "scan";
          const options = descriptors[route.key]?.options;
          const label = options?.title ?? meta.label;
          const tint = isFocused ? colors.sageText : INACTIVE_INK;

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

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={
                options?.tabBarAccessibilityLabel ?? (isScan ? "Scan receipt" : label)
              }
              onPress={onPress}
              onLongPress={onLongPress}
              style={({ pressed }) => [
                styles.tabSlot,
                { opacity: pressed ? 0.65 : 1 },
              ]}
            >
              {isScan ? (
                <>
                  {/* Gentle shallow curved bump above Scan */}
                  <View
                    pointerEvents="none"
                    style={[
                      styles.domeArc,
                      {
                        backgroundColor: BAR_BG,
                        borderColor: colors.border,
                      },
                    ]}
                  />
                  {/* Covers the straight top hairline seamlessly inside the arch */}
                  <View
                    pointerEvents="none"
                    style={[styles.domeMask, { backgroundColor: BAR_BG }]}
                  />
                </>
              ) : null}

              <View
                style={[
                  styles.iconWrap,
                  isScan ? styles.scanIconLift : null,
                ]}
              >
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
      tabBar={(props) => <BottomTabBar {...props} hasUnread={hasUnread} />}
    >
      <Tabs.Screen name="index" options={{ title: "Garage" }} />
      <Tabs.Screen name="scan" options={{ title: "Scan" }} />
      <Tabs.Screen name="notifications" options={{ title: "Alerts" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: StyleSheet.hairlineWidth * 1.5,
    overflow: "visible",
    shadowColor: "#2B2219",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 6,
  },
  row: {
    flexDirection: "row",
    height: BAR_CONTENT_HEIGHT,
    paddingHorizontal: 8,
    overflow: "visible",
  },
  tabSlot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    paddingBottom: 6,
    overflow: "visible",
  },
  domeArc: {
    position: "absolute",
    top: DOME_TOP,
    width: DOME_SIZE,
    height: DOME_SIZE,
    borderRadius: DOME_SIZE / 2,
    borderWidth: StyleSheet.hairlineWidth * 1.5,
    zIndex: 0,
  },
  domeMask: {
    position: "absolute",
    top: -1,
    width: 54,
    height: 24,
    zIndex: 1,
  },
  iconWrap: {
    height: 26,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
    zIndex: 2,
  },
  scanIconLift: {
    marginBottom: 5,
  },
  label: {
    fontSize: 10.5,
    lineHeight: 13,
    letterSpacing: 0.1,
    zIndex: 2,
  },
});
