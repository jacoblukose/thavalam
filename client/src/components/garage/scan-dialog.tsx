import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Camera,
  Check,
  FileText,
  Loader2,
  RotateCcw,
  ScanLine,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DatePickerField } from "@/components/ui/date-picker";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TagInput } from "@/components/ui/tag-input";
import { SERVICE_ITEM_SUGGESTIONS } from "@shared/tags";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createDocument,
  createFuelLog,
  createServiceRecord,
  parseReceiptEntry,
  updateVehicle,
} from "@/lib/api";
import {
  buildAutoFillSummary,
  hasUsefulParsedFields,
  NO_USEFUL_SCAN_DETAILS_MSG,
  prepareReceiptFile,
  todayIsoDate,
  type AutoFillSummary,
  type ParseCategory,
  type ParsedDocumentFields,
  type ParsedFuelFields,
  type ParsedOdometerFields,
  type ParsedServiceFields,
} from "@/lib/receipt-scan";
import type { Vehicle } from "@shared/schema";

const CATEGORY_OPTIONS: Array<{ value: ParseCategory; label: string }> = [
  { value: "service", label: "Service" },
  { value: "fuel", label: "Fuel" },
  { value: "insurance", label: "Insurance" },
  { value: "pollution", label: "PUC" },
  { value: "warranty", label: "Warranty" },
  { value: "odometer", label: "Odometer" },
];

