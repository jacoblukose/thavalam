export interface ThemeColors {
  headerBg: string;
  headerInk: string;
  headerSub: string;
  headerLine: string;
  background: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryText: string;
  primarySoft: string;
  sage: string;
  sageText: string;
  sageSoft: string;
  sageSoftBorder: string;
  apricot: string;
  alertBg: string;
  alertBorder: string;
  expiryOverlayBg: string;
  expiryOverlayBorder: string;
  expiryText: string;
  barNeutral: string;
  blue: string;
  success: string;
  warning: string;
  danger: string;
}

/**
 * Sage & Honey — Light-only warm editorial palette:
 * - #5F7536 deep sage header band (5.14:1 contrast with #FFFFFF)
 * - #F9F6F0 ultra-light warm linen beige canvas
 * - #473C33 warm espresso ink (9.92:1 on #F9F6F0)
 * - #FEC868 honey marigold CTAs (#473C33 ink = 6.97:1)
 * - #ABC270 original pin sage (progress bars, active tab rule)
 * - #FDA769 original pin apricot (due/renewal cues)
 */
export const lightColors: ThemeColors = {
  headerBg: "#5F7536",
  headerInk: "#FFFFFF",
  headerSub: "#E9EEDB",
  headerLine: "rgba(255, 255, 255, 0.22)",
  background: "#F9F6F0",
  surface: "#F9F6F0",
  surfaceElevated: "#F1ECE2",
  border: "#E4DDD0",
  borderStrong: "#D2C9B8",
  text: "#473C33",
  textMuted: "#695C50",
  primary: "#FEC868",
  primaryText: "#473C33",
  primarySoft: "#FFF4DC",
  sage: "#ABC270",
  sageText: "#55692A",
  sageSoft: "#EDF1E1",
  sageSoftBorder: "#CFD9B5",
  apricot: "#FDA769",
  alertBg: "rgba(210, 48, 38, 0.14)",
  alertBorder: "rgba(210, 48, 38, 0.44)",
  expiryOverlayBg: "rgba(210, 48, 38, 0.14)",
  expiryOverlayBorder: "rgba(210, 48, 38, 0.44)",
  expiryText: "#A9261E",
  barNeutral: "#8E8373",
  blue: "#55692A",
  success: "#55692A",
  warning: "#A9261E",
  danger: "#A9261E",
};

// Retained as alias so any legacy reference resolves safely to Sage & Honey light-only.
export const darkColors: ThemeColors = lightColors;

export function getThemeColors(_scheme: "light" | "dark" | null | undefined): ThemeColors {
  return lightColors;
}
