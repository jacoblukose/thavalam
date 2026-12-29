import { useEffect, useState } from "react";
import { format } from "date-fns";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarIcon,
  Camera,
  Download,
  FileText,
  Loader2,
  Pencil,
  Plus,
  ScanLine,
  Upload,
  UserPlus,
  Wrench,
  X,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { DatePickerField } from "@/components/ui/date-picker";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createDocument,
  createServiceRecord,
  createVehicle,
  fetchShares,
  getDocumentFileUrl,
  getServiceRecordFileUrl,
  parseReceiptEntry,
  shareVehicle,
  unshareVehicle,
  updateDocument,
  updateServiceRecord,
  updateVehicle,
} from "@/lib/api";
import {
  buildAutoFillSummary,
  parseIsoDateToLocalDate,
  prepareReceiptFile,
  type AutoFillSummary,
} from "@/lib/receipt-scan";
import { ReceiptAutoFillBanner } from "./scan-dialog";
import type { ServiceRecord, Vehicle, VehicleDocument } from "@shared/schema";
import { computeSyncedVehicleFields, isPeriodicServiceTitle } from "@shared/service-schedule";

export const DOC_TYPES = [
  { value: "insurance", label: "Insurance" },
  { value: "puc", label: "PUC / Pollution" },
  { value: "warranty", label: "Warranty" },
] as const;

export function docTypeLabel(type: string) {
  return DOC_TYPES.find((d) => d.value === type)?.label ?? type;
}

