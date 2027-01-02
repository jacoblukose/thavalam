import React from "react";
import { Image, StyleSheet, View, type ImageStyle, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";

export type IllustrationName =
  | "heroGarage"
  | "emptyGarage"
  | "service"
  | "fuel"
  | "charge"
  | "docs"
  | "build"
  | "alerts"
  | "receipt";

// Light-only Sage & Honey illustrations (kept in sync with client/public/illustrations/).
const ASSETS: Record<IllustrationName, number> = {
  heroGarage: require("../../assets/illustrations/hero-garage.jpg"),
  emptyGarage: require("../../assets/illustrations/empty-garage.jpg"),
  service: require("../../assets/illustrations/feature-service.jpg"),
  fuel: require("../../assets/illustrations/feature-fuel.jpg"),
  charge: require("../../assets/illustrations/feature-charge.jpg"),
  docs: require("../../assets/illustrations/feature-docs.jpg"),
  build: require("../../assets/illustrations/feature-build.jpg"),
  alerts: require("../../assets/illustrations/mobile-alerts.jpg"),
  receipt: require("../../assets/illustrations/mobile-receipt.jpg"),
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
  const { colors } = useTheme();
  const source = ASSETS[name];

  return (
    <View
      style={[
        styles.wrap,
        {
          borderRadius,
          backgroundColor: colors.background,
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
