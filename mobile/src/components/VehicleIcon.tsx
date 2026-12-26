import React from "react";
import { StyleSheet, View } from "react-native";
import type { Vehicle } from "@/api/types";

const BIKE_PATTERN =
  /\b(bike|motorcycle|motorbike|scooter|moped|cb\d|cbr|ktm|duke|rc\d|enfield|classic|bullet|himalayan|hunter|meteor|interceptor|continental|yamaha|mt-|r15|fz|pulsar|apache|dominar|gixxer|activa|access|jupiter|vespa|aprilia|harley|triumph|ducati|kawasaki|ninja|versys|v-?strom|xpulse|splendor|hornet)\b/i;

export function isTwoWheeler(vehicle: Pick<Vehicle, "model" | "tags" | "nickname">): boolean {
  const haystack = `${vehicle.model} ${vehicle.nickname} ${(vehicle.tags || []).join(" ")}`;
  return BIKE_PATTERN.test(haystack);
}

export function VehicleIcon({
  vehicle,
  color,
  size = 44,
}: {
  vehicle: Pick<Vehicle, "model" | "tags" | "nickname">;
  color: string;
  size?: number;
}) {
  const bike = isTwoWheeler(vehicle);

  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.28),
          backgroundColor: `${color}1C`,
          borderColor: `${color}40`,
        },
      ]}
    >
      {bike ? (
        <View style={styles.bikeWrap}>
          <View style={[styles.bikeBar, { backgroundColor: color }]} />
          <View style={[styles.bikeFrame, { borderColor: color }]} />
          <View style={styles.bikeWheels}>
            <View style={[styles.bikeWheel, { borderColor: color }]} />
            <View style={[styles.bikeWheel, { borderColor: color }]} />
          </View>
        </View>
      ) : (
        <View style={styles.carWrap}>
          <View style={[styles.carCabin, { borderColor: color }]} />
          <View style={[styles.carBody, { backgroundColor: `${color}28`, borderColor: color }]}>
            <View style={[styles.carLight, { backgroundColor: color }]} />
            <View style={[styles.carLight, { backgroundColor: color }]} />
          </View>
          <View style={styles.carWheels}>
            <View style={[styles.carWheel, { backgroundColor: color }]} />
            <View style={[styles.carWheel, { backgroundColor: color }]} />
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  carWrap: {
    width: 26,
    alignItems: "center",
  },
  carCabin: {
    width: 16,
    height: 7,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    marginBottom: -1,
  },
  carBody: {
    width: 24,
    height: 9,
    borderRadius: 3,
    borderWidth: 1.8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 3,
  },
  carLight: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
  },
  carWheels: {
    width: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: -1,
  },
  carWheel: {
    width: 5,
    height: 3.5,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  bikeWrap: {
    width: 26,
    alignItems: "center",
  },
  bikeBar: {
    width: 8,
    height: 2,
    borderRadius: 1,
    marginLeft: 8,
    marginBottom: 1,
  },
  bikeFrame: {
    width: 14,
    height: 5,
    borderBottomWidth: 2,
    borderRightWidth: 2,
    borderBottomRightRadius: 2,
    marginBottom: -3,
  },
  bikeWheels: {
    width: 24,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  bikeWheel: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    borderWidth: 2,
  },
});
