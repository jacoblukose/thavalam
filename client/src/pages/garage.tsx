import { useMemo, useState } from "react";
import { Link } from "wouter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Bike,
  Car,
  Loader2,
  Pencil,
  Plus,
  ScanLine,
  Search,
  Share2,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GoogleIcon } from "@/components/auth-modal";
import { ThemedIllustration } from "@/components/themed-illustration";
import { ThemeToggle } from "@/components/theme-toggle";
import { SiteHeader } from "@/components/site-header";
import {
  deleteVehicle,
  fetchAllDocuments,
  fetchBuildNotes,
  fetchCurrentUser,
  fetchDocuments,
  fetchFuelLogs,
  fetchServiceRecords,
  fetchVehicles,
} from "@/lib/api";
import type { ServiceRecord, Vehicle } from "@shared/schema";
import {
  AddDocumentDialog,
  AddMaintenanceDialog,
  AddVehicleDialog,
  docTypeLabel,
  EditMaintenanceDialog,
  EditVehicleDialog,
  ShareVehicleDialog,
} from "@/components/garage/dialogs";
import { ScanReceiptDialog } from "@/components/garage/scan-dialog";
import { PendingBillsBanner } from "@/components/garage/pending-bills-banner";
import type { ParseCategory } from "@/lib/receipt-scan";
import {
  BuildNotesTab,
  DocumentsTab,
  expiryStatus,
  formatMoney,
  FuelTab,
  km,
  ServiceHistoryTab,
} from "@/components/garage/tabs";
import { ServiceScheduleTab } from "@/components/garage/schedule-tab";
import { buildServiceSchedule } from "@shared/service-schedule";

const EXPIRY_WINDOW_OPTIONS = [7, 14, 30, 60, 90] as const;
const EXPIRY_WINDOW_STORAGE_KEY = "pocket_garage_expiry_window_days";

function loadStoredExpiryWindow(): number {
  try {
    const raw = Number(window.localStorage.getItem(EXPIRY_WINDOW_STORAGE_KEY));
    return (EXPIRY_WINDOW_OPTIONS as readonly number[]).includes(raw) ? raw : 30;
  } catch {
    return 30;
  }
}

function VehicleIcon({ tags, className = "size-4" }: { tags: string[]; className?: string }) {
  const isCar = tags.some((t) => {
    const lower = t.toLowerCase();
    return lower === "car" || lower === "hatchback" || lower === "sedan" || lower === "suv";
  });
  return isCar ? (
    <Car className={className} strokeWidth={1.7} />
  ) : (
    <Bike className={className} strokeWidth={1.7} />
  );
}

