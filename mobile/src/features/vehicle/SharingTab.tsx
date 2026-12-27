import React, { useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { shareVehicle, unshareVehicle } from "@/api";
import type { ShareInfo } from "@/api/types";
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  MoreMenuButton,
  TextField,
  triggerSuccessHaptic,
} from "@/components/ui";
import { fonts } from "@/theme/fonts";
import { useTheme } from "@/theme/ThemeProvider";

export function SharingTab({
  vehicleId,
  shares,
}: {
  vehicleId: string;
  shares: ShareInfo[];
}) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["shares", vehicleId] });

  const shareMut = useMutation({
    mutationFn: (targetEmail: string) => shareVehicle(vehicleId, targetEmail),
    onSuccess: () => {
      triggerSuccessHaptic();
      setEmail("");
      setError(null);
      void invalidate();
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : "Could not share vehicle.");
    },
  });

  const removeMut = useMutation({
    mutationFn: (userId: string) => unshareVehicle(vehicleId, userId),
    onSuccess: () => {
      triggerSuccessHaptic();
      void invalidate();
    },
  });

  const handleShare = () => {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !trimmed.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    shareMut.mutate(trimmed);
  };

  return (
    <View style={styles.container}>
      <Card>
        <ErrorBanner message={error} />
        <TextField
          label="Share with user (read-only)"
          value={email}
          onChangeText={setEmail}
          placeholder="friend@example.com"
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <Button label="Share Vehicle" onPress={handleShare} loading={shareMut.isPending} />
      </Card>

      {shares.length === 0 ? (
        <EmptyState
          title="Not shared yet"
          message="Anyone you share with must have signed in to Pocket Garage at least once."
        />
      ) : (
        shares.map((s) => (
          <Card key={s.id}>
            <View style={styles.row}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.name, { color: colors.text }]}>{s.name}</Text>
                <Text style={[styles.email, { color: colors.textMuted }]}>{s.email}</Text>
              </View>
              <MoreMenuButton
                title={s.email}
                options={[
                  {
                    label: "Remove Access",
                    destructive: true,
                    onPress: () =>
                      Alert.alert("Remove share?", s.email, [
                        { text: "Cancel", style: "cancel" },
                        { text: "Remove", style: "destructive", onPress: () => removeMut.mutate(s.userId) },
                      ]),
                  },
                ]}
              />
            </View>
          </Card>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  name: { fontSize: 15, fontFamily: fonts.sansSemiBold },
  email: { fontSize: 12, fontFamily: fonts.mono },
});
