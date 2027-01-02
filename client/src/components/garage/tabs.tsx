import { useState } from "react";
import { format } from "date-fns";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  FileText,
  Fuel,
  Loader2,
  Pencil,
  Plus,
  ScanLine,
  Sparkles,
  Trash2,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { DatePickerField } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createFuelLog,
  deleteDocument,
  deleteFuelLog,
  deleteServiceRecord,
  updateFuelLog,
  upsertBuildNotes,
} from "@/lib/api";
import type {
  BuildNote,
  FuelLog,
  ServiceRecord,
  Vehicle,
  VehicleDocument,
} from "@shared/schema";
import {
  docTypeLabel,
  DocumentPreviewDialog,
  EditDocumentDialog,
  ServiceFilePreviewDialog,
} from "./dialogs";
import {
  formatShortDateLabel,
  parseToIsoDate,
  SERVICE_LOG_SORT_OPTIONS,
  sortServiceRecords,
  type ServiceLogSortMode,
} from "@shared/service-schedule";

export function formatMoney(n: number, currency = "INR") {
  try {
    return n.toLocaleString(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: n % 1 === 0 ? 0 : 2,
    });
  } catch {
    return `${currency} ${n.toFixed(0)}`;
  }
}

export function km(n: number) {
  return `${n.toLocaleString("en-IN")} km`;
}

export function expiryStatus(expiryDate: string, warningDays = 30) {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const trimmed = expiryDate.trim();
  const expiry = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? new Date(`${trimmed}T00:00:00`)
    : new Date(trimmed);
  const diffDays = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return { label: `Expired ${Math.abs(diffDays)}d ago`, tone: "text-destructive", urgent: true };
  if (diffDays === 0) return { label: "Expires today", tone: "text-destructive", urgent: true };
  if (diffDays <= warningDays) return { label: `${diffDays}d left`, tone: "text-[#9B4E19]", urgent: true };
  return { label: format(expiry, "dd MMM yyyy"), tone: "text-muted-foreground", urgent: false };
}

function EmptyTabState({
  icon,
  illustration,
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
}: {
  icon: React.ReactNode;
  illustration?: string;
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-background py-10 px-6 text-center">
      {illustration ? (
        <img
          src={illustration}
          alt=""
          className="h-36 w-36 object-contain"
        />
      ) : (
        <div className="grid size-12 place-items-center rounded-xl bg-[#EDF1E1] text-[#55692A]">
          {icon}
        </div>
      )}
      <div>
        <div className="rg-title text-base font-semibold text-foreground">{title}</div>
        <p className="mt-1 max-w-xs text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <Button
          className="h-10 rounded-full bg-primary px-5 text-sm text-primary-foreground cursor-pointer"
          onClick={onAction}
        >
          <Plus className="mr-1.5 size-4" strokeWidth={2} />
          {actionLabel}
        </Button>
        {secondaryLabel && onSecondaryAction && (
          <Button
            variant="outline"
            className="h-10 rounded-full px-5 text-sm cursor-pointer"
            onClick={onSecondaryAction}
          >
            <ScanLine className="mr-1.5 size-4 text-[#55692A]" strokeWidth={1.85} />
            {secondaryLabel}
          </Button>
        )}
      </div>
    </div>
  );
}

