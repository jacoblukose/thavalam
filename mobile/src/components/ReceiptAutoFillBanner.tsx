import React from "react";
import { Text } from "react-native";
import { Card } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";

export interface AutoFillSummary {
  fields: string[];
  warnings: string[];
}

export function ReceiptAutoFillBanner({ info }: { info: AutoFillSummary | null }) {
  const { colors } = useTheme();
  if (!info) return null;

  return (
    <Card style={{ borderColor: colors.primary, backgroundColor: `${colors.primary}14` }}>
      <Text style={{ color: colors.sageText, fontSize: 13, fontWeight: "600" }}>
        {info.fields.length > 0
          ? `Auto-filled: ${info.fields.join(", ")}`
          : "No fields detected — enter manually"}
      </Text>
      <Text style={{ color: colors.textMuted, fontSize: 12 }}>
        Please review and edit any field before saving.
      </Text>
      {info.warnings.map((w, i) => (
        <Text key={i} style={{ color: colors.warning, fontSize: 12 }}>
          • {w}
        </Text>
      ))}
    </Card>
  );
}
