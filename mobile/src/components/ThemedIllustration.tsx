import React from "react";
import { Image, StyleSheet, View, type ImageStyle, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";

export type IllustrationName =
  | "heroGarage"
  | "emptyGarage"
  | "service"
  | "fuel"
  | "docs"
  | "alerts"
  | "receipt";

const ASSETS: Record<IllustrationName, { light: number; dark: number }> = {
  heroGarage: {
    light: require("../../assets/illustrations/hero-garage.jpg"),
    dark: require("../../assets/illustrations/hero-garage-dark.jpg"),
  },
  emptyGarage: {
    light: require("../../assets/illustrations/empty-garage.jpg"),
    dark: require("../../assets/illustrations/empty-garage-dark.jpg"),
  },
  service: {
    light: require("../../assets/illustrations/feature-service.jpg"),
    dark: require("../../assets/illustrations/feature-service-dark.jpg"),
  },
  fuel: {
    light: require("../../assets/illustrations/feature-fuel.jpg"),
    dark: require("../../assets/illustrations/feature-fuel-dark.jpg"),
  },
  docs: {
    light: require("../../assets/illustrations/feature-docs.jpg"),
    dark: require("../../assets/illustrations/feature-docs-dark.jpg"),
  },
  alerts: {
    light: require("../../assets/illustrations/mobile-alerts.jpg"),
    dark: require("../../assets/illustrations/mobile-alerts-dark.jpg"),
  },
  receipt: {
    light: require("../../assets/illustrations/mobile-receipt.jpg"),
    dark: require("../../assets/illustrations/mobile-receipt-dark.jpg"),
  },
};

export function ThemedIllustration({
  name,
  style,
  imageStyle,
  resizeMode = "contain",
  borderRadius = 16,
}: {
  name: IllustrationName;
  style?: StyleProp<ViewStyle>;
  imageStyle?: StyleProp<ImageStyle>;
  resizeMode?: "contain" | "cover";
  borderRadius?: number;
}) {
  const { isDark } = useTheme();
  const source = isDark ? ASSETS[name].dark : ASSETS[name].light;

  return (
    <View
      style={[
        styles.wrap,
        {
          borderRadius,
          backgroundColor: isDark ? "#0F1115" : "#FFFFFF",
        },
        style,
      ]}
    >
      <Image
        source={source}
        resizeMode={resizeMode}
        style={[styles.image, { borderRadius }, imageStyle]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  image: {
    width: "100%",
    height: "100%",
  },
});