export default function Garage() {
  const [activeId, setActiveId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("vehicle");
  });
  const [defaultTab] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("tab") || "history";
  });
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [scanDialog, setScanDialog] = useState<{ open: boolean; category: ParseCategory }>({
    open: false,
    category: "service",
  });
  const [search, setSearch] = useState("");
  const [showAddVehicle, setShowAddVehicle] = useState(false);
  const [showEditVehicle, setShowEditVehicle] = useState(false);
  const [showAddMaintenance, setShowAddMaintenance] = useState(false);
  const [editingRecord, setEditingRecord] = useState<ServiceRecord | null>(null);
  const [showAddDocument, setShowAddDocument] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [confirmDeleteVehicle, setConfirmDeleteVehicle] = useState(false);
  const [expiryWindowDays, setExpiryWindowDays] = useState<number>(() => loadStoredExpiryWindow());

  const queryClient = useQueryClient();

  const updateExpiryWindow = (days: number) => {
    setExpiryWindowDays(days);
    try {
      window.localStorage.setItem(EXPIRY_WINDOW_STORAGE_KEY, String(days));
    } catch {
      // ignore storage errors
    }
  };

  const { data: user, isLoading: userLoading } = useQuery({
    queryKey: ["currentUser"],
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const currency = user?.currency || "INR";

  const { data: allVehicles = [], isLoading, isError } = useQuery({
    queryKey: ["vehicles"],
    queryFn: fetchVehicles,
    enabled: !!user,
  });

  const vehicles = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allVehicles;
    return allVehicles.filter(
      (v) =>
        v.nickname.toLowerCase().includes(q) ||
        v.model.toLowerCase().includes(q) ||
        v.location.toLowerCase().includes(q) ||
        v.tags.join(" ").toLowerCase().includes(q),
    );
  }, [search, allVehicles]);

  const currentActiveId = activeId ?? allVehicles[0]?.id ?? null;
  const activeVehicle = allVehicles.find((v) => v.id === currentActiveId);

  const { data: serviceRecords = [] } = useQuery({
    queryKey: ["serviceRecords", currentActiveId],
    queryFn: () => fetchServiceRecords(currentActiveId!),
    enabled: !!currentActiveId,
  });

  const { data: buildNotes = [] } = useQuery({
    queryKey: ["buildNotes", currentActiveId],
    queryFn: () => fetchBuildNotes(currentActiveId!),
    enabled: !!currentActiveId,
  });

  const { data: documents = [] } = useQuery({
    queryKey: ["documents", currentActiveId],
    queryFn: () => fetchDocuments(currentActiveId!),
    enabled: !!currentActiveId,
  });

  const { data: allDocs = [] } = useQuery({
    queryKey: ["allDocuments"],
    queryFn: fetchAllDocuments,
    enabled: !!user,
  });

  const urgentDocsByVehicle = useMemo(() => {
    const map = new Map<string, number>();
    for (const doc of allDocs) {
      if (expiryStatus(doc.expiryDate, expiryWindowDays).urgent) {
        map.set(doc.vehicleId, (map.get(doc.vehicleId) ?? 0) + 1);
      }
    }
    return map;
  }, [allDocs, expiryWindowDays]);

  const { data: fuelLogsList = [] } = useQuery({
    queryKey: ["fuelLogs", currentActiveId],
    queryFn: () => fetchFuelLogs(currentActiveId!),
    enabled: !!currentActiveId,
  });

  const deleteMutation = useMutation({
    mutationFn: deleteVehicle,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      setActiveId(null);
      setConfirmDeleteVehicle(false);
    },
  });

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
      <SiteHeader />

      <main className="mx-auto w-full flex-1 px-5 py-6 sm:px-8 sm:py-7">
        <div className="mx-auto w-full max-w-7xl">

        {/* Body states */}
        {userLoading || (user && isLoading) ? (
          <div className="flex items-center justify-center gap-2.5 py-24 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading your garage...
          </div>
        ) : !user ? (
          <section className="mx-auto flex max-w-md flex-col items-center py-20 text-center sm:py-28">
            <h1 className="rg-title text-[28px] leading-[1.12] font-medium tracking-tight text-[#473C33] sm:text-[32px]">
              Step inside your garage
            </h1>
            <p className="mt-2.5 max-w-sm text-[14.5px] leading-relaxed text-[#695C50]">
              Service history, fuel logs, and renewal alerts — all in one calm place.
            </p>
            <a href="/api/auth/google?returnTo=/garage" className="mt-7 w-full max-w-[260px]">
              <Button className="h-11 w-full justify-center gap-2.5 rounded-lg bg-[#FEC868] text-[13.5px] font-medium text-[#473C33] shadow-none transition-colors hover:bg-[#f5bd58] cursor-pointer">
                <span className="grid size-5 place-items-center rounded-full bg-white">
                  <GoogleIcon className="size-3.5" />
                </span>
                Continue with Google
              </Button>
            </a>
            <p className="mt-5 text-[12px] text-[#695C50]">
              Workshop or dealer?{" "}
              <Link
                href="/partners"
                className="font-medium text-[#55692A] underline underline-offset-4 hover:text-[#473C33]"
              >
                Partner sign in
              </Link>
            </p>
          </section>
        ) : isError ? (
          <div className="py-20 text-center text-sm text-destructive">
            Could not load vehicles. Please refresh the page.
          </div>
        ) : allVehicles.length === 0 ? (
          <div className="mx-auto mt-10 flex max-w-md flex-col items-center text-center">
            <img
              src="/illustrations/empty-garage.jpg"
              alt=""
              className="h-44 w-44 object-contain"
            />
            <h2 className="rg-title mt-4 text-2xl font-medium">This bay is waiting</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Add your first motorcycle or car to start tracking services, fuel stops, and renewals.
            </p>
            <Button
              className="mt-6 h-11 rounded-full bg-primary px-7 text-sm font-semibold text-primary-foreground cursor-pointer"
              onClick={() => setShowAddVehicle(true)}
            >
              <Plus className="mr-2 size-4" strokeWidth={2} />
              Add your first vehicle
            </Button>
          </div>
        ) : (
          <div className="space-y-5 sm:space-y-6">
            {/* Top vehicle switcher */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className="relative w-44 sm:w-52">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                      strokeWidth={1.75}
                    />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Filter rides..."
                      className="h-8 rounded-full border-border bg-card pl-8 pr-3 text-xs"
                    />
                  </div>

                  <Select
                    value={String(expiryWindowDays)}
                    onValueChange={(val) => updateExpiryWindow(Number(val))}
                  >
                    <SelectTrigger
                      aria-label="Alert window"
                      className="h-8 w-auto shrink-0 gap-1.5 rounded-full border-border bg-card px-3 text-xs font-medium pg-num"
                    >
                      <span className="whitespace-nowrap">Due ≤{expiryWindowDays}d</span>
                    </SelectTrigger>
                    <SelectContent>
                      {EXPIRY_WINDOW_OPTIONS.map((days) => (
                        <SelectItem key={days} value={String(days)}>
                          Due ≤{days}d
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="outline"
                    className="h-8 rounded-md border-border bg-card px-3 text-xs font-medium text-foreground shadow-none hover:bg-secondary whitespace-nowrap shrink-0 cursor-pointer"
                    onClick={() => setScanDialog({ open: true, category: "service" })}
                  >
                    <ScanLine className="mr-1.5 size-3.5" strokeWidth={1.5} />
                    Scan receipt
                  </Button>
                  <Button
                    className="h-8 rounded-md bg-[#FEC868] px-3.5 text-xs font-medium text-[#473C33] shadow-none hover:bg-[#fbd180] whitespace-nowrap shrink-0 cursor-pointer"
                    onClick={() => setShowAddVehicle(true)}
                  >
                    <Plus className="mr-1.5 size-3.5" strokeWidth={1.75} />
                    Add vehicle
                  </Button>
                </div>
              </div>

              <div className="flex w-full items-center gap-2.5 overflow-x-auto pb-1">
                {vehicles.length === 0 ? (
                  <p className="px-2 py-2.5 text-xs text-muted-foreground">No matching vehicles.</p>
                ) : (
                  vehicles.map((v) => {
                    const active = v.id === currentActiveId;
                    const urgentDocCount = urgentDocsByVehicle.get(v.id) ?? 0;
                    const vSched = buildServiceSchedule(v);
                    const hasAlert = urgentDocCount > 0 || vSched.summary.isOverdue;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          setActiveId(v.id);
                          setConfirmDeleteVehicle(false);
                        }}
                        className={`group flex min-w-[200px] max-w-[260px] shrink-0 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all duration-150 cursor-pointer ${
                          hasAlert
                            ? active
                              ? "border-[rgba(210,48,38,0.65)] bg-[rgba(210,48,38,0.10)] text-foreground shadow-sm"
                              : "border-[rgba(210,48,38,0.40)] bg-[rgba(210,48,38,0.06)] text-foreground hover:bg-[rgba(210,48,38,0.10)]"
                            : active
                              ? "border-primary/50 bg-card text-foreground shadow-sm"
                              : "border-border/70 bg-transparent text-muted-foreground hover:border-border hover:bg-card/60 hover:text-foreground"
                        }`}
                      >
                        <div
                          className={`grid size-9 shrink-0 place-items-center rounded-lg transition-colors ${
                            hasAlert
                              ? "bg-[rgba(210,48,38,0.14)] text-[#A9261E]"
                              : active
                                ? "bg-[#EDF1E1] text-[#55692A]"
                                : "bg-secondary text-muted-foreground group-hover:text-foreground"
                          }`}
                        >
                          <VehicleIcon tags={v.tags} className="size-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-semibold text-foreground">
                              {v.nickname}
                            </span>
                            {hasAlert && (
                              <span className="shrink-0 rounded-full border border-[rgba(210,48,38,0.35)] bg-[rgba(210,48,38,0.12)] px-1.5 py-0.5 text-[10px] font-medium leading-none text-[#A9261E]">
                                {urgentDocCount > 0 ? `${urgentDocCount} due` : "Overdue"}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                            <span className="truncate">{v.year}</span>
                            <span aria-hidden="true">·</span>
                            <span className="pg-num whitespace-nowrap">{km(v.odoKm)}</span>
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Active Vehicle Detail */}
            {activeVehicle && (
              <motion.section
                key={activeVehicle.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="min-w-0 rounded-xl border border-border bg-background p-4 sm:p-8"
              >
                {/* Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                      <span className="capitalize font-medium text-foreground">
                        {activeVehicle.status === "sold" ? "Sold" : "Owned"}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="pg-num">{activeVehicle.year}</span>
                      {activeVehicle.location && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{activeVehicle.location}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{activeVehicle.fuelType}</span>
                    </div>
                    <h2 className="rg-title mt-1.5 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                      {activeVehicle.nickname}
                    </h2>
                    <p className="mt-0.5 text-sm text-muted-foreground">{activeVehicle.model}</p>
                    {(activeVehicle.registrationNumber || activeVehicle.vin) && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        {activeVehicle.registrationNumber && (
                          <span
                            className="inline-flex items-center gap-1.5 rounded-md border border-[#E4DDD0] bg-[#F1ECE2] px-2.5 py-1 text-[12px] text-[#473C33]"
                            title="Registration number"
                          >
                            <span className="font-sans text-[11px] font-medium text-[#695C50]">
                              Reg no:
                            </span>
                            <span className="font-mono font-medium tracking-[0.04em]">
                              {activeVehicle.registrationNumber}
                            </span>
                          </span>
                        )}
                        {activeVehicle.vin && (
                          <span
                            className="inline-flex items-center gap-1.5 rounded-md border border-[#E4DDD0] bg-[#F1ECE2] px-2.5 py-1 text-[12px] text-[#473C33]"
                            title="Vehicle Identification Number (VIN / Chassis No.)"
                          >
                            <span className="font-sans text-[11px] font-medium text-[#695C50]">
                              VIN:
                            </span>
                            <span className="font-mono font-medium tracking-[0.04em] select-all">
                              {activeVehicle.vin}
                            </span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {activeVehicle.userId === user.id && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Edit vehicle"
                        className="size-9 rounded-full border border-border/80 hover:bg-secondary cursor-pointer"
                        onClick={() => setShowEditVehicle(true)}
                      >
                        <Pencil className="size-4" strokeWidth={1.75} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Share vehicle"
                        className="size-9 rounded-full border border-border/80 hover:bg-secondary cursor-pointer"
                        onClick={() => setShowShare(true)}
                      >
                        <Share2 className="size-4" strokeWidth={1.75} />
                      </Button>
                      {confirmDeleteVehicle ? (
                        <div className="flex items-center gap-1 pl-1">
                          <Button
                            variant="destructive"
                            size="sm"
                            className="h-8 rounded-full px-3 text-xs cursor-pointer"
                            onClick={() => deleteMutation.mutate(activeVehicle.id)}
                          >
                            Delete
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 rounded-full px-2 text-xs cursor-pointer"
                            onClick={() => setConfirmDeleteVehicle(false)}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Delete vehicle"
                          className="size-9 rounded-full border border-border/80 text-destructive hover:bg-destructive/10 hover:text-destructive cursor-pointer"
                          onClick={() => setConfirmDeleteVehicle(true)}
                        >
                          <Trash2 className="size-4" strokeWidth={1.75} />
                        </Button>
                      )}
                    </div>
                  )}
                </div>

                {/* Single-level hairline metric strip */}
                {(() => {
                  const schedule = buildServiceSchedule(activeVehicle, serviceRecords);
                  const sp = schedule.summary;
                  const overdue = sp.isOverdue;
                  const nearestDoc =
                    documents.length > 0
                      ? documents.reduce((a, b) =>
                          new Date(a.expiryDate) < new Date(b.expiryDate) ? a : b,
                        )
                      : null;
                  const docStatus = nearestDoc
                    ? expiryStatus(nearestDoc.expiryDate, expiryWindowDays)
                    : null;
                  const historyCost = serviceRecords.reduce((s, r) => s + r.amount, 0);
                  const fuelCost = fuelLogsList.reduce((s, l) => s + l.cost, 0) / 100;
                  const buildCost = buildNotes.reduce((s, n) => s + (n.cost ?? 0), 0) / 100;
                  const totalCost = historyCost + fuelCost + buildCost;
                  const totalEntries =
                    serviceRecords.length +
                    fuelLogsList.length +
                    buildNotes.filter((n) => n.cost).length;

                  return (
                    <>
                      <div className="mt-6 grid divide-y divide-border/70 border-y border-border/70 sm:mt-7 sm:grid-cols-4 sm:divide-x sm:divide-y-0 sm:py-6">
                        <div className="py-4 sm:py-0 sm:pr-5">
                          <div className="text-xs font-medium text-muted-foreground">
                            Odometer
                          </div>
                          <div className="pg-num mt-1.5 text-lg font-medium text-foreground">
                            {km(activeVehicle.odoKm)}
                          </div>
                          <div className="mt-1 text-xs text-muted-foreground">
                            Current reading
                          </div>
                        </div>

                        <div className="py-4 sm:px-5 sm:py-0">
                          <div className="text-xs font-medium text-muted-foreground">
                            Next service
                          </div>
                          {schedule.needsPurchaseDate ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setActiveTab("schedule")}
                                className="mt-1.5 text-left text-base font-semibold text-[#55692A] underline-offset-4 hover:underline cursor-pointer"
                              >
                                Set reg. date
                              </button>
                              <div className="mt-1 text-xs text-muted-foreground">
                                Add purchase date to unlock schedule
                              </div>
                            </>
                          ) : schedule.needsLastService ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setActiveTab("services")}
                                className="mt-1.5 text-left text-base font-semibold text-[#55692A] underline-offset-4 hover:underline cursor-pointer"
                              >
                                Log last service
                              </button>
                              <div className="mt-1 text-xs text-muted-foreground">
                                Add a service log or mark a milestone done
                              </div>
                            </>
                          ) : (
                            <>
                              <div
                                className={`pg-num mt-1.5 text-lg font-medium ${
                                  overdue ? "text-destructive" : "text-foreground"
                                }`}
                              >
                                {overdue ? "Overdue" : km(sp.targetKm)}
                              </div>
                              <div className="pg-num mt-1 text-xs text-muted-foreground">
                                Due at {km(sp.targetKm)}
                                {sp.dueDate ? ` or ${sp.dueDate}` : ""}
                                {sp.daysUntilDue !== null
                                  ? ` (${sp.daysUntilDue > 0 ? `${sp.daysUntilDue}d left` : sp.daysUntilDue === 0 ? "today" : `${Math.abs(sp.daysUntilDue)}d overdue`})`
                                  : ""}
                              </div>
                            </>
                          )}
                        </div>

                        <div className="py-4 sm:px-5 sm:py-0">
                          <div className="text-xs font-medium text-muted-foreground">
                            Nearest renewal
                          </div>
                          {nearestDoc && docStatus ? (
                            <>
                              <div className="mt-1.5 text-lg font-medium text-foreground">
                                {docTypeLabel(nearestDoc.type)}
                              </div>
                              <div className={`pg-num mt-1 text-xs font-medium ${docStatus.tone}`}>
                                {docStatus.label}
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="mt-1.5 text-lg font-medium text-muted-foreground">
                                None
                              </div>
                              <div className="mt-1 text-xs text-muted-foreground">
                                {activeVehicle.fuelType === "electric"
                                  ? "Add insurance or warranty"
                                  : "Add insurance, PUC, or warranty"}
                              </div>
                            </>
                          )}
                        </div>

                        <div className="py-4 sm:py-0 sm:pl-5">
                          <div className="text-xs font-medium text-muted-foreground">
                            Total spend
                          </div>
                          <div className="pg-num mt-1.5 text-lg font-medium text-foreground">
                            {totalCost > 0 ? formatMoney(totalCost, currency) : "—"}
                          </div>
                          <div className="pg-num mt-1 text-xs text-muted-foreground">
                            {totalEntries} {totalEntries === 1 ? "entry" : "entries"} logged
                          </div>
                        </div>
                      </div>

                      {/* Service interval progress bar */}
                      {!schedule.needsPurchaseDate && !schedule.needsLastService && (
                        <div className="mt-5">
                          <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
                            <span>Service interval progress</span>
                            <span className="pg-num">
                              {Math.round(schedule.progressPct)}%
                              {schedule.progressDriver === "time" && schedule.summary.daysUntilDue !== null
                                ? schedule.summary.daysUntilDue >= 0
                                  ? ` · time (${schedule.summary.daysUntilDue}d left)`
                                  : ` · time (${Math.abs(schedule.summary.daysUntilDue)}d overdue)`
                                : schedule.progressDriver === "km"
                                  ? schedule.summary.remainingKm >= 0
                                    ? ` · distance (${schedule.summary.remainingKm.toLocaleString("en-IN")} km left)`
                                    : ` · distance (${Math.abs(schedule.summary.remainingKm).toLocaleString("en-IN")} km overdue)`
                                  : ""}
                            </span>
                          </div>
                          <Progress
                            value={schedule.progressPct}
                            className={`h-2 bg-secondary ${
                              schedule.summary.tone === "danger"
                                ? "[&>div]:bg-[#A9261E]"
                                : schedule.summary.tone === "warning"
                                  ? "[&>div]:bg-[#FDA769]"
                                  : "[&>div]:bg-[#ABC270]"
                            }`}
                          />
                        </div>
                      )}
                    </>
                  );
                })()}

                {/* Pending partner bills indicator (plate match, locked behind Invoice #) */}
                <PendingBillsBanner vehicle={activeVehicle} />

                {/* Clean Underline Tabs */}
                <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-7 min-w-0 w-full sm:mt-8">
                  <TabsList className="h-auto w-full justify-start gap-5 rounded-none border-b border-border/70 bg-transparent p-0 overflow-x-auto sm:gap-6">
                    <TabsTrigger
                      value="history"
                      className="rounded-none border-b-2 border-transparent px-0 pb-3 pt-1 text-sm font-medium text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Service logs
                    </TabsTrigger>
                    <TabsTrigger
                      value="schedule"
                      className="rounded-none border-b-2 border-transparent px-0 pb-3 pt-1 text-sm font-medium text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Schedule
                    </TabsTrigger>
                    <TabsTrigger
                      value="documents"
                      className="rounded-none border-b-2 border-transparent px-0 pb-3 pt-1 text-sm font-medium text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Documents
                    </TabsTrigger>
                    <TabsTrigger
                      value="fuel"
                      className="rounded-none border-b-2 border-transparent px-0 pb-3 pt-1 text-sm font-medium text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {activeVehicle.fuelType === "electric" ? "Charge log" : "Fuel log"}
                    </TabsTrigger>
                    <TabsTrigger
                      value="build"
                      className="rounded-none border-b-2 border-transparent px-0 pb-3 pt-1 text-sm font-medium text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Build notes
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="history" className="mt-6">
                    <ServiceHistoryTab
                      records={serviceRecords}
                      vehicleId={currentActiveId!}
                      currency={currency}
                      onAdd={() => setShowAddMaintenance(true)}
                      onEdit={setEditingRecord}
                      onScan={() => setScanDialog({ open: true, category: "service" })}
                    />
                  </TabsContent>

                  <TabsContent value="schedule" className="mt-6">
                    <ServiceScheduleTab
                      vehicle={activeVehicle}
                      records={serviceRecords}
                      isOwner={activeVehicle.userId === user?.id}
                    />
                  </TabsContent>

                  <TabsContent value="documents" className="mt-6">
                    <DocumentsTab
                      documents={documents}
                      vehicleId={currentActiveId!}
                      expiryWindowDays={expiryWindowDays}
                      isElectric={activeVehicle.fuelType === "electric"}
                      onAdd={() => setShowAddDocument(true)}
                      onScan={() => setScanDialog({ open: true, category: "insurance" })}
                    />
                  </TabsContent>

                  <TabsContent value="fuel" className="mt-6">
                    <FuelTab
                      logs={fuelLogsList}
                      vehicle={activeVehicle}
                      vehicleId={currentActiveId!}
                      currency={currency}
                      onScan={() => setScanDialog({ open: true, category: "fuel" })}
                    />
                  </TabsContent>

                  <TabsContent value="build" className="mt-6">
                    <BuildNotesTab
                      notes={buildNotes}
                      vehicleId={currentActiveId!}
                      currency={currency}
                    />
                  </TabsContent>
                </Tabs>
              </motion.section>
            )}
          </div>
        )}
        </div>
      </main>

      <AddVehicleDialog open={showAddVehicle} onOpenChange={setShowAddVehicle} />
      {user && allVehicles.length > 0 && currentActiveId && (
        <ScanReceiptDialog
          open={scanDialog.open}
          onOpenChange={(open) => setScanDialog((prev) => ({ ...prev, open }))}
          vehicles={allVehicles}
          defaultVehicleId={currentActiveId}
          defaultCategory={scanDialog.category}
          currency={currency}
          onSaved={(savedVehicleId, tab) => {
            setActiveId(savedVehicleId);
            setActiveTab(tab);
          }}
        />
      )}
      {currentActiveId && (
        <>
          <AddMaintenanceDialog
            open={showAddMaintenance}
            onOpenChange={setShowAddMaintenance}
            vehicleId={currentActiveId}
            currency={currency}
          />
          {editingRecord && (
            <EditMaintenanceDialog
              open={!!editingRecord}
              onOpenChange={(o) => {
                if (!o) setEditingRecord(null);
              }}
              vehicleId={currentActiveId}
              record={editingRecord}
            />
          )}
          <AddDocumentDialog
            open={showAddDocument}
            onOpenChange={setShowAddDocument}
            vehicleId={currentActiveId}
            isElectric={activeVehicle?.fuelType === "electric"}
          />
          {activeVehicle && (
            <>
              <EditVehicleDialog
                open={showEditVehicle}
                onOpenChange={setShowEditVehicle}
                vehicle={activeVehicle}
              />
              <ShareVehicleDialog
                open={showShare}
                onOpenChange={setShowShare}
                vehicleId={currentActiveId}
                vehicleName={activeVehicle.nickname}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
