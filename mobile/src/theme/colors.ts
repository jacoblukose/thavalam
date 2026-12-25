export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryText: string;
  success: string;
  warning: string;
  danger: string;
}

export const darkColors: ThemeColors = {
  background: "#0B0D10",
  surface: "#14181F",
  surfaceElevated: "#1C222B",
  border: "#262E3A",
  text: "#F3F5F7",
  textMuted: "#9BA3AF",
  primary: "#F59E0B",
  primaryText: "#111318",
  success: "#22C55E",
  warning: "#F59E0B",
  danger: "#EF4444",
};

export const lightColors: ThemeColors = {
  background: "#F5F7FA",
  surface: "#FFFFFF",
  surfaceElevated: "#EDF0F5",
  border: "#DCE1E8",
  text: "#111827",
  textMuted: "#5B6573",
  primary: "#D97706",
  primaryText: "#FFFFFF",
  success: "#16A34A",
  warning: "#D97706",
  danger: "#DC2626",
};

export function getThemeColors(scheme: "light" | "dark" | null | undefined): ThemeColors {
  return scheme === "light" ? lightColors : darkColors;
}
