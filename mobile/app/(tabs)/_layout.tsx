import React from "react";
import { StyleSheet, View } from "react-native";
import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { fetchNotifications } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { TabIcon } from "@/components/TabIcon";
import { fonts } from "@/theme/fonts";
import { useTheme } from "@/theme/ThemeProvider";

export default function TabsLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { data: notifications = [] } = useQuery({
    queryKey: ["notifications"],
    queryFn: fetchNotifications,
    enabled: Boolean(user),
  });
  const hasUnread = notifications.some((n) => !n.read);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          position: "absolute",
          left: 16,
          right: 16,
          bottom: Math.max(insets.bottom, 10) + 6,
          height: 70,
          paddingTop: 10,
          paddingBottom: 10,
          paddingHorizontal: 8,
          borderRadius: 24,
          backgroundColor: colors.background,
          borderTopWidth: StyleSheet.hairlineWidth * 1.2,
          borderWidth: StyleSheet.hairlineWidth * 1.2,
          borderColor: colors.borderStrong,
          borderTopColor: colors.borderStrong,
          shadowColor: "#2B2219",
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.14,
          shadowRadius: 18,
          elevation: 10,
        },
        tabBarItemStyle: {
          paddingVertical: 2,
          borderRadius: 16,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.sansMedium,
          fontSize: 10.5,
          marginTop: 2,
        },
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textMuted,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Garage",
          tabBarIcon: ({ color, focused }) => (
            <View style={[styles.iconSlot, focused && { backgroundColor: colors.sageSoft }]}>
              <TabIcon name="garage" color={typeof color === "string" ? color : colors.text} focused={focused} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: "Scan",
          tabBarIcon: () => (
            <View style={[styles.scanBtn, { backgroundColor: colors.primary }]}>
              <TabIcon name="scan" color={colors.primaryText} focused />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: "Alerts",
          tabBarIcon: ({ color, focused }) => (
            <View style={[styles.iconSlot, focused && { backgroundColor: colors.sageSoft }]}>
              <TabIcon
                name="alerts"
                color={typeof color === "string" ? color : colors.text}
                focused={focused}
                showDot={hasUnread}
                dotColor={colors.expiryText}
              />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, focused }) => (
            <View style={[styles.iconSlot, focused && { backgroundColor: colors.sageSoft }]}>
              <TabIcon name="profile" color={typeof color === "string" ? color : colors.text} focused={focused} />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconSlot: {
    alignItems: "center",
    justifyContent: "center",
    width: 44,
    height: 30,
    borderRadius: 15,
  },
  scanBtn: {
    width: 46,
    height: 32,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
