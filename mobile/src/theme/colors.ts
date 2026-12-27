export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryText: string;
  primarySoft: string;
  blue: string;
  success: string;
  warning: string;
  danger: string;
}

export const darkColors: ThemeColors = {
  background: "#0F1115",
  surface: "#16191F",
  surfaceElevated: "#21252D",
  border: "#2B313B",
  text: "#EFF2F6",
  textMuted: "#9BA4B3",
  primary: "#E6192A",
  primaryText: "#FFFFFF",
  primarySoft: "rgba(230, 25, 42, 0.14)",
  blue: "#559BF2",
  success: "#38B27A",
  warning: "#559BF2",
  danger: "#F24452",
};

export const lightColors: ThemeColors = {
  background: "#F5F7FA",
  surface: "#FFFFFF",
  surfaceElevated: "#EAEEF3",
  border: "#D8DEE6",
  text: "#14181F",
  textMuted: "#5B6472",
  primary: "#DF1627",
  primaryText: "#FFFFFF",
  primarySoft: "rgba(223, 22, 39, 0.08)",
  blue: "#286AB8",
  success: "#1F8A59",
  warning: "#286AB8",
  danger: "#CC1827",
};

export function getThemeColors(scheme: "light" | "dark" | null | undefined): ThemeColors {
  return scheme === "light" ? lightColors : darkColors;
}
