import type { TextStyle } from "react-native";

/**
 * Refined light-weight typography (Sage & Honey):
 * - Plus Jakarta Sans 400/500/600 across display & body (drops chunky Bricolage)
 * - JetBrains Mono 400/500 for tabular odometer / price / plate readouts
 */
export const fonts = {
  display: "PlusJakartaSans_400Regular",
  displayMedium: "PlusJakartaSans_500Medium",
  displaySemiBold: "PlusJakartaSans_500Medium",
  displayBold: "PlusJakartaSans_600SemiBold",
  sans: "PlusJakartaSans_400Regular",
  sansMedium: "PlusJakartaSans_500Medium",
  sansSemiBold: "PlusJakartaSans_500Medium",
  sansBold: "PlusJakartaSans_600SemiBold",
  mono: "JetBrainsMono_400Regular",
  monoMedium: "JetBrainsMono_400Regular",
} as const;

export const tabularNums: TextStyle = {
  fontVariant: ["tabular-nums"],
};
