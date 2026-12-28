import React from "react";
import { StyleSheet, View } from "react-native";
import type { Vehicle } from "@/api/types";
import { Icon, type IconName } from "@/components/Icon";
import { useTheme } from "@/theme/ThemeProvider";

const TWO_WHEELER_PATTERN =
  /\b(scooter|moped|activa|access|jupiter|vespa|aprilia\s*sr|ntorq|dio|burgman|fascino|rayzr|ray-zr|ather|ola|chetak|iqube|vida|aerox|destini|pleasure|pep\+|maestro|river|indie|bike|motorcycle|motorbike|cb\d|cbr|ktm|duke|rc\d|enfield|classic|bullet|himalayan|hunter|meteor|interceptor|continental|gt\s*650|yamaha|mt-|r15|fz|pulsar|apache|dominar|gixxer|harley|triumph|ducati|kawasaki|ninja|versys|v-?strom|xpulse|splendor|hornet|scrambler|bobber|speed\s*400|guerrilla|bmw\s*g\s*310|r1250|rr310)\b/i;

export type VehicleArchetype = "bike" | "car";

export function getVehicleArchetype(
  vehicle: Pick<Vehicle, "model" | "tags" | "nickname">,
): VehicleArchetype {
  const haystack = `${vehicle.model} ${vehicle.nickname} ${(vehicle.tags || []).join(" ")}`;
  return TWO_WHEELER_PATTERN.test(haystack) ? "bike" : "car";
}

export function isTwoWheeler(vehicle: Pick<Vehicle, "model" | "tags" | "nickname">): boolean {
  return getVehicleArchetype(vehicle) === "bike";
}

export function VehicleIcon({
  vehicle,
  color,
  size = 44,
  bare = false,
}: {
  vehicle: Pick<Vehicle, "model" | "tags" | "nickname"> & Partial<Pick<Vehicle, "fuelType">>;
  color: string;
  size?: number;
  bare?: boolean;
}) {
  const { colors } = useTheme();
  const iconName: IconName = getVehicleArchetype(vehicle);
  const isElectric = vehicle.fuelType === "electric";

  if (bare) {
    return (
      <View style={styles.bareWrap}>
        <Icon name={iconName} size={Math.round(size * 0.56)} color={color} />
        {isElectric ? (
          <View
            style={[
              styles.evBadge,
              {
                backgroundColor: colors.sage,
                borderColor: colors.background,
              },
            ]}
          >
            <Icon name="zap" size={8} color={colors.text} />
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.3),
          backgroundColor: `${color}16`,
          borderColor: `${color}38`,
        },
      ]}
    >
      <Icon name={iconName} size={Math.round(size * 0.56)} color={color} />
      {isElectric ? (
        <View
          style={[
            styles.evBadge,
            {
              backgroundColor: colors.sage,
              borderColor: colors.background,
            },
          ]}
        >
          <Icon name="zap" size={9} color={colors.text} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bareWrap: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  badge: {
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  evBadge: {
    position: "absolute",
    right: -4,
    bottom: -4,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
});
