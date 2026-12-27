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
import { Logo } from "@/components/logo";
import { ThemedIllustration } from "@/components/themed-illustration";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationBell } from "@/components/notification-bell";
import { UserMenu } from "@/components/user-menu";
import {
  deleteVehicle,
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

function serviceProgress(v: Vehicle) {
  const nextKm = v.lastServiceKm + v.serviceIntervalKm;
  const span = Math.max(1, v.serviceIntervalKm);
  const done = v.odoKm - v.lastServiceKm;
  const pct = Math.min(1, Math.max(0, done / span)) * 100;
  const remainingKm = Math.max(0, nextKm - v.odoKm);

  let nextDate: string | null = null;
  let remainingDays: number | null = null;
  if (v.lastServiceDate && v.serviceIntervalMonths > 0) {
    const last = new Date(v.lastServiceDate);
    const next = new Date(last);
    next.setMonth(next.getMonth() + v.serviceIntervalMonths);
    nextDate = next.toISOString().split("T")[0];
    remainingDays = Math.ceil((next.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  }

  return { pct, remainingKm, nextKm, nextDate, remainingDays };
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

  const totalDistance = allVehicles.reduce((sum, v) => sum + v.odoKm, 0);
  const nearestInterval =
    allVehicles.length > 0
      ? Math.min(...allVehicles.map((v) => Math.max(0, v.nextServiceKm - v.odoKm)))
      : 0;

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      {/* Full-bleed Sage Header Band */}
      <div className="pg-sage-band pb-10">
        <header className="sticky top-0 z-40 border-b border-white/20 bg-[#5F7536]/95 backdrop-blur-md">
          <div className="mx-auto flex h-15 max-w-6xl items-center justify-between gap-8 px-5 sm:px-8">
            <Link href="/" className="flex items-center gap-2.5 text-white whitespace-nowrap shrink-0 cursor-pointer">
              <Logo className="size-5 text-white" />
              <span className="rg-title text-[15px] font-medium tracking-tight">Pocket Garage</span>
            </Link>

            <nav className="hidden md:flex items-center gap-7 text-[13px] font-normal text-[#E9EEDB]">
              <Link href="/" className="whitespace-nowrap shrink-0 transition-colors hover:text-white">
                Home
              </Link>
              <Link href="/garage" className="relative py-4 text-white font-medium whitespace-nowrap shrink-0">
                Garage
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#FEC868]" />
              </Link>
              <Link href="/mobile" className="whitespace-nowrap shrink-0 transition-colors hover:text-white">
                Mobile app
              </Link>
              <Link href="/profile" className="whitespace-nowrap shrink-0 transition-colors hover:text-white">
                Profile
              </Link>
            </nav>

            <div className="flex items-center gap-2.5 shrink-0">
              {user && (
                <div className="text-white [&_button]:text-white [&_button:hover]:bg-white/15">
                  <NotificationBell />
                </div>
              )}
              {user ? (
                <div className="text-white [&_button]:text-white">
                  <UserMenu />
                </div>
              ) : (
                <a href="/api/auth/google">
                  <Button className="h-8 rounded-md bg-[#FEC868] px-4 text-[12px] font-medium text-[#473C33] hover:bg-[#fbd180] cursor-pointer whitespace-nowrap shrink-0">
                    Sign in
                  </Button>
                </a>
              )}
            </div>
          </div>
        </header>

        {/* Garage summary header on the sage band */}
        <div className="mx-auto w-full max-w-6xl px-5 pt-7 pb-4 sm:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="rg-title text-3xl font-medium tracking-tight text-white">
                Your garage
              </h1>
              {user && allVehicles.length > 0 ? (
                <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[13px] text-[#E9EEDB]">
                  <span className="pg-num text-white">
                    {allVehicles.length} {allVehicles.length === 1 ? "vehicle" : "vehicles"}
                  </span>
                  <span aria-hidden="true" className="opacity-50">·</span>
                  <span className="pg-num">{km(totalDistance)} logged</span>
                  <span aria-hidden="true" className="opacity-50">·</span>
                  <span className="pg-num text-[#FDA769]">Next service in {km(nearestInterval)}</span>
                </p>
              ) : (
                <p className="mt-1.5 text-[13px] text-[#E9EEDB]">
                  Keep maintenance logs, fuel efficiency, documents, and builds in one calm workspace.
                </p>
              )}
            </div>

            {user && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {allVehicles.length > 0 && (
                  <Button
                    variant="outline"
                    className="h-9 rounded-md border-white/45 bg-white/10 px-3.5 text-[12.5px] font-medium text-white shadow-none hover:bg-white/20 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                    onClick={() => setScanDialog({ open: true, category: "service" })}
                  >
                    <ScanLine className="mr-1.5 size-3.5" strokeWidth={1.5} />
                    Scan receipt
                  </Button>
                )}
                <Button
                  className="h-9 rounded-md bg-[#FEC868] px-4 text-[12.5px] font-medium text-[#473C33] shadow-none hover:bg-[#fbd180] whitespace-nowrap shrink-0 cursor-pointer"
                  onClick={() => setShowAddVehicle(true)}
                >
                  <Plus className="mr-1.5 size-3.5" strokeWidth={1.75} />
                  Add vehicle
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      <main className="pg-top-sheet relative -mt-6 mx-auto w-full flex-1 px-5 py-7 sm:px-8 sm:py-8">
        <div className="mx-auto w-full max-w-6xl">

        {/* Body states */}
        {userLoading || (user && isLoading) ? (
          <div className="flex items-center justify-center gap-2.5 py-24 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading your garage...
          </div>
        ) : !user ? (
          <div className="mx-auto mt-14 flex max-w-md flex-col items-center text-center">
            <ThemedIllustration
              lightSrc="/illustrations/empty-garage.jpg"
              darkSrc="/illustrations/empty-garage-dark.jpg"
              alt="Empty garage bay waiting for sign in"
              className="size-64"
              variant="soft"
            />
            <h2 className="rg-title mt-7 text-2xl font-semibold">Step inside your garage</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Sign in to view your vehicles, service history, fuel logs, and renewal alerts.
            </p>
            <a href="/api/auth/google" className="mt-6">
              <Button className="h-11 rounded-full bg-primary px-7 text-sm font-semibold text-primary-foreground cursor-pointer">
                Continue to garage
              </Button>
            </a>
          </div>
        ) : isError ? (
          <div className="py-20 text-center text-sm text-destructive">
            Could not load vehicles. Please refresh the page.
          </div>
        ) : allVehicles.length === 0 ? (
          <div className="mx-auto mt-14 flex max-w-md flex-col items-center text-center">
            <ThemedIllustration
              lightSrc="/illustrations/empty-garage.jpg"
              darkSrc="/illustrations/empty-garage-dark.jpg"
              alt="Open garage bay ready for your first vehicle"
              className="size-64"
              variant="soft"
            />
            <h2 className="rg-title mt-7 text-2xl font-semibold">This bay is waiting</h2>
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
          <div className="mt-8 grid gap-8 lg:grid-cols-[280px_1fr] lg:items-start">
            {/* Left Sidebar — vehicle switcher */}
            <aside className="space-y-4">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                    strokeWidth={1.75}
                  />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter rides..."
                    className="h-10 rounded-full border-border bg-card pl-9 text-sm"
                  />
                </div>
                <Select
                  value={String(expiryWindowDays)}
                  onValueChange={(val) => updateExpiryWindow(Number(val))}
                >
                  <SelectTrigger
                    aria-label="Alert window"
                    className="h-10 w-[76px] shrink-0 rounded-full border-border bg-card text-xs font-medium pg-num"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EXPIRY_WINDOW_OPTIONS.map((days) => (
                      <SelectItem key={days} value={String(days)}>
                        {days}d
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
                {vehicles.length === 0 ? (
                  <p className="px-2 py-4 text-xs text-muted-foreground">No matching vehicles.</p>
                ) : (
                  vehicles.map((v) => {
                    const active = v.id === currentActiveId;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          setActiveId(v.id);
                          setConfirmDeleteVehicle(false);
                        }}
                        className={`group flex min-w-[210px] shrink-0 items-center gap-3 rounded-2xl border p-3.5 text-left transition-all duration-150 lg:min-w-0 cursor-pointer ${
                          active
                            ? "border-primary/50 bg-card text-foreground shadow-sm"
                            : "border-transparent bg-transparent text-muted-foreground hover:border-border hover:bg-card/60 hover:text-foreground"
                        }`}
                      >
                        <div
                          className={`grid size-10 shrink-0 place-items-center rounded-xl transition-colors ${
                            active
                              ? "bg-[#EDF1E1] text-[#55692A]"
                              : "bg-secondary text-muted-foreground group-hover:text-foreground"
                          }`}
                        >
                          <VehicleIcon tags={v.tags} className="size-4.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold text-foreground">
                            {v.nickname}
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
            </aside>

            {/* Right Main Panel — Active Vehicle Detail */}
            {activeVehicle && (
              <motion.section
                key={activeVehicle.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="rounded-3xl border border-border bg-card p-6 sm:p-8"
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
                  const sp = serviceProgress(activeVehicle);
                  const overdue =
                    sp.remainingKm === 0 || (sp.remainingDays !== null && sp.remainingDays <= 0);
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
                      <div className="mt-7 grid gap-6 border-y border-border/70 py-6 sm:grid-cols-3 sm:divide-x sm:divide-border/70">
                        <div className="sm:pr-5">
                          <div className="text-xs font-medium text-muted-foreground">
                            Next service
                          </div>
                          <div
                            className={`pg-num mt-1.5 text-xl font-semibold ${
                              overdue ? "text-destructive" : "text-foreground"
                            }`}
                          >
                            {overdue ? "Overdue" : km(sp.remainingKm)}
                          </div>
                          <div className="pg-num mt-1 text-xs text-muted-foreground">
                            Due at {km(sp.nextKm)}
                            {sp.remainingDays !== null
                              ? ` · ${sp.remainingDays > 0 ? `${sp.remainingDays}d left` : `${Math.abs(sp.remainingDays)}d overdue`}`
                              : ""}
                          </div>
                        </div>

                        <div className="sm:px-5">
                          <div className="text-xs font-medium text-muted-foreground">
                            Nearest renewal
                          </div>
                          {nearestDoc && docStatus ? (
                            <>
                              <div className="mt-1.5 text-xl font-semibold text-foreground">
                                {docTypeLabel(nearestDoc.type)}
                              </div>
                              <div className={`pg-num mt-1 text-xs font-medium ${docStatus.tone}`}>
                                {docStatus.label}
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="mt-1.5 text-xl font-semibold text-muted-foreground">
                                None
                              </div>
                              <div className="mt-1 text-xs text-muted-foreground">
                                Add insurance or PUC
                              </div>
                            </>
                          )}
                        </div>

                        <div className="sm:pl-5">
                          <div className="text-xs font-medium text-muted-foreground">
                            Total spend
                          </div>
                          <div className="pg-num mt-1.5 text-xl font-semibold text-foreground">
                            {totalCost > 0 ? formatMoney(totalCost, currency) : "—"}
                          </div>
                          <div className="pg-num mt-1 text-xs text-muted-foreground">
                            {totalEntries} {totalEntries === 1 ? "entry" : "entries"} logged
                          </div>
                        </div>
                      </div>

                      {/* Service interval progress bar */}
                      <div className="mt-5">
                        <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
                          <span>Service interval progress</span>
                          <span className="pg-num">{Math.round(sp.pct)}%</span>
                        </div>
                        <Progress
                          value={sp.pct}
                          className="h-2 bg-secondary [&>div]:bg-primary"
                        />
                      </div>
                    </>
                  );
                })()}

                {/* Clean Underline Tabs */}
                <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-8 w-full">
                  <TabsList className="h-auto w-full justify-start gap-6 rounded-none border-b border-border/70 bg-transparent p-0 overflow-x-auto">
                    <TabsTrigger
                      value="history"
                      className="rounded-none border-b-2 border-transparent px-0 pb-3 pt-1 text-sm font-medium text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Service history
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
                      Fuel log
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

                  <TabsContent value="documents" className="mt-6">
                    <DocumentsTab
                      documents={documents}
                      vehicleId={currentActiveId!}
                      expiryWindowDays={expiryWindowDays}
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
