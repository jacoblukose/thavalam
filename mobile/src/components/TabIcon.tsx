import React from "react";
import { StyleSheet, View } from "react-native";
import { Icon } from "@/components/Icon";

export function TabIcon({
  name,
  color,
  focused,
  showDot = false,
  dotColor,
}: {
  name: "garage" | "scan" | "alerts" | "profile";
  color: string;
  focused: boolean;
  showDot?: boolean;
  dotColor?: string;
}) {
  const size = focused ? 21 : 20;

  if (name === "garage") {
    return (
      <View style={styles.box}>
        <Icon name="garage" size={size} color={color} />
      </View>
    );
  }

  if (name === "scan") {
    return (
      <View style={styles.box}>
        <Icon name="scanLine" size={size} color={color} />
      </View>
    );
  }

  if (name === "alerts") {
    return (
      <View style={styles.box}>
        <Icon name="bell" size={size} color={color} />
        {showDot ? (
          <View
            style={[
              styles.alertDot,
              { backgroundColor: dotColor ?? color },
            ]}
          />
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.box}>
      <Icon name="user" size={size} color={color} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  alertDot: {
    position: "absolute",
    top: 1,
    right: 1,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