export function ServiceHistoryTab({
  records,
  vehicleId,
  currency,
  onAdd,
  onEdit,
  onScan,
}: {
  records: ServiceRecord[];
  vehicleId: string;
  currency: string;
  onAdd: () => void;
  onEdit: (record: ServiceRecord) => void;
  onScan?: () => void;
}) {
  const queryClient = useQueryClient();
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [previewRecord, setPreviewRecord] = useState<ServiceRecord | null>(null);
  const [sortMode, setSortMode] = useState<ServiceLogSortMode>("date_desc");
  const sortedRecords = sortServiceRecords(records, sortMode);
  const deleteMut = useMutation({
    mutationFn: (serviceId: string) => deleteServiceRecord(vehicleId, serviceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["serviceRecords", vehicleId] });
      queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      setConfirmId(null);
    },
  });

  if (records.length === 0) {
    return (
      <EmptyTabState
        icon={<Wrench className="size-5" strokeWidth={1.7} />}
        illustration="/illustrations/feature-service.jpg"
        title="No maintenance logs yet"
        description="Record workshop visits, oil changes, and parts to build a clear service story."
        actionLabel="Log maintenance"
        onAction={onAdd}
        secondaryLabel={onScan ? "Scan bill" : undefined}
        onSecondaryAction={onScan}
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="h-9 rounded-full px-4 text-xs font-medium cursor-pointer"
            onClick={onAdd}
          >
            <Plus className="mr-1.5 size-3.5" strokeWidth={2} />
            Log maintenance
          </Button>
          {onScan && (
            <Button
              variant="outline"
              className="h-9 rounded-full px-4 text-xs font-medium cursor-pointer"
              onClick={onScan}
            >
              <ScanLine className="mr-1.5 size-3.5 text-[#55692A]" strokeWidth={1.85} />
              Scan bill
            </Button>
          )}
        </div>
        {records.length > 1 && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Sort by</span>
            <Select
              value={sortMode}
              onValueChange={(v) => setSortMode(v as ServiceLogSortMode)}
            >
              <SelectTrigger className="h-8 w-[140px] rounded-xl text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SERVICE_LOG_SORT_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value} className="text-xs">
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full min-w-[920px] text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-secondary/45 text-xs font-medium text-muted-foreground">
              <th className="w-[104px] whitespace-nowrap px-4 py-3">Date</th>
              <th className="w-[24%] min-w-[200px] px-4 py-3">Service</th>
              <th className="w-[96px] whitespace-nowrap px-3 py-3 text-right">Odometer</th>
              <th className="w-[15%] min-w-[130px] px-3 py-3">Workshop</th>
              <th className="w-[30%] min-w-[240px] px-4 py-3">Items</th>
              <th className="w-[120px] whitespace-nowrap px-3 py-3">Bill</th>
              <th className="w-[92px] whitespace-nowrap px-3 py-3 text-right">Cost</th>
              <th className="w-[72px] px-2.5 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {sortedRecords.map((r) => (
              <tr key={r.id} className="group transition-colors hover:bg-secondary/35">
                <td className="pg-num align-top whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                  {formatShortDateLabel(parseToIsoDate(r.date) ?? r.date)}
                </td>
                <td className="align-top px-4 py-3 font-medium leading-snug text-foreground">
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <span>{r.title}</span>
                    {r.resetsInterval === false && (
                      <span className="inline-flex items-center rounded-full border border-border bg-secondary/60 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                        Misc
                      </span>
                    )}
                  </span>
                </td>
                <td className="pg-num align-top whitespace-nowrap px-3 py-3 text-right text-xs text-muted-foreground">
                  {km(r.odometerKm)}
                </td>
                <td className="align-top px-3 py-3 text-xs leading-snug text-muted-foreground">
                  {r.workshop || "—"}
                </td>
                <td className="align-top px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                  {r.items.length > 0 ? r.items.join(" · ") : "—"}
                </td>
                <td className="align-top px-3 py-3 text-xs whitespace-nowrap">
                  {r.fileUrl ? (
                    <button
                      type="button"
                      title={r.fileName || "View bill"}
                      className="inline-flex max-w-[112px] items-center gap-1 text-[#55692A] underline-offset-2 hover:underline cursor-pointer"
                      onClick={() => setPreviewRecord(r)}
                    >
                      <FileText className="size-3.5 shrink-0" strokeWidth={1.7} />
                      <span className="truncate">{r.fileName || "View"}</span>
                    </button>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
                <td className="pg-num align-top whitespace-nowrap px-3 py-3 text-right text-xs font-medium text-foreground">
                  {r.amount === 0 ? "Free" : formatMoney(r.amount, currency)}
                </td>
                <td className="align-top px-2.5 py-2.5 text-right">
                  {confirmId === r.id ? (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => deleteMut.mutate(r.id)}
                        className="rounded-full bg-destructive px-2 py-0.5 text-[11px] font-medium text-destructive-foreground cursor-pointer"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmId(null)}
                        className="rounded-full p-1 text-muted-foreground hover:bg-secondary cursor-pointer"
                      >
                        <X className="size-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-0.5 opacity-70 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        aria-label="Edit service record"
                        onClick={() => onEdit(r)}
                        className="rounded-full p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
                      >
                        <Pencil className="size-3.5" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete service record"
                        onClick={() => setConfirmId(r.id)}
                        className="rounded-full p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive cursor-pointer"
                      >
                        <Trash2 className="size-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ServiceFilePreviewDialog
        open={!!previewRecord}
        onOpenChange={(o) => {
          if (!o) setPreviewRecord(null);
        }}
        vehicleId={vehicleId}
        record={previewRecord}
      />
    </div>
  );
}

export function DocumentsTab({
  documents,
  vehicleId,
  expiryWindowDays,
  isElectric = false,
  onAdd,
  onScan,
}: {
  documents: VehicleDocument[];
  vehicleId: string;
  expiryWindowDays: number;
  isElectric?: boolean;
  onAdd: () => void;
  onScan?: () => void;
}) {
  const queryClient = useQueryClient();
  const [editingDoc, setEditingDoc] = useState<VehicleDocument | null>(null);
  const [previewDoc, setPreviewDoc] = useState<VehicleDocument | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const deleteMut = useMutation({
    mutationFn: (docId: string) => deleteDocument(vehicleId, docId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documents", vehicleId] });
      queryClient.invalidateQueries({ queryKey: ["allDocuments"] });
      setConfirmId(null);
    },
  });

  if (documents.length === 0) {
    return (
      <EmptyTabState
        icon={<FileText className="size-5" strokeWidth={1.7} />}
        illustration="/illustrations/feature-docs.jpg"
        title="No documents saved"
        description={
          isElectric
            ? "Store insurance policies and warranty certificates with gentle expiry reminders."
            : "Store insurance policies, PUC, and warranty certificates with gentle expiry reminders."
        }
        actionLabel="Add document"
        onAction={onAdd}
        secondaryLabel={onScan ? "Scan document" : undefined}
        onSecondaryAction={onScan}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          className="h-9 rounded-full px-4 text-xs font-medium cursor-pointer"
          onClick={onAdd}
        >
          <Plus className="mr-1.5 size-3.5" strokeWidth={2} />
          Add document
        </Button>
        {onScan && (
          <Button
            variant="outline"
            className="h-9 rounded-full px-4 text-xs font-medium cursor-pointer"
            onClick={onScan}
          >
            <ScanLine className="mr-1.5 size-3.5 text-[#55692A]" strokeWidth={1.85} />
            Scan document
          </Button>
        )}
      </div>
      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-secondary/45 text-xs font-medium text-muted-foreground">
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Label</th>
              <th className="px-4 py-3">Expiry</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">File</th>
              <th className="px-4 py-3">Notes</th>
              <th className="w-24 px-3 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {documents.map((doc) => {
              const status = expiryStatus(doc.expiryDate, expiryWindowDays);
              return (
                <tr key={doc.id} className="group transition-colors hover:bg-secondary/35">
                  <td className="px-4 py-3 font-medium text-foreground">
                    {docTypeLabel(doc.type)}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{doc.label || "—"}</td>
                  <td className="pg-num whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                    {doc.expiryDate}
                  </td>
                  <td className={`pg-num whitespace-nowrap px-4 py-3 text-xs font-medium ${status.tone}`}>
                    {status.label}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {doc.fileUrl ? (
                      <button
                        type="button"
                        className="text-[#55692A] underline-offset-2 hover:underline cursor-pointer"
                        onClick={() => setPreviewDoc(doc)}
                      >
                        {doc.fileName || "View"}
                      </button>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="max-w-[200px] truncate px-4 py-3 text-xs text-muted-foreground">
                    {doc.notes || "—"}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {confirmId === doc.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => deleteMut.mutate(doc.id)}
                          className="rounded-full bg-destructive px-2 py-0.5 text-[11px] font-medium text-destructive-foreground cursor-pointer"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmId(null)}
                          className="rounded-full p-1 text-muted-foreground hover:bg-secondary cursor-pointer"
                        >
                          <X className="size-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-0.5 opacity-70 transition-opacity group-hover:opacity-100">
                        <button
                          type="button"
                          aria-label="Edit document"
                          onClick={() => setEditingDoc(doc)}
                          className="rounded-full p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
                        >
                          <Pencil className="size-3.5" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          aria-label="Delete document"
                          onClick={() => setConfirmId(doc.id)}
                          className="rounded-full p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive cursor-pointer"
                        >
                          <Trash2 className="size-3.5" strokeWidth={1.75} />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editingDoc && (
        <EditDocumentDialog
          open={!!editingDoc}
          onOpenChange={(o) => {
            if (!o) setEditingDoc(null);
          }}
          vehicleId={vehicleId}
          doc={editingDoc}
          isElectric={isElectric}
        />
      )}
      <DocumentPreviewDialog
        open={!!previewDoc}
        onOpenChange={(o) => {
          if (!o) setPreviewDoc(null);
        }}
        vehicleId={vehicleId}
        doc={previewDoc}
      />
    </div>
  );
}

type FuelFormRow = {
  date: string;
  amount: string;
  cost: string;
  odoKm: string;
  fullTank: boolean;
  station: string;
  notes: string;
};

export function FuelTab({
  logs,
  vehicle,
  vehicleId,
  currency,
  onScan,
}: {
  logs: FuelLog[];
  vehicle: Vehicle | undefined;
  vehicleId: string;
  currency: string;
  onScan?: () => void;
}) {
  const queryClient = useQueryClient();
  const ft = vehicle?.fuelType ?? "petrol";
  const isElectric = ft === "electric";
  const unit = isElectric ? "kWh" : "L";
  const effUnit = isElectric ? "km/kWh" : "km/L";
  const [editingId, setEditingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const emptyForm: FuelFormRow = {
    date: format(new Date(), "yyyy-MM-dd"),
    amount: "",
    cost: "",
    odoKm: "",
    fullTank: true,
    station: "",
    notes: "",
  };
  const [form, setForm] = useState<FuelFormRow>(emptyForm);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["fuelLogs", vehicleId] });
    void queryClient.invalidateQueries({ queryKey: ["vehicles"] });
  };
  const createMut = useMutation({
    mutationFn: (data: Parameters<typeof createFuelLog>[1]) => createFuelLog(vehicleId, data),
    onSuccess: () => {
      invalidate();
      setAdding(false);
    },
  });
  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Parameters<typeof updateFuelLog>[2] }) =>
      updateFuelLog(vehicleId, id, data),
    onSuccess: () => {
      invalidate();
      setEditingId(null);
    },
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteFuelLog(vehicleId, id),
    onSuccess: () => {
      invalidate();
      setConfirmId(null);
    },
  });

  const startEdit = (log: FuelLog) => {
    setAdding(false);
    setEditingId(log.id);
    setForm({
      date: log.date,
      amount: log.amount,
      cost: String(log.cost / 100),
      odoKm: String(log.odoKm),
      fullTank: log.fullTank,
      station: log.station ?? "",
      notes: log.notes ?? "",
    });
  };

  const toPayload = () => ({
    date: form.date,
    amount: form.amount,
    cost: Math.round(parseFloat(form.cost) * 100),
    odoKm: parseInt(form.odoKm),
    fullTank: form.fullTank,
    station: form.station || null,
    notes: form.notes || null,
  });

  const sorted = [...logs].sort((a, b) => a.odoKm - b.odoKm);
  let totalCost = 0;
  const efficiencies: { date: string; efficiency: number }[] = [];
  for (let i = 0; i < sorted.length; i++) {
    totalCost += sorted[i].cost;
    if (i > 0 && sorted[i].fullTank) {
      let prevIdx = -1;
      for (let j = i - 1; j >= 0; j--) {
        if (sorted[j].fullTank) {
          prevIdx = j;
          break;
        }
      }
      if (prevIdx >= 0) {
        const distKm = sorted[i].odoKm - sorted[prevIdx].odoKm;
        let segFuel = 0;
        for (let k = prevIdx + 1; k <= i; k++) segFuel += parseFloat(sorted[k].amount);
        if (distKm > 0 && segFuel > 0) {
          efficiencies.push({
            date: sorted[i].date.slice(5),
            efficiency: Number((distKm / segFuel).toFixed(1)),
          });
        }
      }
    }
  }

  const avgEfficiency =
    efficiencies.length > 0
      ? efficiencies.reduce((s, e) => s + e.efficiency, 0) / efficiencies.length
      : null;
  const totalDistKm = sorted.length >= 2 ? sorted[sorted.length - 1].odoKm - sorted[0].odoKm : 0;
  const costPerKm = totalDistKm > 0 ? totalCost / totalDistKm : null;
  const saving = createMut.isPending || updateMut.isPending;

  const formRow = (onSave: () => void) => (
    <tr className="bg-secondary/35">
      <td className="px-3 py-2">
        <DatePickerField
          value={form.date}
          onChange={(iso) => setForm((p) => ({ ...p, date: iso }))}
          compact
          className="min-w-[130px]"
        />
      </td>
      <td className="px-3 py-2">
        <Input type="number" step="0.01" value={form.amount} onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))} placeholder="Qty" className="h-8 rounded-lg text-xs pg-num" />
      </td>
      <td className="px-3 py-2">
        <Input type="number" step="0.01" value={form.cost} onChange={(e) => setForm((p) => ({ ...p, cost: e.target.value }))} placeholder="Cost" className="h-8 rounded-lg text-xs pg-num" />
      </td>
      <td className="px-3 py-2">
        <Input type="number" value={form.odoKm} onChange={(e) => setForm((p) => ({ ...p, odoKm: e.target.value }))} placeholder="Odo (km)" className="h-8 rounded-lg text-xs pg-num" />
      </td>
      <td className="px-3 py-2">
        <Select value={form.fullTank ? "yes" : "no"} onValueChange={(v) => setForm((p) => ({ ...p, fullTank: v === "yes" }))}>
          <SelectTrigger className="h-8 rounded-lg text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="yes">Yes</SelectItem>
            <SelectItem value="no">No</SelectItem>
          </SelectContent>
        </Select>
      </td>
      <td className="px-3 py-2">
        <Input value={form.station} onChange={(e) => setForm((p) => ({ ...p, station: e.target.value }))} placeholder={isElectric ? "Charger / Station" : "Station"} className="h-8 rounded-lg text-xs" />
      </td>
      <td className="px-3 py-2 text-right">
        <div className="inline-flex items-center gap-1">
          <Button
            size="sm"
            className="h-7 rounded-full bg-primary px-3 text-xs text-primary-foreground cursor-pointer"
            disabled={!form.amount || !form.cost || !form.odoKm || saving}
            onClick={onSave}
          >
            {saving ? <Loader2 className="size-3 animate-spin" /> : "Save"}
          </Button>
          <button
            type="button"
            onClick={() => {
              setAdding(false);
              setEditingId(null);
            }}
            className="rounded-full p-1 text-muted-foreground hover:bg-secondary cursor-pointer"
          >
            <X className="size-3.5" />
          </button>
        </div>
      </td>
    </tr>
  );

  if (logs.length === 0 && !adding) {
    return (
      <EmptyTabState
        icon={isElectric ? <Zap className="size-5" strokeWidth={1.7} /> : <Fuel className="size-5" strokeWidth={1.7} />}
        illustration={isElectric ? "/illustrations/feature-charge.jpg" : "/illustrations/feature-fuel.jpg"}
        title={isElectric ? "No charge logs yet" : "No fuel logs yet"}
        description={
          isElectric
            ? "Log charging sessions to track real-world efficiency and running cost."
            : "Log fill-ups to track real-world efficiency and running cost."
        }
        actionLabel={isElectric ? "Add charge log" : "Add fuel log"}
        onAction={() => {
          setEditingId(null);
          setForm(emptyForm);
          setAdding(true);
        }}
        secondaryLabel={onScan ? "Scan receipt" : undefined}
        onSecondaryAction={onScan}
      />
    );
  }

  return (
    <div className="space-y-5">
      {!adding && !editingId && (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="h-9 rounded-full px-4 text-xs font-medium cursor-pointer"
            onClick={() => {
              setEditingId(null);
              setForm(emptyForm);
              setAdding(true);
            }}
          >
            <Plus className="mr-1.5 size-3.5" strokeWidth={2} />
            {isElectric ? "Add charge log" : "Add fuel log"}
          </Button>
          {onScan && (
            <Button
              variant="outline"
              className="h-9 rounded-full px-4 text-xs font-medium cursor-pointer"
              onClick={onScan}
            >
              <ScanLine className="mr-1.5 size-3.5 text-[#55692A]" strokeWidth={1.85} />
              Scan receipt
            </Button>
          )}
        </div>
      )}

      {/* Unboxed inline summary row */}
      <div className="grid grid-cols-3 divide-x divide-border/70 border-b border-border/70 pb-4 sm:pb-5">
        <div className="pr-2 sm:pr-4">
          <div className="text-[11px] text-muted-foreground sm:text-xs">Avg efficiency</div>
          <div className="pg-num mt-1 text-base font-semibold text-foreground sm:text-lg">
            {avgEfficiency ? `${avgEfficiency.toFixed(1)} ${effUnit}` : "—"}
          </div>
        </div>
        <div className="px-2 sm:px-4">
          <div className="text-[11px] text-muted-foreground sm:text-xs">Cost / km</div>
          <div className="pg-num mt-1 text-base font-semibold text-foreground sm:text-lg">
            {costPerKm ? formatMoney(costPerKm / 100, currency) : "—"}
          </div>
        </div>
        <div className="pl-2 sm:pl-4">
          <div className="text-[11px] text-muted-foreground sm:text-xs">
            {isElectric ? "Total charging" : "Total fuel"}
          </div>
          <div className="pg-num mt-1 text-base font-semibold text-foreground sm:text-lg">
            {formatMoney(totalCost / 100, currency)}
          </div>
        </div>
      </div>

      {/* Graceful Recharts efficiency bar chart */}
      {efficiencies.length >= 2 && (
        <div className="rounded-2xl border border-border bg-secondary/25 px-4 pt-4 pb-2">
          <div className="mb-3 text-xs font-medium text-muted-foreground">
            Efficiency trend ({effUnit})
          </div>
          <div className="h-36 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={efficiencies} margin={{ top: 4, right: 8, bottom: 0, left: -24 }}>
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                />
                <Tooltip
                  cursor={{ fill: "hsl(var(--foreground) / 0.04)" }}
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid hsl(var(--border))",
                    backgroundColor: "hsl(var(--popover))",
                    color: "hsl(var(--popover-foreground))",
                    fontSize: 12,
                  }}
                />
                <Bar
                  dataKey="efficiency"
                  fill="hsl(var(--teal))"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={42}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-secondary/45 text-xs font-medium text-muted-foreground">
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3 text-right">{unit}</th>
              <th className="px-4 py-3 text-right">Cost</th>
              <th className="px-4 py-3 text-right">Odometer</th>
              <th className="px-4 py-3">{isElectric ? "Full charge" : "Full"}</th>
              <th className="px-4 py-3">{isElectric ? "Charger" : "Station"}</th>
              <th className="w-24 px-3 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {adding && formRow(() => createMut.mutate(toPayload()))}
            {logs.map((log) =>
              editingId === log.id ? (
                formRow(() => updateMut.mutate({ id: log.id, data: toPayload() }))
              ) : (
                <tr key={log.id} className="group transition-colors hover:bg-secondary/35">
                  <td className="pg-num whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">{log.date}</td>
                  <td className="pg-num whitespace-nowrap px-4 py-3 text-right text-xs text-foreground">
                    {parseFloat(log.amount).toFixed(1)}
                  </td>
                  <td className="pg-num whitespace-nowrap px-4 py-3 text-right text-xs font-medium text-foreground">
                    {formatMoney(log.cost / 100, currency)}
                  </td>
                  <td className="pg-num whitespace-nowrap px-4 py-3 text-right text-xs text-muted-foreground">
                    {log.odoKm.toLocaleString("en-IN")}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {log.fullTank ? "Full" : "Partial"}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{log.station || "—"}</td>
                  <td className="px-3 py-2.5 text-right">
                    {confirmId === log.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => deleteMut.mutate(log.id)}
                          className="rounded-full bg-destructive px-2 py-0.5 text-[11px] font-medium text-destructive-foreground cursor-pointer"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmId(null)}
                          className="rounded-full p-1 text-muted-foreground hover:bg-secondary cursor-pointer"
                        >
                          <X className="size-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-0.5 opacity-70 transition-opacity group-hover:opacity-100">
                        <button
                          type="button"
                          aria-label={isElectric ? "Edit charge log" : "Edit fuel log"}
                          onClick={() => startEdit(log)}
                          className="rounded-full p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
                        >
                          <Pencil className="size-3.5" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          aria-label="Delete fuel log"
                          onClick={() => setConfirmId(log.id)}
                          className="rounded-full p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive cursor-pointer"
                        >
                          <Trash2 className="size-3.5" strokeWidth={1.75} />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

type BuildNoteRow = { key: string; value: string; date: string; cost: string; notes: string };

export function BuildNotesTab({
  notes,
  vehicleId,
  currency,
}: {
  notes: BuildNote[];
  vehicleId: string;
  currency: string;
}) {
  const queryClient = useQueryClient();
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [confirmIdx, setConfirmIdx] = useState<number | null>(null);
  const emptyRow: BuildNoteRow = { key: "", value: "", date: "", cost: "", notes: "" };
  const [editForm, setEditForm] = useState<BuildNoteRow>(emptyRow);

  const toPayload = (rows: BuildNoteRow[]) =>
    rows.map((n) => ({
      key: n.key,
      value: n.value,
      date: n.date || null,
      cost: n.cost ? Math.round(parseFloat(n.cost) * 100) : null,
      notes: n.notes || null,
    }));

  const toRow = (n: BuildNote): BuildNoteRow => ({
    key: n.key,
    value: n.value,
    date: n.date ?? "",
    cost: n.cost ? (n.cost / 100).toString() : "",
    notes: n.notes ?? "",
  });

  const mutation = useMutation({
    mutationFn: (rows: BuildNoteRow[]) => upsertBuildNotes(vehicleId, toPayload(rows)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["buildNotes", vehicleId] });
      setEditingIdx(null);
      setAdding(false);
      setConfirmIdx(null);
    },
  });

  const totalCost = notes.reduce((s, n) => s + (n.cost ?? 0), 0);

  const editRow = (
    <tr className="bg-secondary/35">
      <td className="px-3 py-2">
        <Input value={editForm.key} onChange={(e) => setEditForm((p) => ({ ...p, key: e.target.value }))} placeholder="Part / area" className="h-8 rounded-lg text-xs" />
      </td>
      <td className="px-3 py-2">
        <Input value={editForm.value} onChange={(e) => setEditForm((p) => ({ ...p, value: e.target.value }))} placeholder="Spec or brand" className="h-8 rounded-lg text-xs" />
      </td>
      <td className="px-3 py-2">
        <DatePickerField
          value={editForm.date}
          onChange={(iso) => setEditForm((p) => ({ ...p, date: iso }))}
          compact
          clearable
          placeholder="Optional"
          className="min-w-[135px]"
        />
      </td>
      <td className="px-3 py-2">
        <Input type="number" step="0.01" value={editForm.cost} onChange={(e) => setEditForm((p) => ({ ...p, cost: e.target.value }))} placeholder="0.00" className="h-8 rounded-lg text-xs pg-num" />
      </td>
      <td className="px-3 py-2">
        <Input value={editForm.notes} onChange={(e) => setEditForm((p) => ({ ...p, notes: e.target.value }))} placeholder="Notes" className="h-8 rounded-lg text-xs" />
      </td>
      <td className="px-3 py-2 text-right">
        <div className="inline-flex items-center gap-1">
          <Button
            size="sm"
            className="h-7 rounded-full bg-primary px-3 text-xs text-primary-foreground cursor-pointer"
            disabled={!editForm.key.trim() || mutation.isPending}
            onClick={() => {
              const rows = notes.map(toRow);
              if (adding) mutation.mutate([...rows, editForm]);
              else if (editingIdx !== null) {
                rows[editingIdx] = editForm;
                mutation.mutate(rows);
              }
            }}
          >
            {mutation.isPending ? <Loader2 className="size-3 animate-spin" /> : "Save"}
          </Button>
          <button
            type="button"
            onClick={() => {
              setEditingIdx(null);
              setAdding(false);
            }}
            className="rounded-full p-1 text-muted-foreground hover:bg-secondary cursor-pointer"
          >
            <X className="size-3.5" />
          </button>
        </div>
      </td>
    </tr>
  );

  if (notes.length === 0 && !adding) {
    return (
      <EmptyTabState
        icon={<Sparkles className="size-5" strokeWidth={1.7} />}
        illustration="/illustrations/feature-build.jpg"
        title="No build notes yet"
        description="Catalog tyres, exhausts, lights, and thoughtful upgrades with costs and dates."
        actionLabel="Add build note"
        onAction={() => {
          setEditingIdx(null);
          setEditForm(emptyRow);
          setAdding(true);
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!adding && editingIdx === null ? (
          <Button
            variant="outline"
            className="h-9 rounded-full px-4 text-xs font-medium cursor-pointer"
            onClick={() => {
              setEditingIdx(null);
              setEditForm(emptyRow);
              setAdding(true);
            }}
          >
            <Plus className="mr-1.5 size-3.5" strokeWidth={2} />
            Add build note
          </Button>
        ) : (
          <div />
        )}
        {totalCost > 0 && (
          <div className="text-sm text-muted-foreground">
            Total invested in build:{" "}
            <span className="pg-num font-semibold text-foreground">
              {formatMoney(totalCost / 100, currency)}
            </span>
          </div>
        )}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-secondary/45 text-xs font-medium text-muted-foreground">
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Details</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3 text-right">Cost</th>
              <th className="px-4 py-3">Notes</th>
              <th className="w-24 px-3 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {adding && editRow}
            {notes.map((note, i) =>
              editingIdx === i ? (
                editRow
              ) : (
                <tr key={note.id} className="group transition-colors hover:bg-secondary/35">
                  <td className="px-4 py-3 text-xs font-medium text-muted-foreground">{note.key}</td>
                  <td className="px-4 py-3 font-medium text-foreground">{note.value}</td>
                  <td className="pg-num whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                    {note.date || "—"}
                  </td>
                  <td className="pg-num whitespace-nowrap px-4 py-3 text-right text-xs font-medium text-foreground">
                    {note.cost ? formatMoney(note.cost / 100, currency) : "—"}
                  </td>
                  <td className="max-w-[200px] truncate px-4 py-3 text-xs text-muted-foreground">
                    {note.notes || "—"}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {confirmIdx === i ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => mutation.mutate(notes.filter((_, idx) => idx !== i).map(toRow))}
                          className="rounded-full bg-destructive px-2 py-0.5 text-[11px] font-medium text-destructive-foreground cursor-pointer"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmIdx(null)}
                          className="rounded-full p-1 text-muted-foreground hover:bg-secondary cursor-pointer"
                        >
                          <X className="size-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-0.5 opacity-70 transition-opacity group-hover:opacity-100">
                        <button
                          type="button"
                          aria-label="Edit build note"
                          onClick={() => {
                            setAdding(false);
                            setEditingIdx(i);
                            setEditForm(toRow(note));
                          }}
                          className="rounded-full p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
                        >
                          <Pencil className="size-3.5" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          aria-label="Delete build note"
                          onClick={() => setConfirmIdx(i)}
                          className="rounded-full p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive cursor-pointer"
                        >
                          <Trash2 className="size-3.5" strokeWidth={1.75} />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
