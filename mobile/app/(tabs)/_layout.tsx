import React, { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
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
const SCAN_HIGHLIGHT_BG = "rgba(254, 200, 104, 0.34)";
const BAR_CONTENT_HEIGHT = 54;
const ROW_PADDING_X = 8;
const BUMP_WIDTH = 120;
const BUMP_HEIGHT = 16;
const BUMP_SOURCE = require("../../assets/tab-bump.png");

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
  const safeBottom = Math.max(insets.bottom - 12, 6);
  const visibleRoutes = state.routes.filter((r) => Boolean(TAB_META[r.name]));
  const defaultScanIndex = Math.max(
    0,
    visibleRoutes.findIndex((r) => r.name === "scan"),
  );

  // Default bump stays on Scan initially; once any tab is selected or navigated to, the bump moves to it exclusively.
  const [bumpIndex, setBumpIndex] = useState<number>(defaultScanIndex);
  const [rowWidth, setRowWidth] = useState<number>(0);
  const bumpX = useRef(new Animated.Value(0)).current;
  const hasPositionedRef = useRef(false);
  const prevStateIndexRef = useRef(state.index);

  useEffect(() => {
    if (prevStateIndexRef.current !== state.index) {
      prevStateIndexRef.current = state.index;
      const activeRoute = state.routes[state.index];
      const nextVisible = visibleRoutes.findIndex((r) => r.key === activeRoute?.key);
      if (nextVisible >= 0) setBumpIndex(nextVisible);
    }
  }, [state.index, state.routes, visibleRoutes]);

  useEffect(() => {
    if (rowWidth <= 0 || visibleRoutes.length === 0) return;
    const innerWidth = Math.max(0, rowWidth - ROW_PADDING_X * 2);
    const slotWidth = innerWidth / visibleRoutes.length;
    const targetX = ROW_PADDING_X + slotWidth * (bumpIndex + 0.5) - BUMP_WIDTH / 2;

    if (!hasPositionedRef.current) {
      hasPositionedRef.current = true;
      bumpX.setValue(targetX);
    } else {
      Animated.spring(bumpX, {
        toValue: targetX,
        damping: 20,
        stiffness: 220,
        mass: 0.85,
        useNativeDriver: true,
      }).start();
    }
  }, [bumpIndex, bumpX, rowWidth, visibleRoutes.length]);

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: BAR_BG,
          paddingBottom: safeBottom,
        },
      ]}
    >
      {/* Continuous top hairline (gracefully replaced above the bumped tab by the smooth rounded wave) */}
      <View
        pointerEvents="none"
        style={[styles.topHairline, { backgroundColor: colors.border }]}
      />

      {/* Single smooth rounded bump that glides from Scan (default) to whichever tab is selected */}
      {rowWidth > 0 ? (
        <Animated.Image
          source={BUMP_SOURCE}
          pointerEvents="none"
          resizeMode="stretch"
          style={[
            styles.bumpWave,
            { transform: [{ translateX: bumpX }] },
          ]}
        />
      ) : null}

      <View
        style={styles.row}
        onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}
      >
        {visibleRoutes.map((route, visibleIndex) => {
          const meta = TAB_META[route.name];
          const routeIndex = state.routes.findIndex((r) => r.key === route.key);
          const isFocused = state.index === routeIndex;
          const isScan = route.name === "scan";
          const isBumped = bumpIndex === visibleIndex;
          const options = descriptors[route.key]?.options;
          const label = options?.title ?? meta.label;
          const tint = isFocused ? colors.sageText : INACTIVE_INK;

          const onPress = () => {
            setBumpIndex(visibleIndex);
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
              <View
                style={[
                  styles.iconWrap,
                  isScan ? styles.scanHighlight : null,
                  isBumped ? styles.iconLift : null,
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
    overflow: "visible",
    shadowColor: "#2B2219",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 6,
  },
  topHairline: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth * 2,
    zIndex: 0,
  },
  bumpWave: {
    position: "absolute",
    top: -14.33,
    left: 0,
    width: BUMP_WIDTH,
    height: BUMP_HEIGHT,
    zIndex: 1,
  },
  row: {
    flexDirection: "row",
    height: BAR_CONTENT_HEIGHT,
    paddingHorizontal: ROW_PADDING_X,
    overflow: "visible",
    zIndex: 2,
  },
  tabSlot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    paddingBottom: 3,
    overflow: "visible",
  },
  iconWrap: {
    width: 38,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  scanHighlight: {
    backgroundColor: SCAN_HIGHLIGHT_BG,
  },
  iconLift: {
    marginBottom: 5,
  },
  label: {
    fontSize: 10.5,
    lineHeight: 13,
    letterSpacing: 0.1,
  },
});
