import type { TextStyle } from "react-native";

/**
 * Typography tokens synced with `pocketgarage-bloodred`:
 * - Display: Bricolage Grotesque (400 / 500 / 600 / 700)
 * - Body / Sans: Plus Jakarta Sans (400 / 500 / 600 / 700)
 * - Mono / Tabular: JetBrains Mono (400 / 500)
 */
export const fonts = {
  display: "BricolageGrotesque_400Regular",
  displayMedium: "BricolageGrotesque_500Medium",
  displaySemiBold: "BricolageGrotesque_600SemiBold",
  displayBold: "BricolageGrotesque_700Bold",
  sans: "PlusJakartaSans_400Regular",
  sansMedium: "PlusJakartaSans_500Medium",
  sansSemiBold: "PlusJakartaSans_600SemiBold",
  sansBold: "PlusJakartaSans_700Bold",
  mono: "JetBrainsMono_400Regular",
  monoMedium: "JetBrainsMono_500Medium",
} as const;

export const tabularNums: TextStyle = {
  fontVariant: ["tabular-nums"],
};