export function AddVehicleDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    nickname: "",
    model: "",
    year: "",
    purchaseDate: "",
    odoKm: "",
    lastServiceKm: "",
    lastServiceDate: "",
    serviceIntervalKm: "10000",
    serviceIntervalMonths: "6",
    location: "",
    tags: "",
    fuelType: "petrol",
    tankCapacity: "",
  });

  const mutation = useMutation({
    mutationFn: createVehicle,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      onOpenChange(false);
      setForm({
        nickname: "",
        model: "",
        year: "",
        purchaseDate: "",
        odoKm: "",
        lastServiceKm: "",
        lastServiceDate: "",
        serviceIntervalKm: "10000",
        serviceIntervalMonths: "6",
        location: "",
        tags: "",
        fuelType: "petrol",
        tankCapacity: "",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const odoKm = parseInt(form.odoKm) || 0;
    const lastKm = parseInt(form.lastServiceKm) || 0;
    const intervalKm = parseInt(form.serviceIntervalKm) || 10000;
    const intervalMonths = parseInt(form.serviceIntervalMonths) || 6;
    const synced = computeSyncedVehicleFields(
      {
        year: form.year,
        purchaseDate: form.purchaseDate || null,
        odoKm,
        lastServiceKm: lastKm,
        lastServiceDate: form.lastServiceDate || null,
        serviceIntervalKm: intervalKm,
        serviceIntervalMonths: intervalMonths,
      },
      [],
    );
    mutation.mutate({
      nickname: form.nickname,
      model: form.model,
      year: form.year,
      purchaseDate: form.purchaseDate || null,
      odoKm,
      lastServiceKm: lastKm,
      lastServiceDate: form.lastServiceDate || null,
      serviceIntervalKm: intervalKm,
      serviceIntervalMonths: intervalMonths,
      nextServiceKm: synced.nextServiceKm,
      location: form.location,
      tags: form.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      fuelType: form.fuelType as "petrol" | "diesel" | "electric" | "cng" | "hybrid",
      status: "owned",
      tankCapacity: form.tankCapacity || null,
    });
  };

  const update = (key: string, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-xl border border-border bg-background p-5 sm:max-w-lg sm:p-6">
        <DialogHeader>
          <DialogTitle className="rg-title text-xl font-semibold">Add vehicle</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4 pt-2">
          <div className="grid gap-1.5">
            <Label htmlFor="nickname">Nickname</Label>
            <Input
              id="nickname"
              placeholder="e.g. Weekend Twin"
              value={form.nickname}
              onChange={(e) => update("nickname", e.target.value)}
              className="rounded-xl"
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="model">Model</Label>
              <Input
                id="model"
                placeholder="e.g. Continental GT 650"
                value={form.model}
                onChange={(e) => update("model", e.target.value)}
                className="rounded-xl"
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="year">Year</Label>
              <Input
                id="year"
                placeholder="e.g. 2023"
                value={form.year}
                onChange={(e) => update("year", e.target.value)}
                className="rounded-xl pg-num"
                required
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="purchaseDate">Registration / purchase date (for schedule)</Label>
            <DatePickerField
              id="purchaseDate"
              value={form.purchaseDate}
              onChange={(iso) => update("purchaseDate", iso)}
              placeholder="Pick purchase date"
              clearable
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="odoKm">Odometer (km)</Label>
              <Input
                id="odoKm"
                type="number"
                placeholder="12450"
                value={form.odoKm}
                onChange={(e) => update("odoKm", e.target.value)}
                className="rounded-xl pg-num"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="lastServiceKm">Last service (km)</Label>
              <Input
                id="lastServiceKm"
                type="number"
                placeholder="10000"
                value={form.lastServiceKm}
                onChange={(e) => update("lastServiceKm", e.target.value)}
                className="rounded-xl pg-num"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="grid gap-1.5">
              <Label htmlFor="lastServiceDate">Last service</Label>
              <DatePickerField
                id="lastServiceDate"
                value={form.lastServiceDate}
                onChange={(iso) => update("lastServiceDate", iso)}
                placeholder="Optional"
                clearable
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="serviceIntervalKm">Interval (km)</Label>
              <Input
                id="serviceIntervalKm"
                type="number"
                value={form.serviceIntervalKm}
                onChange={(e) => update("serviceIntervalKm", e.target.value)}
                className="rounded-xl pg-num"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="serviceIntervalMonths">Interval (mo)</Label>
              <Input
                id="serviceIntervalMonths"
                type="number"
                value={form.serviceIntervalMonths}
                onChange={(e) => update("serviceIntervalMonths", e.target.value)}
                className="rounded-xl pg-num"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="location">City</Label>
              <Input
                id="location"
                placeholder="e.g. Kochi"
                value={form.location}
                onChange={(e) => update("location", e.target.value)}
                className="rounded-xl"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="tags">Tags (comma-separated)</Label>
              <Input
                id="tags"
                placeholder="Motorcycle, Touring"
                value={form.tags}
                onChange={(e) => update("tags", e.target.value)}
                className="rounded-xl"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="fuelType">Fuel type</Label>
              <Select value={form.fuelType} onValueChange={(v) => update("fuelType", v)}>
                <SelectTrigger id="fuelType" className="rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="petrol">Petrol</SelectItem>
                  <SelectItem value="diesel">Diesel</SelectItem>
                  <SelectItem value="electric">Electric</SelectItem>
                  <SelectItem value="cng">CNG</SelectItem>
                  <SelectItem value="hybrid">Hybrid</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="tankCapacity">
                {form.fuelType === "electric" ? "Battery (kWh)" : "Tank (L)"}
              </Label>
              <Input
                id="tankCapacity"
                type="number"
                step="0.1"
                placeholder={form.fuelType === "electric" ? "e.g. 3.0" : "e.g. 12.5"}
                value={form.tankCapacity}
                onChange={(e) => update("tankCapacity", e.target.value)}
                className="rounded-xl pg-num"
              />
            </div>
          </div>
          <Button
            type="submit"
            className="mt-2 h-11 w-full rounded-full bg-primary text-primary-foreground cursor-pointer"
            disabled={mutation.isPending}
          >
            {mutation.isPending ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <Plus className="mr-2 size-4" strokeWidth={2} />
            )}
            Add vehicle
          </Button>
          {mutation.isError && (
            <p className="text-sm text-destructive">Failed to add vehicle. Please try again.</p>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditVehicleDialog({
  open,
  onOpenChange,
  vehicle,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicle: Vehicle;
}) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    nickname: vehicle.nickname,
    model: vehicle.model,
    year: vehicle.year,
    purchaseDate: vehicle.purchaseDate ?? "",
    odoKm: String(vehicle.odoKm),
    lastServiceKm: String(vehicle.lastServiceKm),
    lastServiceDate: vehicle.lastServiceDate ?? "",
    serviceIntervalKm: String(vehicle.serviceIntervalKm),
    serviceIntervalMonths: String(vehicle.serviceIntervalMonths),
    location: vehicle.location,
    tags: vehicle.tags.join(", "),
    status: vehicle.status,
    fuelType: vehicle.fuelType,
    tankCapacity: vehicle.tankCapacity ?? "",
  });

  useEffect(() => {
    if (open) {
      setForm({
        nickname: vehicle.nickname,
        model: vehicle.model,
        year: vehicle.year,
        purchaseDate: vehicle.purchaseDate ?? "",
        odoKm: String(vehicle.odoKm),
        lastServiceKm: String(vehicle.lastServiceKm),
        lastServiceDate: vehicle.lastServiceDate ?? "",
        serviceIntervalKm: String(vehicle.serviceIntervalKm),
        serviceIntervalMonths: String(vehicle.serviceIntervalMonths),
        location: vehicle.location,
        tags: vehicle.tags.join(", "),
        status: vehicle.status,
        fuelType: vehicle.fuelType,
        tankCapacity: vehicle.tankCapacity ?? "",
      });
    }
  }, [open, vehicle]);

  const mutation = useMutation({
    mutationFn: (updates: Parameters<typeof updateVehicle>[1]) =>
      updateVehicle(vehicle.id, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      onOpenChange(false);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const odoKm = parseInt(form.odoKm) || 0;
    const lastKm = parseInt(form.lastServiceKm) || 0;
    const intervalKm = parseInt(form.serviceIntervalKm) || 10000;
    const intervalMonths = parseInt(form.serviceIntervalMonths) || 6;
    const synced = computeSyncedVehicleFields(
      {
        year: form.year,
        purchaseDate: form.purchaseDate || null,
        odoKm,
        lastServiceKm: lastKm,
        lastServiceDate: form.lastServiceDate || null,
        serviceIntervalKm: intervalKm,
        serviceIntervalMonths: intervalMonths,
        serviceScheduleOverrides: vehicle.serviceScheduleOverrides,
      },
      [],
    );
    mutation.mutate({
      nickname: form.nickname,
      model: form.model,
      year: form.year,
      purchaseDate: form.purchaseDate || null,
      odoKm,
      lastServiceKm: lastKm,
      lastServiceDate: form.lastServiceDate || null,
      serviceIntervalKm: intervalKm,
      serviceIntervalMonths: intervalMonths,
      nextServiceKm: synced.nextServiceKm,
      location: form.location,
      tags: form.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      status: form.status as "owned" | "sold" | "scrapped",
      fuelType: form.fuelType as "petrol" | "diesel" | "electric" | "cng" | "hybrid",
      tankCapacity: form.tankCapacity || null,
    });
  };

  const update = (key: string, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-xl border border-border bg-background p-5 sm:max-w-lg sm:p-6">
        <DialogHeader>
          <DialogTitle className="rg-title text-xl font-semibold">Edit vehicle</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4 pt-2">
          <div className="grid gap-1.5">
            <Label htmlFor="edit-nickname">Nickname</Label>
            <Input
              id="edit-nickname"
              value={form.nickname}
              onChange={(e) => update("nickname", e.target.value)}
              className="rounded-xl"
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="edit-model">Model</Label>
              <Input
                id="edit-model"
                value={form.model}
                onChange={(e) => update("model", e.target.value)}
                className="rounded-xl"
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="edit-year">Year</Label>
              <Input
                id="edit-year"
                value={form.year}
                onChange={(e) => update("year", e.target.value)}
                className="rounded-xl pg-num"
                required
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="edit-purchaseDate">Registration / purchase date (for schedule)</Label>
            <DatePickerField
              id="edit-purchaseDate"
              value={form.purchaseDate}
              onChange={(iso) => update("purchaseDate", iso)}
              placeholder="Pick purchase date"
              clearable
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="edit-odoKm">Odometer (km)</Label>
              <Input
                id="edit-odoKm"
                type="number"
                value={form.odoKm}
                onChange={(e) => update("odoKm", e.target.value)}
                className="rounded-xl pg-num"
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="edit-lastServiceKm">Last service (km)</Label>
              <Input
                id="edit-lastServiceKm"
                type="number"
                value={form.lastServiceKm}
                onChange={(e) => update("lastServiceKm", e.target.value)}
                className="rounded-xl pg-num"
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="grid gap-1.5">
              <Label htmlFor="edit-lastServiceDate">Last service</Label>
              <DatePickerField
                id="edit-lastServiceDate"
                value={form.lastServiceDate}
                onChange={(iso) => update("lastServiceDate", iso)}
                placeholder="Optional"
                clearable
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="edit-serviceIntervalKm">Interval (km)</Label>
              <Input
                id="edit-serviceIntervalKm"
                type="number"
                value={form.serviceIntervalKm}
                onChange={(e) => update("serviceIntervalKm", e.target.value)}
                className="rounded-xl pg-num"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="edit-serviceIntervalMonths">Interval (mo)</Label>
              <Input
                id="edit-serviceIntervalMonths"
                type="number"
                value={form.serviceIntervalMonths}
                onChange={(e) => update("serviceIntervalMonths", e.target.value)}
                className="rounded-xl pg-num"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="edit-location">City</Label>
              <Input
                id="edit-location"
                value={form.location}
                onChange={(e) => update("location", e.target.value)}
                className="rounded-xl"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="edit-tags">Tags (comma-separated)</Label>
              <Input
                id="edit-tags"
                value={form.tags}
                onChange={(e) => update("tags", e.target.value)}
                className="rounded-xl"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="grid gap-1.5">
              <Label htmlFor="edit-fuelType">Fuel</Label>
              <Select value={form.fuelType} onValueChange={(v) => update("fuelType", v)}>
                <SelectTrigger id="edit-fuelType" className="rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="petrol">Petrol</SelectItem>
                  <SelectItem value="diesel">Diesel</SelectItem>
                  <SelectItem value="electric">Electric</SelectItem>
                  <SelectItem value="cng">CNG</SelectItem>
                  <SelectItem value="hybrid">Hybrid</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="edit-tankCapacity">
                {form.fuelType === "electric" ? "kWh" : "Tank (L)"}
              </Label>
              <Input
                id="edit-tankCapacity"
                type="number"
                step="0.1"
                value={form.tankCapacity}
                onChange={(e) => update("tankCapacity", e.target.value)}
                className="rounded-xl pg-num"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="edit-status">Status</Label>
              <Select value={form.status} onValueChange={(v) => update("status", v)}>
                <SelectTrigger id="edit-status" className="rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="owned">Owned</SelectItem>
                  <SelectItem value="sold">Sold</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button
            type="submit"
            className="mt-2 h-11 w-full rounded-full bg-primary text-primary-foreground cursor-pointer"
            disabled={mutation.isPending}
          >
            {mutation.isPending ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <Pencil className="mr-2 size-4" strokeWidth={1.75} />
            )}
            Save changes
          </Button>
          {mutation.isError && (
            <p className="text-sm text-destructive">Failed to update vehicle. Please try again.</p>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddMaintenanceDialog({
  open,
  onOpenChange,
  vehicleId,
  currency,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicleId: string;
  currency: string;
}) {
  const queryClient = useQueryClient();
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [billFile, setBillFile] = useState<File | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [autoFillInfo, setAutoFillInfo] = useState<AutoFillSummary | null>(null);
  const [form, setForm] = useState({
    title: "",
    odometerKm: "",
    amount: "",
    workshop: "",
    items: "",
  });
  const [resetsInterval, setResetsInterval] = useState(true);
  const [resetsIntervalTouched, setResetsIntervalTouched] = useState(false);

  useEffect(() => {
    if (!open) {
      setScanError(null);
      setAutoFillInfo(null);
      setScanning(false);
    }
  }, [open]);

  const handleScanFile = async (rawFile: File | null | undefined) => {
    if (!rawFile || scanning) return;
    setScanError(null);
    setAutoFillInfo(null);
    setScanning(true);
    try {
      const prepared = await prepareReceiptFile(rawFile);
      const result = await parseReceiptEntry("service", prepared);
      setBillFile(prepared);
      const f = result.fields;
      const nextTitle = f.title ?? form.title;
      const nextItems =
        f.items.length > 0
          ? f.items
          : form.items
              .split(",")
              .map((t) => t.trim())
              .filter(Boolean);
      setForm((prev) => ({
        title: f.title ?? prev.title,
        odometerKm: f.odometerKm != null ? String(f.odometerKm) : prev.odometerKm,
        amount: f.amount != null ? String(f.amount) : prev.amount,
        workshop: f.workshop ?? prev.workshop,
        items: f.items.length > 0 ? f.items.join(", ") : prev.items,
      }));
      setResetsInterval(
        f.isPeriodicService ?? isPeriodicServiceTitle(nextTitle, nextItems),
      );
      setResetsIntervalTouched(true);
      const parsedDate = parseIsoDateToLocalDate(f.date);
      if (parsedDate) setSelectedDate(parsedDate);
      setAutoFillInfo(buildAutoFillSummary(result));
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Could not scan service bill.");
    } finally {
      setScanning(false);
    }
  };

  const mutation = useMutation({
    mutationFn: (data: Parameters<typeof createServiceRecord>[1]) =>
      createServiceRecord(vehicleId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["serviceRecords", vehicleId] });
      queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      onOpenChange(false);
      setForm({ title: "", odometerKm: "", amount: "", workshop: "", items: "" });
      setResetsInterval(true);
      setResetsIntervalTouched(false);
      setBillFile(null);
      setSelectedDate(new Date());
      setAutoFillInfo(null);
      setScanError(null);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDate) return;
    mutation.mutate({
      title: form.title,
      date: format(selectedDate, "dd MMM yyyy"),
      odometerKm: parseInt(form.odometerKm) || 0,
      amount: parseInt(form.amount) || 0,
      workshop: form.workshop,
      items: form.items
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      resetsInterval,
      file: billFile || undefined,
    });
  };

  const update = (key: string, value: string) =>
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (!resetsIntervalTouched && (key === "title" || key === "items")) {
        const parsedItems = next.items
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean);
        setResetsInterval(isPeriodicServiceTitle(next.title, parsedItems));
      }
      return next;
    });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-xl border border-border bg-background p-5 sm:max-w-lg sm:p-6">
        <DialogHeader>
          <DialogTitle className="rg-title text-xl font-semibold">Log maintenance</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed border-border bg-secondary/35 px-3.5 py-2.5">
            <span className="text-xs text-muted-foreground">
              {scanning ? "Scanning service bill..." : "Have a bill photo or PDF?"}
            </span>
            <label
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary ${
                scanning ? "pointer-events-none opacity-60" : ""
              }`}
            >
              {scanning ? (
                <Loader2 className="size-3.5 animate-spin text-[#55692A]" />
              ) : (
                <ScanLine className="size-3.5 text-[#55692A]" strokeWidth={1.85} />
              )}
              Scan &amp; auto-fill
              <input
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                disabled={scanning}
                onChange={(e) => {
                  void handleScanFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          {scanError && <p className="text-xs text-destructive">{scanError}</p>}
          <ReceiptAutoFillBanner info={autoFillInfo} />
          <div className="grid gap-1.5">
            <Label htmlFor="svc-title">Service title</Label>
            <Input
              id="svc-title"
              placeholder="e.g. Periodic service (15,000 km)"
              value={form.title}
              onChange={(e) => update("title", e.target.value)}
              className="rounded-xl"
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className={`h-10 w-full justify-start rounded-xl text-left font-normal cursor-pointer ${
                      !selectedDate ? "text-muted-foreground" : ""
                    }`}
                  >
                    <CalendarIcon className="mr-2 size-4 text-muted-foreground" strokeWidth={1.75} />
                    {selectedDate ? format(selectedDate, "dd MMM yyyy") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto rounded-2xl border border-border bg-popover p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    defaultMonth={selectedDate}
                    captionLayout="dropdown"
                    startMonth={new Date(1980, 0, 1)}
                    endMonth={new Date(new Date().getFullYear() + 10, 11, 31)}
                    onSelect={setSelectedDate}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="svc-workshop">Workshop</Label>
              <Input
                id="svc-workshop"
                placeholder="e.g. Coastline Moto Works"
                value={form.workshop}
                onChange={(e) => update("workshop", e.target.value)}
                className="rounded-xl"
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="svc-odo">Odometer (km)</Label>
              <Input
                id="svc-odo"
                type="number"
                placeholder="15000"
                value={form.odometerKm}
                onChange={(e) => update("odometerKm", e.target.value)}
                className="rounded-xl pg-num"
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="svc-amount">Amount ({currency})</Label>
              <Input
                id="svc-amount"
                type="number"
                placeholder="3860"
                value={form.amount}
                onChange={(e) => update("amount", e.target.value)}
                className="rounded-xl pg-num"
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="svc-items">Items performed (comma-separated)</Label>
            <Input
              id="svc-items"
              placeholder="Oil change, Filter replaced, Chain lubed"
              value={form.items}
              onChange={(e) => update("items", e.target.value)}
              className="rounded-xl"
            />
          </div>
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-secondary/35 px-3.5 py-2.5 text-xs">
            <input
              type="checkbox"
              checked={resetsInterval}
              onChange={(e) => {
                setResetsInterval(e.target.checked);
                setResetsIntervalTouched(true);
              }}
              className="mt-0.5 size-4 rounded border-border accent-[#55692A]"
            />
            <span>
              <span className="block font-medium text-foreground">
                Counts as periodic service
              </span>
              <span className="block text-muted-foreground">
                Resets next service schedule. Uncheck for top-ups, tyres, bulbs, washes, or minor repairs.
              </span>
            </span>
          </label>
          <div className="grid gap-1.5">
            <Label>Bill attachment (PDF or image, optional)</Label>
            <div className="flex gap-2">
              <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-secondary/40 px-4 py-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary">
                <Upload className="size-4" strokeWidth={1.75} />
                <span className="truncate">{billFile ? billFile.name : "Choose PDF or image"}</span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  className="hidden"
                  onChange={(e) => setBillFile(e.target.files?.[0] || null)}
                />
              </label>
              {billFile && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Remove attached bill"
                  className="size-10 shrink-0 rounded-xl text-muted-foreground hover:text-destructive cursor-pointer"
                  onClick={() => setBillFile(null)}
                >
                  <X className="size-4" />
                </Button>
              )}
            </div>
          </div>
          <Button
            type="submit"
            className="mt-2 h-11 w-full rounded-full bg-primary text-primary-foreground cursor-pointer"
            disabled={mutation.isPending || !selectedDate}
          >
            {mutation.isPending ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <Wrench className="mr-2 size-4" strokeWidth={1.75} />
            )}
            Save entry
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditMaintenanceDialog({
  open,
  onOpenChange,
  vehicleId,
  record,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicleId: string;
  record: ServiceRecord;
}) {
  const queryClient = useQueryClient();
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(
    record.date ? new Date(record.date) : undefined,
  );
  const [form, setForm] = useState({
    title: record.title,
    odometerKm: String(record.odometerKm),
    amount: String(record.amount),
    workshop: record.workshop,
    items: record.items.join(", "),
  });
  const [resetsInterval, setResetsInterval] = useState(record.resetsInterval !== false);
  const [billFile, setBillFile] = useState<File | null>(null);
  const [removeExistingBill, setRemoveExistingBill] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({
        title: record.title,
        odometerKm: String(record.odometerKm),
        amount: String(record.amount),
        workshop: record.workshop,
        items: record.items.join(", "),
      });
      setResetsInterval(record.resetsInterval !== false);
      setBillFile(null);
      setRemoveExistingBill(false);
      setSelectedDate(record.date ? new Date(record.date) : undefined);
    }
  }, [open, record]);

  const mutation = useMutation({
    mutationFn: (updates: Parameters<typeof updateServiceRecord>[2]) =>
      updateServiceRecord(vehicleId, record.id, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["serviceRecords", vehicleId] });
      queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      onOpenChange(false);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDate) return;
    mutation.mutate({
      title: form.title,
      date: format(selectedDate, "dd MMM yyyy"),
      odometerKm: parseInt(form.odometerKm) || 0,
      amount: parseInt(form.amount) || 0,
      workshop: form.workshop,
      items: form.items
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      resetsInterval,
      file: billFile || undefined,
      removeFile: removeExistingBill && !billFile,
    });
  };

  const update = (key: string, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-xl border border-border bg-background p-5 sm:max-w-lg sm:p-6">
        <DialogHeader>
          <DialogTitle className="rg-title text-xl font-semibold">Edit maintenance</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4 pt-2">
          <div className="grid gap-1.5">
            <Label htmlFor="edit-svc-title">Title</Label>
            <Input
              id="edit-svc-title"
              value={form.title}
              onChange={(e) => update("title", e.target.value)}
              className="rounded-xl"
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 w-full justify-start rounded-xl text-left font-normal cursor-pointer"
                  >
                    <CalendarIcon className="mr-2 size-4 text-muted-foreground" strokeWidth={1.75} />
                    {selectedDate ? format(selectedDate, "dd MMM yyyy") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto rounded-2xl border border-border bg-popover p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    defaultMonth={selectedDate}
                    captionLayout="dropdown"
                    startMonth={new Date(1980, 0, 1)}
                    endMonth={new Date(new Date().getFullYear() + 10, 11, 31)}
                    onSelect={setSelectedDate}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="edit-svc-workshop">Workshop</Label>
              <Input
                id="edit-svc-workshop"
                value={form.workshop}
                onChange={(e) => update("workshop", e.target.value)}
                className="rounded-xl"
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="edit-svc-odo">Odometer (km)</Label>
              <Input
                id="edit-svc-odo"
                type="number"
                value={form.odometerKm}
                onChange={(e) => update("odometerKm", e.target.value)}
                className="rounded-xl pg-num"
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="edit-svc-amount">Amount</Label>
              <Input
                id="edit-svc-amount"
                type="number"
                value={form.amount}
                onChange={(e) => update("amount", e.target.value)}
                className="rounded-xl pg-num"
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="edit-svc-items">Items (comma-separated)</Label>
            <Input
              id="edit-svc-items"
              value={form.items}
              onChange={(e) => update("items", e.target.value)}
              className="rounded-xl"
            />
          </div>
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-secondary/35 px-3.5 py-2.5 text-xs">
            <input
              type="checkbox"
              checked={resetsInterval}
              onChange={(e) => setResetsInterval(e.target.checked)}
              className="mt-0.5 size-4 rounded border-border accent-[#55692A]"
            />
            <span>
              <span className="block font-medium text-foreground">
                Counts as periodic service
              </span>
              <span className="block text-muted-foreground">
                Resets next service schedule. Uncheck for top-ups, tyres, bulbs, washes, or minor repairs.
              </span>
            </span>
          </label>
          <div className="grid gap-1.5">
            <Label htmlFor={`edit-svc-file-${record.id}`}>Bill PDF / image (optional)</Label>
            <Input
              id={`edit-svc-file-${record.id}`}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              className="rounded-xl"
              onChange={(e) => {
                setBillFile(e.target.files?.[0] ?? null);
                setRemoveExistingBill(false);
              }}
            />
            {record.fileUrl && !billFile && !removeExistingBill && (
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="truncate">Current: {record.fileName || "Attached bill"}</span>
                <button
                  type="button"
                  className="text-destructive hover:underline cursor-pointer shrink-0 ml-2"
                  onClick={() => setRemoveExistingBill(true)}
                >
                  Remove
                </button>
              </div>
            )}
          </div>
          <Button
            type="submit"
            className="mt-2 h-11 w-full rounded-full bg-primary text-primary-foreground cursor-pointer"
            disabled={mutation.isPending || !selectedDate}
          >
            {mutation.isPending ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <Pencil className="mr-2 size-4" strokeWidth={1.75} />
            )}
            Save changes
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddDocumentDialog({
  open,
  onOpenChange,
  vehicleId,
  isElectric = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicleId: string;
  isElectric?: boolean;
}) {
  const queryClient = useQueryClient();
  const visibleDocTypes = isElectric ? DOC_TYPES.filter((t) => t.value !== "puc") : DOC_TYPES;
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [file, setFile] = useState<File | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [autoFillInfo, setAutoFillInfo] = useState<AutoFillSummary | null>(null);
  const [form, setForm] = useState({ type: "insurance", label: "", notes: "" });

  useEffect(() => {
    if (!open) {
      setScanError(null);
      setAutoFillInfo(null);
      setScanning(false);
    }
  }, [open]);

  const handleScanFile = async (rawFile: File | null | undefined) => {
    if (!rawFile || scanning) return;
    setScanError(null);
    setAutoFillInfo(null);
    setScanning(true);
    try {
      const prepared = await prepareReceiptFile(rawFile);
      const parseCat =
        form.type === "puc"
          ? "pollution"
          : form.type === "warranty"
            ? "warranty"
            : "insurance";
      const result = await parseReceiptEntry(parseCat, prepared);
      const f = result.fields;
      setFile(prepared);
      setForm((prev) => ({
        ...prev,
        label: f.label ?? prev.label,
        notes: f.notes ?? prev.notes,
      }));
      const parsedDate = parseIsoDateToLocalDate(f.expiryDate);
      if (parsedDate) setSelectedDate(parsedDate);
      setAutoFillInfo(buildAutoFillSummary(result));
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Could not scan document.");
    } finally {
      setScanning(false);
    }
  };

  const mutation = useMutation({
    mutationFn: (data: Parameters<typeof createDocument>[1]) =>
      createDocument(vehicleId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documents", vehicleId] });
      queryClient.invalidateQueries({ queryKey: ["allDocuments"] });
      onOpenChange(false);
      setForm({ type: "insurance", label: "", notes: "" });
      setSelectedDate(undefined);
      setFile(null);
      setAutoFillInfo(null);
      setScanError(null);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDate) return;
    mutation.mutate({
      type: form.type,
      label: form.label || undefined,
      expiryDate: format(selectedDate, "yyyy-MM-dd"),
      notes: form.notes || undefined,
      file: file || undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-xl border border-border bg-background p-5 sm:max-w-lg sm:p-6">
        <DialogHeader>
          <DialogTitle className="rg-title text-xl font-semibold">Add document</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed border-border bg-secondary/35 px-3.5 py-2.5">
            <span className="text-xs text-muted-foreground">
              {scanning ? `Scanning ${docTypeLabel(form.type).toLowerCase()}...` : "Auto-fill & attach from PDF or photo"}
            </span>
            <label
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary ${
                scanning ? "pointer-events-none opacity-60" : ""
              }`}
            >
              {scanning ? (
                <Loader2 className="size-3.5 animate-spin text-[#55692A]" />
              ) : (
                <ScanLine className="size-3.5 text-[#55692A]" strokeWidth={1.85} />
              )}
              Scan &amp; auto-fill
              <input
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                disabled={scanning}
                onChange={(e) => {
                  void handleScanFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          {scanError && <p className="text-xs text-destructive">{scanError}</p>}
          <ReceiptAutoFillBanner info={autoFillInfo} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>Type</Label>
              <Select value={form.type} onValueChange={(v) => setForm((p) => ({ ...p, type: v }))}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {visibleDocTypes.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="doc-label">Label</Label>
              <Input
                id="doc-label"
                placeholder="e.g. Zero-Dep Policy"
                value={form.label}
                onChange={(e) => setForm((p) => ({ ...p, label: e.target.value }))}
                className="rounded-xl"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>Expiry date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className={`h-10 w-full justify-start rounded-xl text-left font-normal cursor-pointer ${
                      !selectedDate ? "text-muted-foreground" : ""
                    }`}
                  >
                    <CalendarIcon className="mr-2 size-4 text-muted-foreground" strokeWidth={1.75} />
                    {selectedDate ? format(selectedDate, "dd MMM yyyy") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto rounded-2xl border border-border bg-popover p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    defaultMonth={selectedDate}
                    captionLayout="dropdown"
                    startMonth={new Date(1980, 0, 1)}
                    endMonth={new Date(new Date().getFullYear() + 10, 11, 31)}
                    onSelect={setSelectedDate}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="doc-notes">Notes</Label>
              <Input
                id="doc-notes"
                placeholder="Policy number or insurer"
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                className="rounded-xl"
              />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label>Attachment (optional)</Label>
            <div className="flex gap-2">
              <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-secondary/40 px-4 py-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary">
                <Upload className="size-4" strokeWidth={1.75} />
                <span className="truncate">{file ? file.name : "Choose PDF or image"}</span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-secondary/40 px-4 py-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary">
                <Camera className="size-4" strokeWidth={1.75} />
                Photo
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
          </div>

          <Button
            type="submit"
            className="mt-2 h-11 w-full rounded-full bg-primary text-primary-foreground cursor-pointer"
            disabled={mutation.isPending || !selectedDate}
          >
            {mutation.isPending ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <FileText className="mr-2 size-4" strokeWidth={1.75} />
            )}
            Save document
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditDocumentDialog({
  open,
  onOpenChange,
  vehicleId,
  doc,
  isElectric = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicleId: string;
  doc: VehicleDocument;
  isElectric?: boolean;
}) {
  const queryClient = useQueryClient();
  const visibleDocTypes =
    isElectric && doc.type !== "puc"
      ? DOC_TYPES.filter((t) => t.value !== "puc")
      : DOC_TYPES;
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(() =>
    doc.expiryDate ? new Date(`${doc.expiryDate}T00:00:00`) : undefined,
  );
  const [file, setFile] = useState<File | null>(null);
  const [removeExistingFile, setRemoveExistingFile] = useState(false);
  const [form, setForm] = useState({
    type: doc.type,
    label: doc.label ?? "",
    notes: doc.notes ?? "",
  });

  useEffect(() => {
    if (!open) return;
    setForm({ type: doc.type, label: doc.label ?? "", notes: doc.notes ?? "" });
    setSelectedDate(doc.expiryDate ? new Date(`${doc.expiryDate}T00:00:00`) : undefined);
    setFile(null);
    setRemoveExistingFile(false);
  }, [open, doc]);

  const mutation = useMutation({
    mutationFn: (data: Parameters<typeof updateDocument>[2]) =>
      updateDocument(vehicleId, doc.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documents", vehicleId] });
      queryClient.invalidateQueries({ queryKey: ["allDocuments"] });
      onOpenChange(false);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDate) return;
    mutation.mutate({
      type: form.type,
      label: form.label,
      expiryDate: format(selectedDate, "yyyy-MM-dd"),
      notes: form.notes,
      file: file || undefined,
      removeFile: removeExistingFile && !file,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-xl border border-border bg-background p-5 sm:max-w-lg sm:p-6">
        <DialogHeader>
          <DialogTitle className="rg-title text-xl font-semibold">Edit document</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4 pt-2">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>Type</Label>
              <Select value={form.type} onValueChange={(v) => setForm((p) => ({ ...p, type: v }))}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {visibleDocTypes.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={`edit-doc-label-${doc.id}`}>Label</Label>
              <Input
                id={`edit-doc-label-${doc.id}`}
                value={form.label}
                onChange={(e) => setForm((p) => ({ ...p, label: e.target.value }))}
                className="rounded-xl"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>Expiry date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button type="button" variant="outline" className="h-10 w-full justify-start rounded-xl text-left font-normal cursor-pointer">
                    <CalendarIcon className="mr-2 size-4 text-muted-foreground" strokeWidth={1.75} />
                    {selectedDate ? format(selectedDate, "dd MMM yyyy") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto rounded-2xl border border-border bg-popover p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    defaultMonth={selectedDate}
                    captionLayout="dropdown"
                    startMonth={new Date(1980, 0, 1)}
                    endMonth={new Date(new Date().getFullYear() + 10, 11, 31)}
                    onSelect={setSelectedDate}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={`edit-doc-notes-${doc.id}`}>Notes</Label>
              <Input
                id={`edit-doc-notes-${doc.id}`}
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                className="rounded-xl"
              />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor={`edit-doc-file-${doc.id}`}>Replace file (optional)</Label>
            <Input
              id={`edit-doc-file-${doc.id}`}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              className="rounded-xl"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setRemoveExistingFile(false);
              }}
            />
            {doc.fileUrl && !file && !removeExistingFile && (
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Current: {doc.fileName || "Attached file"}</span>
                <button
                  type="button"
                  className="text-destructive hover:underline cursor-pointer"
                  onClick={() => setRemoveExistingFile(true)}
                >
                  Remove
                </button>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" className="rounded-full cursor-pointer" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" className="rounded-full bg-primary text-primary-foreground cursor-pointer" disabled={mutation.isPending || !selectedDate}>
              {mutation.isPending ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DocumentPreviewDialog({
  open,
  onOpenChange,
  vehicleId,
  doc,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicleId: string;
  doc: VehicleDocument | null;
}) {
  if (!doc) return null;
  const fileUrl = getDocumentFileUrl(vehicleId, doc.id);
  const isPdf = (doc.fileName || "").toLowerCase().endsWith(".pdf");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-xl border border-border bg-background p-6 sm:max-w-2xl">
        <DialogHeader className="flex flex-row items-center justify-between gap-4 pr-6">
          <DialogTitle className="rg-title truncate text-lg font-semibold">
            {doc.fileName || docTypeLabel(doc.type)}
          </DialogTitle>
          <a
            href={fileUrl}
            download={doc.fileName || "document"}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium text-foreground hover:bg-secondary whitespace-nowrap shrink-0"
          >
            <Download className="size-3.5" strokeWidth={1.75} />
            Download
          </a>
        </DialogHeader>
        <div className="mt-3 overflow-hidden rounded-2xl border border-border bg-secondary/40">
          {isPdf ? (
            <iframe
              src={fileUrl}
              title={doc.fileName || "Document preview"}
              className="h-[60vh] w-full bg-white"
            />
          ) : (
            <img
              src={fileUrl}
              alt={doc.fileName || "Document preview"}
              referrerPolicy="no-referrer"
              className="max-h-[60vh] w-full object-contain"
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ServiceFilePreviewDialog({
  open,
  onOpenChange,
  vehicleId,
  record,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicleId: string;
  record: ServiceRecord | null;
}) {
  if (!record || !record.fileUrl) return null;
  const fileUrl = getServiceRecordFileUrl(vehicleId, record.id);
  const isPdf = (record.fileName || "").toLowerCase().endsWith(".pdf");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-xl border border-border bg-background p-5 sm:max-w-2xl sm:p-6">
        <DialogHeader className="flex flex-row items-center justify-between gap-4 pr-6">
          <DialogTitle className="rg-title truncate text-lg font-semibold">
            {record.fileName || record.title}
          </DialogTitle>
          <a
            href={fileUrl}
            download={record.fileName || "service-bill"}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium text-foreground hover:bg-secondary whitespace-nowrap shrink-0"
          >
            <Download className="size-3.5" strokeWidth={1.75} />
            Download
          </a>
        </DialogHeader>
        <div className="mt-3 overflow-hidden rounded-2xl border border-border bg-secondary/40">
          {isPdf ? (
            <iframe
              src={fileUrl}
              title={record.fileName || "Service bill preview"}
              className="h-[60vh] w-full bg-white"
            />
          ) : (
            <img
              src={fileUrl}
              alt={record.fileName || "Service bill preview"}
              referrerPolicy="no-referrer"
              className="max-h-[60vh] w-full object-contain"
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ShareVehicleDialog({
  open,
  onOpenChange,
  vehicleId,
  vehicleName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicleId: string;
  vehicleName: string;
}) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  const { data: shares = [] } = useQuery({
    queryKey: ["shares", vehicleId],
    queryFn: () => fetchShares(vehicleId),
    enabled: open,
  });

  const shareMutation = useMutation({
    mutationFn: (e: string) => shareVehicle(vehicleId, e),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["shares", vehicleId] });
      setEmail("");
      setError("");
    },
    onError: (err: Error) => setError(err.message),
  });

  const unshareMutation = useMutation({
    mutationFn: (userId: string) => unshareVehicle(vehicleId, userId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shares", vehicleId] }),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email.trim()) return;
    shareMutation.mutate(email.trim().toLowerCase());
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-xl border border-border bg-background p-6 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="rg-title text-xl font-semibold">
            Share {vehicleName}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex gap-2 pt-2">
          <Input
            type="email"
            placeholder="family@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError("");
            }}
            className="h-10 flex-1 rounded-xl"
          />
          <Button
            type="submit"
            className="h-10 rounded-full bg-primary px-4 text-primary-foreground cursor-pointer"
            disabled={shareMutation.isPending || !email.trim()}
          >
            {shareMutation.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <UserPlus className="size-4" strokeWidth={1.75} />
            )}
          </Button>
        </form>
        {error && <p className="text-xs text-destructive">{error}</p>}

        <p className="text-xs text-muted-foreground">
          Shared drivers can view history and documents but cannot delete the vehicle.
        </p>

        {shares.length > 0 && (
          <div className="mt-2 space-y-2 border-t border-border/70 pt-3">
            <div className="text-xs font-medium text-muted-foreground">Shared with</div>
            {shares.map((share) => (
              <div
                key={share.userId}
                className="flex items-center gap-3 rounded-xl border border-border/70 px-3 py-2"
              >
                <Avatar className="size-8 rounded-full">
                  <AvatarImage src={share.picture ?? undefined} alt={share.name} referrerPolicy="no-referrer" />
                  <AvatarFallback className="bg-secondary text-xs font-semibold">
                    {share.name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-foreground">{share.name}</div>
                  <div className="truncate text-xs text-muted-foreground">{share.email}</div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Remove access"
                  className="size-7 rounded-full text-destructive hover:bg-destructive/10 cursor-pointer"
                  onClick={() => unshareMutation.mutate(share.userId)}
                >
                  <X className="size-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