export function ReceiptAutoFillBanner({ info }: { info: AutoFillSummary | null }) {
  if (!info) return null;

  return (
    <div className="rounded-2xl border border-primary/40 bg-primary/10 px-4 py-3 text-xs">
      <div className="font-semibold text-[#55692A]">
        {info.fields.length > 0
          ? `Auto-filled: ${info.fields.join(", ")}`
          : "No fields detected — enter manually"}
      </div>
      <p className="mt-0.5 text-muted-foreground">
        Please review and edit any field before saving.
      </p>
      {info.warnings.length > 0 && (
        <ul className="mt-1.5 space-y-0.5 text-amber-600 dark:text-amber-400">
          {info.warnings.map((w, i) => (
            <li key={i}>• {w}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

type ServiceDraft = {
  title: string;
  date: string;
  odometerKm: string;
  amount: string;
  workshop: string;
  items: string[];
  resetsInterval: boolean;
};

type FuelDraft = {
  date: string;
  amount: string;
  cost: string;
  odoKm: string;
  fullTank: boolean;
  station: string;
  notes: string;
};

type DocumentDraft = {
  type: "insurance" | "puc" | "warranty";
  label: string;
  expiryDate: string;
  notes: string;
};

type OdometerDraft = {
  odoKm: string;
  notes: string;
};

export function ScanReceiptDialog({
  open,
  onOpenChange,
  vehicles,
  defaultVehicleId,
  defaultCategory = "service",
  currency,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicles: Vehicle[];
  defaultVehicleId: string;
  defaultCategory?: ParseCategory;
  currency: string;
  onSaved?: (vehicleId: string, tab: "history" | "fuel" | "documents") => void;
}) {
  const queryClient = useQueryClient();
  const [category, setCategory] = useState<ParseCategory>(defaultCategory);
  const [vehicleId, setVehicleId] = useState<string>(defaultVehicleId);
  const [dragActive, setDragActive] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scannedFile, setScannedFile] = useState<File | null>(null);
  const [summary, setSummary] = useState<AutoFillSummary | null>(null);
  const [readyToReview, setReadyToReview] = useState(false);

  const [serviceDraft, setServiceDraft] = useState<ServiceDraft>({
    title: "",
    date: todayIsoDate(),
    odometerKm: "",
    amount: "",
    workshop: "",
    items: [],
    resetsInterval: false,
  });
  const [fuelDraft, setFuelDraft] = useState<FuelDraft>({
    date: todayIsoDate(),
    amount: "",
    cost: "",
    odoKm: "",
    fullTank: true,
    station: "",
    notes: "",
  });
  const [docDraft, setDocDraft] = useState<DocumentDraft>({
    type: "insurance",
    label: "",
    expiryDate: todayIsoDate(),
    notes: "",
  });
  const [odometerDraft, setOdometerDraft] = useState<OdometerDraft>({
    odoKm: "",
    notes: "",
  });

  const resetScanState = () => {
    setError(null);
    setScannedFile(null);
    setSummary(null);
    setReadyToReview(false);
    setScanning(false);
    setDragActive(false);
  };

  useEffect(() => {
    if (!open) return;
    setCategory(defaultCategory);
    setVehicleId(defaultVehicleId || vehicles[0]?.id || "");
    resetScanState();
  }, [open, defaultCategory, defaultVehicleId, vehicles]);

  const activeVehicle = vehicles.find((v) => v.id === vehicleId) ?? vehicles[0];
  const isElectric = activeVehicle?.fuelType === "electric";
  const fuelUnit = isElectric ? "kWh" : "L";
  const visibleCategoryOptions = isElectric
    ? CATEGORY_OPTIONS.filter((opt) => opt.value !== "pollution")
    : CATEGORY_OPTIONS;

  useEffect(() => {
    if (isElectric && category === "pollution") {
      setCategory("insurance");
      resetScanState();
    }
  }, [isElectric, category]);

  const handleFile = async (rawFile: File | null | undefined) => {
    if (!rawFile || scanning) return;
    setError(null);
    setSummary(null);
    setReadyToReview(false);
    setScanning(true);

    try {
      const prepared = await prepareReceiptFile(rawFile);
      const result = await parseReceiptEntry(category, prepared);
      if (!hasUsefulParsedFields(result)) {
        setScannedFile(null);
        setError(
          result.warnings.length > 0
            ? `${NO_USEFUL_SCAN_DETAILS_MSG} (${result.warnings[0]})`
            : NO_USEFUL_SCAN_DETAILS_MSG,
        );
        return;
      }
      setScannedFile(prepared);
      setSummary(buildAutoFillSummary(result));

      if (category === "service") {
        const f = result.fields as ParsedServiceFields;
        setServiceDraft({
          title: f.title ?? "",
          date: f.date ?? "",
          odometerKm: f.odometerKm != null ? String(f.odometerKm) : "",
          amount: f.amount != null ? String(f.amount) : "",
          workshop: f.workshop ?? "",
          items: f.items,
          resetsInterval: f.isPeriodicService === true,
        });
      } else if (category === "fuel") {
        const f = result.fields as ParsedFuelFields;
        setFuelDraft({
          date: f.date ?? "",
          amount: f.amount ?? "",
          cost: f.cost != null ? String(f.cost / 100) : "",
          odoKm: f.odoKm != null ? String(f.odoKm) : "",
          fullTank: f.fullTank ?? true,
          station: f.station ?? "",
          notes: f.notes ?? "",
        });
      } else if (category === "odometer") {
        const f = result.fields as ParsedOdometerFields;
        setOdometerDraft({
          odoKm: f.odoKm != null ? String(f.odoKm) : "",
          notes: f.notes ?? "",
        });
      } else {
        const f = result.fields as ParsedDocumentFields;
        setDocDraft({
          type:
            category === "pollution"
              ? "puc"
              : category === "warranty"
                ? "warranty"
                : "insurance",
          label: f.label ?? "",
          expiryDate: f.expiryDate ?? "",
          notes: f.notes ?? "",
        });
      }

      setReadyToReview(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not read receipt. Please try a clearer image or PDF.",
      );
    } finally {
      setScanning(false);
    }
  };

  const saveMut = useMutation({
    mutationFn: async () => {
      if (!activeVehicle) throw new Error("Choose a vehicle first.");

      if (category === "odometer") {
        const nextOdo = parseInt(odometerDraft.odoKm.replace(/,/g, "").trim(), 10);
        if (!Number.isFinite(nextOdo) || nextOdo <= 0) {
          throw new Error("Enter a valid odometer reading in km.");
        }
        await updateVehicle(activeVehicle.id, { odoKm: nextOdo });
        await queryClient.invalidateQueries({ queryKey: ["vehicles"] });
        return { vehicleId: activeVehicle.id, tab: "history" as const };
      }

      if (category === "service") {
        if (!serviceDraft.date) {
          throw new Error("Pick the service date before saving.");
        }
        await createServiceRecord(activeVehicle.id, {
          title: serviceDraft.title.trim() || "Workshop Service",
          date: serviceDraft.date,
          odometerKm: parseInt(serviceDraft.odometerKm, 10) || 0,
          amount: parseInt(serviceDraft.amount, 10) || 0,
          workshop: serviceDraft.workshop.trim(),
          items: serviceDraft.items,
          resetsInterval: serviceDraft.resetsInterval,
          file: scannedFile || undefined,
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["serviceRecords", activeVehicle.id] }),
          queryClient.invalidateQueries({ queryKey: ["vehicles"] }),
        ]);
        return { vehicleId: activeVehicle.id, tab: "history" as const };
      }

      if (category === "fuel") {
        if (!fuelDraft.date) {
          throw new Error("Pick the fuel date before saving.");
        }
        const costNum = parseFloat(fuelDraft.cost);
        await createFuelLog(activeVehicle.id, {
          date: fuelDraft.date,
          amount: fuelDraft.amount.trim() || "0",
          cost: Number.isFinite(costNum) ? Math.round(costNum * 100) : 0,
          odoKm: parseInt(fuelDraft.odoKm, 10) || 0,
          fullTank: fuelDraft.fullTank,
          station: fuelDraft.station.trim() || null,
          notes: fuelDraft.notes.trim() || null,
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["fuelLogs", activeVehicle.id] }),
          queryClient.invalidateQueries({ queryKey: ["vehicles"] }),
        ]);
        return { vehicleId: activeVehicle.id, tab: "fuel" as const };
      }

      if (!docDraft.expiryDate) {
        throw new Error("Pick the expiry date before saving.");
      }
      await createDocument(activeVehicle.id, {
        type: docDraft.type,
        label: docDraft.label.trim() || undefined,
        expiryDate: docDraft.expiryDate,
        notes: docDraft.notes.trim() || undefined,
        file: scannedFile || undefined,
      });
      await queryClient.invalidateQueries({ queryKey: ["documents", activeVehicle.id] });
      await queryClient.invalidateQueries({ queryKey: ["allDocuments"] });
      return { vehicleId: activeVehicle.id, tab: "documents" as const };
    },
    onSuccess: ({ vehicleId: savedVehicleId, tab }) => {
      onSaved?.(savedVehicleId, tab);
      onOpenChange(false);
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : "Could not save entry.");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    saveMut.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-xl border border-border bg-background p-6 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="rg-title flex items-center gap-2 text-xl font-semibold">
            <ScanLine className="size-5 text-[#55692A]" strokeWidth={1.85} />
            Scan receipt or document
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {isElectric
              ? "Upload a service bill, charging slip, insurance policy, warranty card, or odometer photo to auto-fill the entry."
              : "Upload a service bill, fuel slip, insurance policy, PUC certificate, or odometer photo to auto-fill the entry."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 pt-1">
          {/* Category pills */}
          <div className="grid gap-1.5">
            <Label className="text-xs text-muted-foreground">Entry type</Label>
            <div className="flex flex-wrap gap-1.5">
              {visibleCategoryOptions.map((opt) => {
                const active = category === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={scanning || saveMut.isPending}
                    onClick={() => {
                      setCategory(opt.value);
                      resetScanState();
                    }}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-secondary/40 text-muted-foreground hover:bg-secondary hover:text-foreground"
                    }`}
                  >
                    {opt.value === "fuel" && isElectric ? "Charge" : opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Vehicle picker */}
          {vehicles.length > 1 && (
            <div className="grid gap-1.5">
              <Label htmlFor="scan-vehicle" className="text-xs text-muted-foreground">
                Vehicle
              </Label>
              <Select value={activeVehicle?.id ?? ""} onValueChange={setVehicleId}>
                <SelectTrigger id="scan-vehicle" className="rounded-xl">
                  <SelectValue placeholder="Choose vehicle" />
                </SelectTrigger>
                <SelectContent>
                  {vehicles.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      {v.nickname} · {v.model}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
              {error}
            </div>
          )}

          {/* Step 1: Upload / Dropzone */}
          {!readyToReview ? (
            <div className="space-y-3">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  void handleFile(e.dataTransfer.files?.[0]);
                }}
                className={`flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed px-5 py-8 text-center transition-colors ${
                  dragActive
                    ? "border-primary bg-primary/10"
                    : "border-border bg-secondary/35"
                }`}
              >
                {scanning ? (
                  <>
                    <Loader2 className="size-7 animate-spin text-[#55692A]" />
                    <div>
                      <div className="text-sm font-medium text-foreground">
                        Scanning document...
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Extracting details securely. Files are never retained after scanning.
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid size-11 place-items-center rounded-xl bg-[#EDF1E1] text-[#55692A]">
                      <ScanLine className="size-5" strokeWidth={1.85} />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-foreground">
                        Drop a PDF or photo here
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        PDF, JPEG, PNG, or WebP up to 10 MB. Large photos are resized in your browser.
                      </p>
                    </div>
                    <div className="flex flex-wrap justify-center gap-2 pt-1">
                      <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90">
                        <Upload className="size-3.5" strokeWidth={2} />
                        Choose file
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,application/pdf,.pdf"
                          className="hidden"
                          onChange={(e) => {
                            void handleFile(e.target.files?.[0]);
                            e.target.value = "";
                          }}
                        />
                      </label>
                      <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-background px-4 text-xs font-medium text-foreground transition-colors hover:bg-secondary">
                        <Camera className="size-3.5" strokeWidth={1.85} />
                        Take photo
                        <input
                          type="file"
                          accept="image/jpeg"
                          capture="environment"
                          className="hidden"
                          onChange={(e) => {
                            void handleFile(e.target.files?.[0]);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>
                  </>
                )}
              </div>
            </div>
          ) : (
            /* Step 2: Review & Save */
            <form onSubmit={handleSubmit} className="grid gap-4">
              <ReceiptAutoFillBanner info={summary} />

              {scannedFile && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/35 px-3 py-2 text-xs">
                  <div className="flex min-w-0 items-center gap-2 text-muted-foreground">
                    <FileText className="size-3.5 shrink-0 text-[#55692A]" />
                    <span className="truncate font-medium text-foreground">
                      {scannedFile.name}
                    </span>
                    {(category === "insurance" || category === "pollution" || category === "warranty" || category === "service") && (
                      <span className="shrink-0 text-[11px] text-[#55692A]">· attached on save</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={resetScanState}
                    className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <RotateCcw className="size-3" />
                    Rescan
                  </button>
                </div>
              )}

              {category === "service" && (
                <>
                  <div className="grid gap-1.5">
                    <Label htmlFor="scan-svc-title">Service title</Label>
                    <Input
                      id="scan-svc-title"
                      value={serviceDraft.title}
                      onChange={(e) => setServiceDraft((p) => ({ ...p, title: e.target.value }))}
                      placeholder="e.g. Periodic service (15,000 km)"
                      className="rounded-xl"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label htmlFor="scan-svc-date">Date</Label>
                      <DatePickerField
                        id="scan-svc-date"
                        value={serviceDraft.date}
                        onChange={(iso) => setServiceDraft((p) => ({ ...p, date: iso }))}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="scan-svc-workshop">Workshop</Label>
                      <Input
                        id="scan-svc-workshop"
                        value={serviceDraft.workshop}
                        onChange={(e) => setServiceDraft((p) => ({ ...p, workshop: e.target.value }))}
                        placeholder="Workshop name"
                        className="rounded-xl"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label htmlFor="scan-svc-odo">Odometer (km)</Label>
                      <Input
                        id="scan-svc-odo"
                        type="number"
                        value={serviceDraft.odometerKm}
                        onChange={(e) => setServiceDraft((p) => ({ ...p, odometerKm: e.target.value }))}
                        className="rounded-xl pg-num"
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="scan-svc-amount">Amount ({currency})</Label>
                      <Input
                        id="scan-svc-amount"
                        type="number"
                        value={serviceDraft.amount}
                        onChange={(e) => setServiceDraft((p) => ({ ...p, amount: e.target.value }))}
                        className="rounded-xl pg-num"
                      />
                    </div>
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="scan-svc-items">Items performed</Label>
                    <TagInput
                      id="scan-svc-items"
                      value={serviceDraft.items}
                      onChange={(next) => setServiceDraft((p) => ({ ...p, items: next }))}
                      placeholder="Add item (e.g. Oil change)"
                      suggestions={SERVICE_ITEM_SUGGESTIONS}
                    />
                  </div>
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-secondary/35 px-3.5 py-2.5 text-xs">
                    <input
                      type="checkbox"
                      checked={serviceDraft.resetsInterval}
                      onChange={(e) =>
                        setServiceDraft((p) => ({ ...p, resetsInterval: e.target.checked }))
                      }
                      className="mt-0.5 size-4 rounded border-border accent-[#55692A]"
                    />
                    <span>
                      <span className="block font-medium text-foreground">
                        Counts as periodic service
                      </span>
                      <span className="block text-muted-foreground">
                        Check only for scheduled periodic services. Leave unchecked for top-ups, tyres, bulbs, washes, or minor repairs.
                      </span>
                    </span>
                  </label>
                </>
              )}

              {category === "fuel" && (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label htmlFor="scan-fuel-date">Date</Label>
                      <DatePickerField
                        id="scan-fuel-date"
                        value={fuelDraft.date}
                        onChange={(iso) => setFuelDraft((p) => ({ ...p, date: iso }))}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="scan-fuel-amount">Quantity ({fuelUnit})</Label>
                      <Input
                        id="scan-fuel-amount"
                        type="number"
                        step="0.01"
                        value={fuelDraft.amount}
                        onChange={(e) => setFuelDraft((p) => ({ ...p, amount: e.target.value }))}
                        className="rounded-xl pg-num"
                        required
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label htmlFor="scan-fuel-cost">Cost ({currency})</Label>
                      <Input
                        id="scan-fuel-cost"
                        type="number"
                        step="0.01"
                        value={fuelDraft.cost}
                        onChange={(e) => setFuelDraft((p) => ({ ...p, cost: e.target.value }))}
                        className="rounded-xl pg-num"
                        required
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="scan-fuel-odo">Odometer (km)</Label>
                      <Input
                        id="scan-fuel-odo"
                        type="number"
                        value={fuelDraft.odoKm}
                        onChange={(e) => setFuelDraft((p) => ({ ...p, odoKm: e.target.value }))}
                        className="rounded-xl pg-num"
                        required
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label htmlFor="scan-fuel-full">{isElectric ? "Charge level" : "Tank fill"}</Label>
                      <Select
                        value={fuelDraft.fullTank ? "yes" : "no"}
                        onValueChange={(v) => setFuelDraft((p) => ({ ...p, fullTank: v === "yes" }))}
                      >
                        <SelectTrigger id="scan-fuel-full" className="rounded-xl">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="yes">{isElectric ? "Full charge" : "Full tank"}</SelectItem>
                          <SelectItem value="no">Partial</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="scan-fuel-station">{isElectric ? "Charger" : "Station"}</Label>
                      <Input
                        id="scan-fuel-station"
                        value={fuelDraft.station}
                        onChange={(e) => setFuelDraft((p) => ({ ...p, station: e.target.value }))}
                        placeholder={isElectric ? "Charger name" : "Station name"}
                        className="rounded-xl"
                      />
                    </div>
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="scan-fuel-notes">Notes</Label>
                    <Input
                      id="scan-fuel-notes"
                      value={fuelDraft.notes}
                      onChange={(e) => setFuelDraft((p) => ({ ...p, notes: e.target.value }))}
                      placeholder="Optional note"
                      className="rounded-xl"
                    />
                  </div>
                </>
              )}

              {(category === "insurance" || category === "pollution" || category === "warranty") && (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label htmlFor="scan-doc-label">Label / policy #</Label>
                      <Input
                        id="scan-doc-label"
                        value={docDraft.label}
                        onChange={(e) => setDocDraft((p) => ({ ...p, label: e.target.value }))}
                        placeholder="Policy or certificate #"
                        className="rounded-xl"
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="scan-doc-expiry">Expiry date</Label>
                      <DatePickerField
                        id="scan-doc-expiry"
                        value={docDraft.expiryDate}
                        onChange={(iso) => setDocDraft((p) => ({ ...p, expiryDate: iso }))}
                      />
                    </div>
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="scan-doc-notes">Notes</Label>
                    <Input
                      id="scan-doc-notes"
                      value={docDraft.notes}
                      onChange={(e) => setDocDraft((p) => ({ ...p, notes: e.target.value }))}
                      placeholder="Insurer, coverage, or test center"
                      className="rounded-xl"
                    />
                  </div>
                </>
              )}

              {category === "odometer" && (
                <>
                  <div className="rounded-xl border border-border bg-secondary/40 px-3.5 py-2.5 text-xs text-muted-foreground">
                    Current odometer:{" "}
                    <span className="pg-num font-medium text-foreground">
                      {(activeVehicle?.odoKm ?? 0).toLocaleString("en-IN")} km
                    </span>
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="scan-odo-km">Detected odometer (km)</Label>
                    <Input
                      id="scan-odo-km"
                      type="number"
                      min={1}
                      value={odometerDraft.odoKm}
                      onChange={(e) => setOdometerDraft((p) => ({ ...p, odoKm: e.target.value }))}
                      placeholder="e.g. 15420"
                      className="rounded-xl"
                      required
                    />
                  </div>
                  {odometerDraft.odoKm &&
                    parseInt(odometerDraft.odoKm, 10) > 0 &&
                    parseInt(odometerDraft.odoKm, 10) < (activeVehicle?.odoKm ?? 0) && (
                      <p className="text-xs text-destructive">
                        This reading is lower than your current odometer ({(activeVehicle?.odoKm ?? 0).toLocaleString("en-IN")} km). Double-check before saving.
                      </p>
                    )}
                  {odometerDraft.notes && (
                    <p className="text-xs text-muted-foreground">{odometerDraft.notes}</p>
                  )}
                </>
              )}

              <div className="mt-1 flex items-center gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 rounded-full px-5 text-sm font-medium cursor-pointer"
                  disabled={saveMut.isPending}
                  onClick={() => {
                    resetScanState();
                    onOpenChange(false);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="h-11 flex-1 rounded-full bg-primary text-primary-foreground cursor-pointer"
                  disabled={saveMut.isPending || !activeVehicle}
                >
                  {saveMut.isPending ? (
                    <Loader2 className="mr-2 size-4 animate-spin" />
                  ) : (
                    <Check className="mr-2 size-4" strokeWidth={2} />
                  )}
                  {category === "odometer"
                    ? `Update odometer${activeVehicle ? ` · ${activeVehicle.nickname}` : ""}`
                    : `Save to ${activeVehicle?.nickname ?? "vehicle"}`}
                </Button>
              </div>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
