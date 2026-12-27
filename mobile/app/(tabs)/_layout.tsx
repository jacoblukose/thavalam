import React from "react";
import { StyleSheet, View } from "react-native";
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
  const hasUnread = notifications.some((n) => !n.read);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: 68,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.sansMedium,
          fontSize: 10.5,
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
            <View style={styles.iconSlot}>
              {focused ? <View style={[styles.activeBar, { backgroundColor: colors.sage }]} /> : null}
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
            <View style={styles.iconSlot}>
              {focused ? <View style={[styles.activeBar, { backgroundColor: colors.sage }]} /> : null}
              <TabIcon
                name="alerts"
                color={typeof color === "string" ? color : colors.text}
                focused={focused}
                showDot={hasUnread}
                dotColor={colors.apricot}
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
            <View style={styles.iconSlot}>
              {focused ? <View style={[styles.activeBar, { backgroundColor: colors.sage }]} /> : null}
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
    paddingTop: 2,
  },
  activeBar: {
    position: "absolute",
    top: -10,
    width: 24,
    height: 2,
    borderRadius: 1,
  },
  scanBtn: {
    width: 44,
    height: 32,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
});
