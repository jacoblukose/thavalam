import React, { useEffect, useState } from "react";
import type { FuelType, InsertVehicleInput, Vehicle, VehicleStatus } from "@/api/types";
import { DateField } from "@/components/DateField";
import { Button, ChipSelector, ErrorBanner, ModalSheet, TextField } from "@/components/ui";
import { computeSyncedVehicleFields } from "@shared/service-schedule";

const FUEL_OPTIONS: Array<{ value: FuelType; label: string }> = [
  { value: "petrol", label: "Petrol" },
  { value: "diesel", label: "Diesel" },
  { value: "electric", label: "Electric" },
  { value: "cng", label: "CNG" },
  { value: "hybrid", label: "Hybrid" },
];

const STATUS_OPTIONS: Array<{ value: VehicleStatus; label: string }> = [
  { value: "owned", label: "Owned" },
  { value: "sold", label: "Sold" },
  { value: "scrapped", label: "Scrapped" },
];

export function VehicleFormModal({
  visible,
  initial,
  saving,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  initial?: Vehicle;
  saving: boolean;
  onClose: () => void;
  onSubmit: (data: InsertVehicleInput) => Promise<void>;
}) {
  const [nickname, setNickname] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [odoKm, setOdoKm] = useState("");
  const [lastServiceKm, setLastServiceKm] = useState("");
  const [lastServiceDate, setLastServiceDate] = useState("");
  const [location, setLocation] = useState("");
  const [fuelType, setFuelType] = useState<FuelType>("petrol");
  const [status, setStatus] = useState<VehicleStatus>("owned");
  const [tankCapacity, setTankCapacity] = useState("");
  const [tags, setTags] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    if (initial) {
      setNickname(initial.nickname);
      setModel(initial.model);
      setYear(initial.year);
      setOdoKm(String(initial.odoKm));
      setLastServiceKm(String(initial.lastServiceKm ?? 0));
      setLastServiceDate(initial.lastServiceDate ?? "");
      setLocation(initial.location);
      setFuelType((initial.fuelType as FuelType) || "petrol");
      setStatus((initial.status as VehicleStatus) || "owned");
      setTankCapacity(initial.tankCapacity ?? "");
      setTags(initial.tags.join(", "));
    } else {
      setNickname("");
      setModel("");
      setYear(String(new Date().getFullYear()));
      setOdoKm("0");
      setLastServiceKm("0");
      setLastServiceDate("");
      setLocation("");
      setFuelType("petrol");
      setStatus("owned");
      setTankCapacity("");
      setTags("");
    }
  }, [visible, initial]);

  const handleSave = async () => {
    if (!nickname.trim() || !model.trim() || !year.trim()) {
      setError("Nickname, model, and year are required.");
      return;
    }
    setError(null);
    const parsedOdo = parseInt(odoKm, 10) || 0;
    const parsedLastKm = parseInt(lastServiceKm, 10) || 0;
    const purchaseDate = initial?.purchaseDate ?? null;
    const intervalKm = initial?.serviceIntervalKm ?? 10000;
    const intervalMonths = initial?.serviceIntervalMonths ?? 6;

    const synced = computeSyncedVehicleFields(
      {
        year: year.trim(),
        purchaseDate,
        odoKm: parsedOdo,
        lastServiceKm: parsedLastKm,
        lastServiceDate: lastServiceDate.trim() || null,
        serviceIntervalKm: intervalKm,
        serviceIntervalMonths: intervalMonths,
        serviceScheduleOverrides: initial?.serviceScheduleOverrides ?? null,
      },
      [],
    );

    try {
      await onSubmit({
        nickname: nickname.trim(),
        model: model.trim(),
        year: year.trim(),
        ...(initial
          ? {}
          : {
              purchaseDate: null,
              serviceIntervalKm: 10000,
              serviceIntervalMonths: 6,
            }),
        odoKm: parsedOdo,
        lastServiceKm: parsedLastKm,
        lastServiceDate: lastServiceDate.trim() || null,
        nextServiceKm: synced.nextServiceKm,
        location: location.trim(),
        fuelType,
        status,
        tankCapacity: tankCapacity.trim() || null,
        tags: tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save vehicle.");
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title={initial ? "Edit Vehicle" : "Add Vehicle"}
      onClose={onClose}
    >
      <ErrorBanner message={error} />
      <TextField label="Nickname *" value={nickname} onChangeText={setNickname} placeholder="e.g. Daily Rider" />
      <TextField label="Model *" value={model} onChangeText={setModel} placeholder="e.g. Honda CB500X" />
      <TextField label="Year *" value={year} onChangeText={setYear} placeholder="2024" keyboardType="number-pad" />
      <TextField label="Odometer (km)" value={odoKm} onChangeText={setOdoKm} keyboardType="number-pad" />
      <TextField label="Last Service (km)" value={lastServiceKm} onChangeText={setLastServiceKm} keyboardType="number-pad" />
      <DateField
        label="Last Service Date (optional)"
        value={lastServiceDate}
        onChangeText={setLastServiceDate}
        presets="past"
      />
      <ChipSelector label="Fuel Type" options={FUEL_OPTIONS} value={fuelType} onChange={setFuelType} />
      <ChipSelector label="Status" options={STATUS_OPTIONS} value={status} onChange={setStatus} />
      <TextField
        label={fuelType === "electric" ? "Battery Capacity (kWh)" : "Tank Capacity (L)"}
        value={tankCapacity}
        onChangeText={setTankCapacity}
        keyboardType="decimal-pad"
        placeholder={fuelType === "electric" ? "e.g. 40" : "e.g. 45"}
      />
      <TextField label="Location" value={location} onChangeText={setLocation} placeholder="e.g. Bengaluru" />
      <TextField label="Tags (comma-separated)" value={tags} onChangeText={setTags} placeholder="Touring, Daily" />
      <Button label={initial ? "Save Changes" : "Add Vehicle"} onPress={() => void handleSave()} loading={saving} />
    </ModalSheet>
  );
}
