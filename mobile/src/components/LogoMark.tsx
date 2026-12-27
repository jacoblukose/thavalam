import React from "react";
import { Image, type ImageStyle, type StyleProp } from "react-native";

export function LogoMark({
  size = 24,
  color,
  style,
}: {
  size?: number;
  color: string;
  style?: StyleProp<ImageStyle>;
}) {
  return (
    <Image
      source={require("../../assets/logo-mark.png")}
      resizeMode="contain"
      style={[{ width: size, height: size, tintColor: color }, style]}
    />
  );
}
