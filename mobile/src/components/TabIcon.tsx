import React from "react";
import { StyleSheet, View } from "react-native";
import { LogoMark } from "@/components/LogoMark";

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
  const stroke = focused ? 2.2 : 1.8;

  if (name === "garage") {
    return (
      <View style={styles.box}>
        <LogoMark size={focused ? 23 : 21} color={color} />
      </View>
    );
  }

  if (name === "scan") {
    return (
      <View style={styles.box}>
        <View style={[styles.corner, styles.cornerTL, { borderColor: color }]} />
        <View style={[styles.corner, styles.cornerTR, { borderColor: color }]} />
        <View style={[styles.corner, styles.cornerBL, { borderColor: color }]} />
        <View style={[styles.corner, styles.cornerBR, { borderColor: color }]} />
        <View style={[styles.scanLine, { backgroundColor: color }]} />
      </View>
    );
  }

  if (name === "alerts") {
    return (
      <View style={styles.box}>
        <View
          style={[
            styles.bellBody,
            {
              borderColor: color,
              borderWidth: stroke,
              backgroundColor: focused ? color : "transparent",
            },
          ]}
        />
        <View style={[styles.bellBase, { backgroundColor: color }]} />
        <View style={[styles.bellClapper, { backgroundColor: color }]} />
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
      <View
        style={[
          styles.avatarHead,
          {
            borderColor: color,
            borderWidth: stroke,
            backgroundColor: focused ? color : "transparent",
          },
        ]}
      />
      <View
        style={[
          styles.avatarShoulders,
          {
            borderColor: color,
            borderTopWidth: stroke,
            borderLeftWidth: stroke,
            borderRightWidth: stroke,
            backgroundColor: focused ? `${color}26` : "transparent",
          },
        ]}
      />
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
  corner: {
    position: "absolute",
    width: 6,
    height: 6,
  },
  cornerTL: {
    top: 3,
    left: 3,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderTopLeftRadius: 2,
  },
  cornerTR: {
    top: 3,
    right: 3,
    borderTopWidth: 2,
    borderRightWidth: 2,
    borderTopRightRadius: 2,
  },
  cornerBL: {
    bottom: 3,
    left: 3,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
    borderBottomLeftRadius: 2,
  },
  cornerBR: {
    bottom: 3,
    right: 3,
    borderBottomWidth: 2,
    borderRightWidth: 2,
    borderBottomRightRadius: 2,
  },
  scanLine: {
    width: 14,
    height: 2,
    borderRadius: 1,
  },
  bellBody: {
    width: 14,
    height: 13,
    borderTopLeftRadius: 7,
    borderTopRightRadius: 7,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  bellBase: {
    width: 18,
    height: 2,
    borderRadius: 1,
    marginTop: -1,
  },
  bellClapper: {
    width: 4,
    height: 3,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    marginTop: 1,
  },
  alertDot: {
    position: "absolute",
    top: 1,
    right: 1,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  avatarHead: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    marginBottom: 2,
  },
  avatarShoulders: {
    width: 18,
    height: 8,
    borderTopLeftRadius: 9,
    borderTopRightRadius: 9,
  },
});
