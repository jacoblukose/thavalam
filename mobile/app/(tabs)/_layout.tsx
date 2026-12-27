import React from "react";
import { Tabs } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { fetchNotifications } from "@/api";
import { useAuth } from "@/auth/AuthProvider";
import { TabIcon } from "@/components/TabIcon";
import { fonts } from "@/theme/fonts";
import { useTheme } from "@/theme/ThemeProvider";

export default function TabsLayout() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { data: notifications = [] } = useQuery({
    queryKey: ["notifications"],
    queryFn: fetchNotifications,
    enabled: Boolean(user),
  });
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        headerTitleStyle: {
          fontFamily: fonts.displaySemiBold,
          fontSize: 20,
        },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.sansSemiBold,
          fontSize: 11,
        },
        tabBarBadgeStyle: {
          backgroundColor: colors.primary,
          color: colors.primaryText,
          fontFamily: fonts.monoMedium,
          fontSize: 10,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Garage",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="garage" color={typeof color === "string" ? color : colors.primary} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: "Alerts",
          tabBarBadge: unreadCount > 0 ? unreadCount : undefined,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="alerts" color={typeof color === "string" ? color : colors.primary} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="profile" color={typeof color === "string" ? color : colors.primary} focused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}
