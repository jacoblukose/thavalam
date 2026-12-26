import React from "react";
import { StyleSheet, View } from "react-native";

export function TabIcon({
  name,
  color,
  focused,
}: {
  name: "garage" | "alerts" | "profile";
  color: string;
  focused: boolean;
}) {
  const stroke = focused ? 2.2 : 1.8;

  if (name === "garage") {
    return (
      <View style={styles.box}>
        <View
          style={[
            styles.garageRoof,
            {
              borderColor: color,
              borderTopWidth: stroke,
              borderLeftWidth: stroke,
              borderRightWidth: stroke,
              backgroundColor: focused ? `${color}26` : "transparent",
            },
          ]}
        >
          <View style={[styles.garageDoor, { borderColor: color, borderWidth: 1.4 }]} />
        </View>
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
  garageRoof: {
    width: 20,
    height: 16,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    alignItems: "center",
    justifyContent: "flex-end",
    paddingBottom: 1,
  },
  garageDoor: {
    width: 10,
    height: 7,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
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
