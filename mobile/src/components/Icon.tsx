import React from "react";
import { Image, type ImageStyle, type StyleProp } from "react-native";

export type IconName =
  | "garage"
  | "bell"
  | "user"
  | "scanLine"
  | "chevronRight"
  | "moreHorizontal"
  | "check"
  | "alertCircle"
  | "car"
  | "suv"
  | "bike"
  | "scooter"
  | "zap";

const ICONS: Record<IconName, number> = {
  garage: require("../../assets/icons/garage-tab.png"),
  bell: require("../../assets/icons/bell.png"),
  user: require("../../assets/icons/user.png"),
  scanLine: require("../../assets/icons/scan-line.png"),
  chevronRight: require("../../assets/icons/chevron-right.png"),
  moreHorizontal: require("../../assets/icons/more-horizontal.png"),
  check: require("../../assets/icons/check.png"),
  alertCircle: require("../../assets/icons/alert-circle.png"),
  car: require("../../assets/icons/car.png"),
  suv: require("../../assets/icons/suv.png"),
  bike: require("../../assets/icons/bike.png"),
  scooter: require("../../assets/icons/scooter.png"),
  zap: require("../../assets/icons/zap.png"),
};

export function Icon({
  name,
  size = 20,
  color,
  style,
}: {
  name: IconName;
  size?: number;
  color: string;
  style?: StyleProp<ImageStyle>;
}) {
  return (
    <Image
      source={ICONS[name]}
      resizeMode="contain"
      style={[{ width: size, height: size, tintColor: color }, style]}
    />
  );
}
