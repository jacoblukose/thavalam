import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { SiteHeader } from "@/components/site-header";
import { fetchCurrentUser } from "@/lib/api";
import { canViewPartnerDemo } from "@/lib/mobile-access";
import NotFound from "@/pages/not-found";
import {
  ArrowLeft,
  BadgeCheck,
  Bell,
  Building2,
  Car,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Code2,
  Copy,
  Droplets,
  FileText,
  Gauge,
  Link2,
  Plus,
  QrCode,
  RotateCcw,
  ScanLine,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Store,
  Upload,
  UserCheck,
  Wrench,
  X,
  XCircle,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import {
  BILL_PRESETS,
  CATEGORY_META,
  buildVehiclePassMatrix,
  createInitialDemoState,
  formatInr,
  generateInvoiceNumber,
  loadDemoState,
  saveDemoState,
  type BillPreset,
  type DemoBillAttachment,
  type DemoProvider,
  type DemoServiceRecord,
  type DemoState,
  type DemoVehicle,
  type ProviderCategory,
} from "@/lib/partner-demo-data";

type ViewMode = "split" | "partner" | "customer";
type PartnerTab = "upload" | "register" | "api" | "sent";
type CustomerTab = "services" | "pass";

function CategoryIcon({ category, className = "size-4" }: { category: ProviderCategory | "general"; className?: string }) {
  switch (category) {
    case "oem":
      return <Building2 className={className} />;
    case "detailing":
      return <Sparkles className={className} />;
    case "wash":
      return <Droplets className={className} />;
    case "tyre":
      return <Gauge className={className} />;
    case "fng":
    default:
      return <Wrench className={className} />;
  }
}

function VehicleQrGraphic({ code }: { code: string }) {
  const matrix = useMemo(() => buildVehiclePassMatrix(code), [code]);
  return (
    <div className="inline-flex flex-col items-center rounded-xl border border-[#E4DDD0] bg-white p-3">
      <svg
        viewBox={`0 0 ${matrix.length} ${matrix.length}`}
        className="size-28 text-[#473C33]"
        role="img"
        aria-label={`Vehicle Pass QR for ${code}`}
      >
        {matrix.map((row, r) =>
          row.map((cell, c) =>
            cell ? <rect key={`${r}-${c}`} x={c} y={r} width={0.92} height={0.92} rx={0.14} fill="currentColor" /> : null,
          ),
        )}
      </svg>
      <span className="mt-2 font-mono text-[11px] font-medium tracking-wider text-[#473C33]">
        {code}
      </span>
    </div>
  );
}

export default function PartnersDemo() {
  const { data: user, isLoading } = useQuery({
    queryKey: ["currentUser"],
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  if (isLoading) {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader />
      </div>
    );
  }

  if (!canViewPartnerDemo(user?.email)) {
    return <NotFound />;
  }

  return <PartnersDemoContent />;
}

function PartnersDemoContent() {
  const [state, setState] = useState<DemoState>(() => loadDemoState());
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [partnerTab, setPartnerTab] = useState<PartnerTab>("upload");
  const [customerTab, setCustomerTab] = useState<CustomerTab>("services");

  const [activeProviderId, setActiveProviderId] = useState<string>(state.providers[0]?.id ?? "prov-honda-apex");
  const [customerVehicleId, setCustomerVehicleId] = useState<string>(state.vehicles[0]?.id ?? "veh-city");

  // Partner lookup state
  const [lookupQuery, setLookupQuery] = useState<string>("PG-4829");
  const [matchedVehicleId, setMatchedVehicleId] = useState<string>("veh-city");
  const [scanAnimating, setScanAnimating] = useState(false);

  // Bill form state
  const initialPreset = BILL_PRESETS[0];
  const [billTitle, setBillTitle] = useState(initialPreset.title);
  const [billAmount, setBillAmount] = useState(String(initialPreset.amount));
  const [billOdo, setBillOdo] = useState(String(30000));
  const [billDate, setBillDate] = useState("2026-12-30");
  const [billItemsText, setBillItemsText] = useState(initialPreset.items.join("\n"));
  const [billNotes, setBillNotes] = useState(initialPreset.notes);
  const [billResetsInterval, setBillResetsInterval] = useState(initialPreset.resetsInterval);
  const [uploadedFile, setUploadedFile] = useState<{ name: string; mimeType: string; objectUrl: string } | null>(null);
  const [autoFilling, setAutoFilling] = useState(false);
  const [dmsSyncing, setDmsSyncing] = useState(false);
  const [lastApiResponse, setLastApiResponse] = useState<string | null>(null);

  // New partner registration state
  const [regName, setRegName] = useState("");
  const [regCategory, setRegCategory] = useState<ProviderCategory>("detailing");
  const [regCity, setRegCity] = useState("Bengaluru");
  const [regEmail, setRegEmail] = useState("");
  const [regGst, setRegGst] = useState("");

  // Customer UI state
  const [showNotifs, setShowNotifs] = useState(false);
  const [previewRecord, setPreviewRecord] = useState<DemoServiceRecord | null>(null);
  const [highlightedRecordId, setHighlightedRecordId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    saveDemoState(state);
  }, [state]);

  // Clear temporary highlight badge after a few seconds
  useEffect(() => {
    if (!highlightedRecordId) return;
    const t = window.setTimeout(() => setHighlightedRecordId(null), 4000);
    return () => window.clearTimeout(t);
  }, [highlightedRecordId]);

  const activeProvider =
    state.providers.find((p) => p.id === activeProviderId) ?? state.providers[0];
  const matchedVehicle =
    state.vehicles.find((v) => v.id === matchedVehicleId) ?? state.vehicles[0];
  const customerVehicle =
    state.vehicles.find((v) => v.id === customerVehicleId) ?? state.vehicles[0];

  const isProviderLinkedToMatched = matchedVehicle.linkedProviderIds.includes(activeProvider.id);
  const willAutoAccept = isProviderLinkedToMatched && state.autoAcceptLinked;

  const customerRecords = useMemo(
    () =>
      state.records
        .filter((r) => r.vehicleId === customerVehicle.id && r.status !== "declined")
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [state.records, customerVehicle.id],
  );

  const pendingRecords = useMemo(
    () => customerRecords.filter((r) => r.status === "pending"),
    [customerRecords],
  );

  const unreadNotifs = state.notifications.filter((n) => !n.read).length;

  const sentByPartner = useMemo(
    () =>
      state.records
        .filter((r) => r.source !== "user")
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [state.records],
  );

  const sampleApiPayload = useMemo(() => {
    const items = billItemsText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const invPrefix = activeProvider.name
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 3);
    const passDigits = matchedVehicle.passCode.replace(/\D+/g, "") || "1024";
    return {
      partner_id: activeProvider.id,
      vehicle_lookup: {
        pass_code: matchedVehicle.passCode,
        registration_number: matchedVehicle.regNumber,
      },
      record: {
        external_invoice_id: `${invPrefix}-26-${passDigits}`,
        service_date: billDate,
        odometer_km: Number(billOdo) || matchedVehicle.odoKm,
        title: billTitle || "Periodic Service",
        category: activeProvider.category,
        total_amount_inr: Number(billAmount) || 0,
        resets_service_interval: billResetsInterval,
        line_items: items,
        notes: billNotes || undefined,
      },
      attachment: {
        file_name: uploadedFile?.name ?? `${activeProvider.category}-invoice-${billDate}.pdf`,
        content_type: uploadedFile?.mimeType ?? "application/pdf",
        delivery: "presigned_upload",
      },
    };
  }, [activeProvider, matchedVehicle, billDate, billOdo, billTitle, billAmount, billResetsInterval, billItemsText, billNotes, uploadedFile]);

  function handleLookup(query: string) {
    setLookupQuery(query);
    const q = query.trim().toLowerCase();
    if (!q) return;
    const hit = state.vehicles.find(
      (v) =>
        v.passCode.toLowerCase().includes(q) ||
        v.regNumber.toLowerCase().replace(/\s+/g, "").includes(q.replace(/\s+/g, "")) ||
        v.ownerEmail.toLowerCase().includes(q) ||
        v.nickname.toLowerCase().includes(q),
    );
    if (hit) {
      setMatchedVehicleId(hit.id);
      setBillOdo(String(hit.odoKm + 250));
    }
  }

  function simulateQrScan() {
    setScanAnimating(true);
    window.setTimeout(() => {
      const nextVehicle = state.vehicles.find((v) => v.id !== matchedVehicleId) ?? state.vehicles[0];
      setLookupQuery(nextVehicle.passCode);
      setMatchedVehicleId(nextVehicle.id);
      setBillOdo(String(nextVehicle.odoKm + 350));
      setScanAnimating(false);
      toast({
        title: "Vehicle Pass scanned",
        description: `Matched ${nextVehicle.model} (${nextVehicle.regNumber})`,
      });
    }, 650);
  }

  function applyPreset(preset: BillPreset) {
    setBillTitle(preset.title);
    setBillAmount(String(preset.amount));
    setBillOdo(String(matchedVehicle.odoKm + preset.odoDelta));
    setBillItemsText(preset.items.join("\n"));
    setBillNotes(preset.notes);
    setBillResetsInterval(preset.resetsInterval);
    setActiveProviderId(preset.recommendedProviderId);
    setUploadedFile(null);
  }

  function handleFilePicked(file: File | undefined) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setUploadedFile({ name: file.name, mimeType: file.type || "application/pdf", objectUrl: url });
    toast({
      title: "Bill attached (browser-only)",
      description: `${file.name} loaded locally — nothing uploaded to a server or DB.`,
    });
  }

  function simulateAutoFillFromBill() {
    setAutoFilling(true);
    window.setTimeout(() => {
      const preset =
        BILL_PRESETS.find((p) => p.category === activeProvider.category) ?? BILL_PRESETS[0];
      setBillTitle(preset.title);
      setBillAmount(String(preset.amount));
      setBillOdo(String(matchedVehicle.odoKm + preset.odoDelta));
      setBillItemsText(preset.items.join("\n"));
      setBillResetsInterval(preset.resetsInterval);
      setBillNotes(`${preset.notes} (Auto-filled via /api/parse-entry preview)`);
      setAutoFilling(false);
      toast({
        title: "Fields auto-filled from bill",
        description: "In production this reuses your existing POST /api/parse-entry endpoint.",
      });
    }, 700);
  }

  function deliverBill(source: "partner_portal" | "oem_api") {
    const amount = Math.max(0, Number(billAmount) || 0);
    const odo = Math.max(0, Number(billOdo) || matchedVehicle.odoKm);
    const items = billItemsText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    const linked = matchedVehicle.linkedProviderIds.includes(activeProvider.id);
    const autoAccept = source === "oem_api" ? linked : linked && state.autoAcceptLinked;

    const attachment: DemoBillAttachment = {
      name:
        uploadedFile?.name ??
        `${activeProvider.name.replace(/\s+/g, "-")}-${billDate}.pdf`,
      mimeType: uploadedFile?.mimeType ?? "application/pdf",
      objectUrl: uploadedFile?.objectUrl,
      invoiceNumber: generateInvoiceNumber(activeProvider),
      isUploadedFile: Boolean(uploadedFile),
    };

    const newRecord: DemoServiceRecord = {
      id: `rec-${Date.now()}`,
      vehicleId: matchedVehicle.id,
      title: billTitle.trim() || "Service Visit",
      category: activeProvider.category,
      date: billDate,
      odometerKm: odo,
      amount,
      workshop: activeProvider.name,
      providerId: activeProvider.id,
      items: items.length > 0 ? items : ["General service & inspection"],
      resetsInterval: billResetsInterval,
      source,
      status: autoAccept ? "accepted" : "pending",
      autoAdded: autoAccept,
      createdAt: new Date().toISOString(),
      attachment,
      notes: billNotes.trim() || undefined,
    };

    const newNotification = {
      id: `notif-${Date.now()}`,
      vehicleId: matchedVehicle.id,
      title: autoAccept
        ? source === "oem_api"
          ? `DMS sync from ${activeProvider.name}`
          : `Verified bill added by ${activeProvider.name}`
        : `Approval needed: ${activeProvider.name}`,
      message: autoAccept
        ? `${newRecord.title} (${formatInr(amount)}) added to ${matchedVehicle.nickname} with zero manual entry.`
        : `${newRecord.title} (${formatInr(amount)}) is waiting for your 1-tap approval on ${matchedVehicle.nickname}.`,
      createdAt: new Date().toISOString(),
      read: false,
      kind: autoAccept
        ? source === "oem_api"
          ? ("oem_sync" as const)
          : ("auto_added" as const)
        : ("pending" as const),
    };

    setState((prev) => ({
      ...prev,
      records: [newRecord, ...prev.records],
      notifications: [newNotification, ...prev.notifications],
      vehicles: prev.vehicles.map((v) => {
        if (v.id !== matchedVehicle.id || !autoAccept) return v;
        const nextOdo = Math.max(v.odoKm, odo);
        return {
          ...v,
          odoKm: nextOdo,
          lastServiceKm: billResetsInterval ? odo : v.lastServiceKm,
          lastServiceDate: billResetsInterval ? billDate : v.lastServiceDate,
          nextServiceKm: billResetsInterval ? odo + v.serviceIntervalKm : v.nextServiceKm,
        };
      }),
    }));

    setCustomerVehicleId(matchedVehicle.id);
    setCustomerTab("services");
    setHighlightedRecordId(newRecord.id);

    toast({
      title: autoAccept ? "Delivered directly to customer garage" : "Sent to customer approval inbox",
      description: autoAccept
        ? `${matchedVehicle.ownerName}'s ${matchedVehicle.nickname} updated instantly.`
        : `First-time / unlinked shop — customer approves with 1 tap.`,
    });

    if (source === "oem_api") {
      setLastApiResponse(
        JSON.stringify(
          {
            http_status: 202,
            record_id: newRecord.id,
            delivery_status: autoAccept ? "accepted_and_synced" : "pending_customer_consent",
            vehicle_pass: matchedVehicle.passCode,
            push_notification_sent: true,
            resets_service_interval: billResetsInterval,
          },
          null,
          2,
        ),
      );
    }
  }

  function handleSimulateDmsPush() {
    setDmsSyncing(true);
    setLastApiResponse(null);
    window.setTimeout(() => {
      deliverBill("oem_api");
      setDmsSyncing(false);
    }, 650);
  }

  function handleRegisterProvider(e: React.FormEvent) {
    e.preventDefault();
    if (!regName.trim()) return;
    const newProvider: DemoProvider = {
      id: `prov-custom-${Date.now()}`,
      name: regName.trim(),
      category: regCategory,
      city: regCity.trim() || "Bengaluru",
      verified: regCategory === "oem",
      email: regEmail.trim() || "billing@partner.example",
      gstDemo: regGst.trim() || "29DEMO0000A1Z9",
      apiPrefix: regCategory === "oem" ? "pg_demo_oem_" : undefined,
      tagline: `${CATEGORY_META[regCategory].label} · ${regCity.trim() || "Bengaluru"} (registered in demo)`,
    };
    setState((prev) => ({
      ...prev,
      providers: [newProvider, ...prev.providers],
    }));
    setActiveProviderId(newProvider.id);
    setBillResetsInterval(CATEGORY_META[regCategory].defaultResetsInterval);
    setPartnerTab("upload");
    setRegName("");
    setRegEmail("");
    setRegGst("");
    toast({
      title: "Shop registered in demo",
      description: `${newProvider.name} is now active. Try sending a bill to ${matchedVehicle.nickname} — notice it starts unlinked!`,
    });
  }

  function handleApproveRecord(recordId: string, alsoLinkProvider: boolean) {
    const record = state.records.find((r) => r.id === recordId);
    if (!record) return;

    setState((prev) => ({
      ...prev,
      records: prev.records.map((r) =>
        r.id === recordId ? { ...r, status: "accepted" } : r,
      ),
      vehicles: prev.vehicles.map((v) => {
        if (v.id !== record.vehicleId) return v;
        const nextOdo = Math.max(v.odoKm, record.odometerKm);
        const linked =
          alsoLinkProvider && record.providerId && !v.linkedProviderIds.includes(record.providerId)
            ? [...v.linkedProviderIds, record.providerId]
            : v.linkedProviderIds;
        return {
          ...v,
          odoKm: nextOdo,
          lastServiceKm: record.resetsInterval ? record.odometerKm : v.lastServiceKm,
          lastServiceDate: record.resetsInterval ? record.date : v.lastServiceDate,
          nextServiceKm: record.resetsInterval
            ? record.odometerKm + v.serviceIntervalKm
            : v.nextServiceKm,
          linkedProviderIds: linked,
        };
      }),
      notifications: [
        {
          id: `notif-${Date.now()}`,
          vehicleId: record.vehicleId,
          title: alsoLinkProvider ? `Approved & linked ${record.workshop}` : `Approved ${record.workshop} bill`,
          message: alsoLinkProvider
            ? `Future bills from ${record.workshop} can now land automatically.`
            : `${record.title} added to service history.`,
          createdAt: new Date().toISOString(),
          read: false,
          kind: "approved",
        },
        ...prev.notifications,
      ],
    }));
    setHighlightedRecordId(recordId);
    toast({
      title: alsoLinkProvider ? "Approved & shop linked" : "Bill approved",
      description: `${record.title} is now verified in ${customerVehicle.nickname}.`,
    });
  }

  function handleDeclineRecord(recordId: string) {
    const record = state.records.find((r) => r.id === recordId);
    if (!record) return;
    setState((prev) => ({
      ...prev,
      records: prev.records.map((r) =>
        r.id === recordId ? { ...r, status: "declined" } : r,
      ),
      notifications: [
        {
          id: `notif-${Date.now()}`,
          vehicleId: record.vehicleId,
          title: `Declined bill from ${record.workshop}`,
          message: `${record.title} was rejected and did not alter odometer or schedule.`,
          createdAt: new Date().toISOString(),
          read: false,
          kind: "declined",
        },
        ...prev.notifications,
      ],
    }));
    toast({
      title: "Bill declined",
      description: "Service record ignored — odometer and schedule untouched.",
    });
  }

  function toggleLinkedProvider(vehicle: DemoVehicle, providerId: string) {
    const isLinked = vehicle.linkedProviderIds.includes(providerId);
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) =>
        v.id !== vehicle.id
          ? v
          : {
              ...v,
              linkedProviderIds: isLinked
                ? v.linkedProviderIds.filter((id) => id !== providerId)
                : [...v.linkedProviderIds, providerId],
            },
      ),
    }));
  }

  function resetDemo() {
    const fresh = createInitialDemoState();
    setState(fresh);
    setActiveProviderId(fresh.providers[0].id);
    setMatchedVehicleId(fresh.vehicles[0].id);
    setCustomerVehicleId(fresh.vehicles[0].id);
    setLookupQuery(fresh.vehicles[0].passCode);
    setUploadedFile(null);
    setLastApiResponse(null);
    setPartnerTab("upload");
    setCustomerTab("services");
    toast({ title: "Demo reset", description: "Restored sample OEMs, shops, and vehicles." });
  }

  function markAllRead() {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }

  const getProvider = (id: string | null) =>
    id ? state.providers.find((p) => p.id === id) ?? null : null;

  return (
    <div className="min-h-screen bg-[#F9F6F0] text-[#473C33]">
      {/* Sage header band */}
      <header className="sticky top-0 z-40 border-b border-white/20 bg-[#5F7536]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-2 text-white hover:opacity-90 transition-opacity"
            >
              <Logo className="size-5 text-white" />
              <span className="rg-title text-[15px] font-medium tracking-tight">
                Pocket Garage
              </span>
            </Link>
            <span className="hidden sm:inline-block h-4 w-px bg-white/25" />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-[#E9EEDB]">
              Partner Sync Demo · No DB changes
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* View switcher */}
            <div className="flex items-center rounded-lg border border-white/20 bg-white/10 p-0.5 text-[12px]">
              {(
                [
                  { id: "split", label: "Side by Side" },
                  { id: "partner", label: "Partner View" },
                  { id: "customer", label: "Customer View" },
                ] as { id: ViewMode; label: string }[]
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setViewMode(mode.id)}
                  className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                    viewMode === mode.id
                      ? "bg-[#FEC868] text-[#473C33] font-medium"
                      : "text-[#E9EEDB] hover:text-white"
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={resetDemo}
              className="h-8 border-white/25 bg-transparent text-white hover:bg-white/15 hover:text-white"
            >
              <RotateCcw className="size-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </Button>

            <Link
              href="/garage"
              className="hidden md:inline-flex items-center gap-1 text-[12px] text-[#E9EEDB] hover:text-white pl-1"
            >
              <ArrowLeft className="size-3.5" />
              Garage
            </Link>
          </div>
        </div>
      </header>

      {/* Brief pitch framing strip */}
      <section className="border-b border-[#E4DDD0] bg-[#EDF1E1]/60">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="rg-title text-[20px] sm:text-[22px] text-[#473C33]">
              Verified Service Bills — Partner Portal & OEM Sync Preview
            </h1>
            <p className="text-[13px] text-[#695C50]">
              Send a bill as an OEM (Honda / Toyota), FNG mechanic, detailing studio, or wash centre on the left and watch it land in the owner&apos;s garage on the right. All state stays in your browser.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#55692A]">
            <span className="inline-flex items-center gap-1 rounded-full border border-[#CFD9B5] bg-white/80 px-2.5 py-1">
              <CheckCircle2 className="size-3" /> Linked shop = zero-effort auto-add
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#EFCBA9] bg-[#FAECE0] px-2.5 py-1 text-[#9B4E19]">
              <ShieldCheck className="size-3" /> New shop = 1-tap owner approval
            </span>
          </div>
        </div>
      </section>

      {/* Main workspace */}
      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
        <div
          className={`grid gap-5 items-start ${
            viewMode === "split" ? "grid-cols-1 xl:grid-cols-12" : "grid-cols-1 max-w-4xl mx-auto"
          }`}
        >
          {/* ================= PARTNER SIDE ================= */}
          {(viewMode === "split" || viewMode === "partner") && (
            <section
              className={`${
                viewMode === "split" ? "xl:col-span-6" : ""
              } rounded-2xl border border-[#E4DDD0] bg-white/85 overflow-hidden`}
            >
              {/* Partner header */}
              <div className="border-b border-[#E4DDD0] bg-[#F1ECE2]/70 px-4 py-3.5 sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.08em] text-[#695C50] font-medium">
                      Partner Side · Shop & OEM Desk
                    </p>
                    <h2 className="rg-title text-[17px] text-[#473C33] flex items-center gap-2 mt-0.5">
                      <Store className="size-4 text-[#5F7536]" />
                      {activeProvider.name}
                      {activeProvider.verified && (
                        <BadgeCheck className="size-4 text-[#5F7536]" aria-label="Verified partner" />
                      )}
                    </h2>
                    <p className="text-[12px] text-[#695C50] mt-0.5">{activeProvider.tagline}</p>
                  </div>

                  <div className="w-full sm:w-56">
                    <Select
                      value={activeProvider.id}
                      onValueChange={(val) => {
                        setActiveProviderId(val);
                        const p = state.providers.find((x) => x.id === val);
                        if (p) setBillResetsInterval(CATEGORY_META[p.category].defaultResetsInterval);
                      }}
                    >
                      <SelectTrigger className="h-9 bg-white border-[#D2C9B8] text-[13px]">
                        <SelectValue placeholder="Switch partner" />
                      </SelectTrigger>
                      <SelectContent>
                        {state.providers.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            <span className="flex items-center gap-2">
                              <CategoryIcon category={p.category} className="size-3.5 text-[#5F7536]" />
                              <span className="truncate">{p.name}</span>
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Partner sub-tabs */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: "upload", label: "Send Bill", icon: Upload },
                      { id: "register", label: "Register Shop", icon: Plus },
                      { id: "api", label: "OEM API / DMS", icon: Code2 },
                      { id: "sent", label: `Sent (${sentByPartner.length})`, icon: Clock },
                    ] as const
                  ).map((t) => {
                    const Icon = t.icon;
                    const active = partnerTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setPartnerTab(t.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] transition-colors cursor-pointer ${
                          active
                            ? "border-[#5F7536] bg-[#5F7536] text-white font-medium"
                            : "border-[#E4DDD0] bg-white text-[#473C33] hover:bg-[#EDF1E1]/60"
                        }`}
                      >
                        <Icon className="size-3.5" />
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 sm:p-5 space-y-5">
                {/* Vehicle Lookup bar (shared across Upload & API tabs) */}
                {(partnerTab === "upload" || partnerTab === "api") && (
                  <div className="rounded-xl border border-[#E4DDD0] bg-[#F9F6F0] p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Label className="text-[12px] font-medium text-[#473C33]">
                        1. Find customer vehicle
                      </Label>
                      <button
                        type="button"
                        onClick={simulateQrScan}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#CFD9B5] bg-[#EDF1E1] px-2.5 py-1 text-[11px] font-medium text-[#55692A] hover:bg-[#E1E8CD] transition-colors cursor-pointer"
                      >
                        <QrCode className="size-3.5" />
                        {scanAnimating ? "Scanning…" : "Simulate QR Pass scan"}
                      </button>
                    </div>

                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-[#695C50]" />
                        <Input
                          value={lookupQuery}
                          onChange={(e) => handleLookup(e.target.value)}
                          placeholder="Pass code (PG-4829), reg plate, or email"
                          className="h-9 bg-white pl-8 text-[13px] border-[#D2C9B8]"
                        />
                      </div>
                      {state.vehicles.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            setLookupQuery(v.passCode);
                            setMatchedVehicleId(v.id);
                            setBillOdo(String(v.odoKm + 250));
                          }}
                          className={`hidden sm:inline-flex items-center rounded-lg border px-2.5 text-[11px] font-mono cursor-pointer transition-colors ${
                            matchedVehicle.id === v.id
                              ? "border-[#5F7536] bg-[#EDF1E1] text-[#55692A] font-medium"
                              : "border-[#E4DDD0] bg-white text-[#695C50] hover:text-[#473C33]"
                          }`}
                        >
                          {v.passCode}
                        </button>
                      ))}
                    </div>

                    {/* Matched vehicle summary */}
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E4DDD0] bg-white px-3 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <div className="flex size-8 items-center justify-center rounded-lg bg-[#EDF1E1] text-[#5F7536]">
                          <Car className="size-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[13px] font-medium text-[#473C33]">
                              {matchedVehicle.model}
                            </span>
                            <span className="pg-plate">{matchedVehicle.regNumber}</span>
                          </div>
                          <p className="text-[11px] text-[#695C50]">
                            Owner: {matchedVehicle.ownerName} · Odo:{" "}
                            <span className="pg-num">{matchedVehicle.odoKm.toLocaleString("en-IN")} km</span>
                          </p>
                        </div>
                      </div>

                      {willAutoAccept ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#CFD9B5] bg-[#EDF1E1] px-2.5 py-0.5 text-[11px] font-medium text-[#55692A]">
                          <Link2 className="size-3" /> Linked · auto-adds
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#EFCBA9] bg-[#FAECE0] px-2.5 py-0.5 text-[11px] font-medium text-[#9B4E19]">
                          <ShieldCheck className="size-3" /> Unlinked · asks approval
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB: Upload & Send Bill */}
                {partnerTab === "upload" && (
                  <div className="space-y-4">
                    <div>
                      <Label className="text-[12px] font-medium text-[#473C33]">
                        2. Load a sample bill or upload PDF / image
                      </Label>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {BILL_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => applyPreset(preset)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#D2C9B8] bg-[#F9F6F0] px-3 py-1 text-[11px] text-[#473C33] hover:border-[#5F7536] hover:bg-[#EDF1E1] transition-colors cursor-pointer"
                          >
                            <CategoryIcon category={preset.category} className="size-3 text-[#5F7536]" />
                            {preset.label}
                          </button>
                        ))}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-[#D2C9B8] bg-[#F9F6F0]/70 p-3">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".pdf,image/*"
                          className="hidden"
                          onChange={(e) => handleFilePicked(e.target.files?.[0])}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => fileInputRef.current?.click()}
                          className="h-8 bg-white border-[#D2C9B8] text-[12px]"
                        >
                          <Upload className="size-3.5" />
                          {uploadedFile ? "Change file" : "Attach bill PDF / photo"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={simulateAutoFillFromBill}
                          disabled={autoFilling}
                          className="h-8 bg-[#EDF1E1] border-[#CFD9B5] text-[#55692A] hover:bg-[#E1E8CD] text-[12px]"
                        >
                          <ScanLine className="size-3.5" />
                          {autoFilling ? "Reading bill…" : "Simulate auto-fill"}
                        </Button>
                        {uploadedFile ? (
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-white border border-[#E4DDD0] px-2 py-1 text-[11px] text-[#473C33]">
                            <FileText className="size-3 text-[#5F7536]" />
                            <span className="max-w-[170px] truncate">{uploadedFile.name}</span>
                            <button
                              type="button"
                              onClick={() => setUploadedFile(null)}
                              className="text-[#695C50] hover:text-[#473C33] cursor-pointer"
                            >
                              <X className="size-3" />
                            </button>
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#695C50]">
                            Optional — if empty, a sample PDF invoice is generated for preview.
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Bill fields */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="sm:col-span-2">
                        <Label htmlFor="bill-title" className="text-[12px] text-[#695C50]">
                          Service title
                        </Label>
                        <Input
                          id="bill-title"
                          value={billTitle}
                          onChange={(e) => setBillTitle(e.target.value)}
                          className="mt-1 h-9 bg-white border-[#D2C9B8] text-[13px]"
                        />
                      </div>
                      <div>
                        <Label htmlFor="bill-amount" className="text-[12px] text-[#695C50]">
                          Total bill (INR)
                        </Label>
                        <Input
                          id="bill-amount"
                          type="number"
                          value={billAmount}
                          onChange={(e) => setBillAmount(e.target.value)}
                          className="mt-1 h-9 bg-white border-[#D2C9B8] font-mono text-[13px]"
                        />
                      </div>
                      <div>
                        <Label htmlFor="bill-odo" className="text-[12px] text-[#695C50]">
                          Odometer (km)
                        </Label>
                        <Input
                          id="bill-odo"
                          type="number"
                          value={billOdo}
                          onChange={(e) => setBillOdo(e.target.value)}
                          className="mt-1 h-9 bg-white border-[#D2C9B8] font-mono text-[13px]"
                        />
                      </div>
                      <div>
                        <Label htmlFor="bill-date" className="text-[12px] text-[#695C50]">
                          Service date
                        </Label>
                        <Input
                          id="bill-date"
                          type="date"
                          value={billDate}
                          onChange={(e) => setBillDate(e.target.value)}
                          className="mt-1 h-9 bg-white border-[#D2C9B8] text-[13px]"
                        />
                      </div>
                      <div className="flex items-center justify-between rounded-lg border border-[#E4DDD0] bg-[#F9F6F0] px-3 py-2 sm:mt-5">
                        <div>
                          <p className="text-[12px] font-medium text-[#473C33]">Resets service interval</p>
                          <p className="text-[10px] text-[#695C50]">
                            Off for wash / detailing / tyre visits
                          </p>
                        </div>
                        <Switch
                          checked={billResetsInterval}
                          onCheckedChange={setBillResetsInterval}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <Label htmlFor="bill-items" className="text-[12px] text-[#695C50]">
                          Line items (one per line)
                        </Label>
                        <Textarea
                          id="bill-items"
                          rows={3}
                          value={billItemsText}
                          onChange={(e) => setBillItemsText(e.target.value)}
                          className="mt-1 bg-white border-[#D2C9B8] text-[12px]"
                        />
                      </div>
                    </div>

                    <Button
                      type="button"
                      onClick={() => deliverBill("partner_portal")}
                      className="w-full h-10 bg-[#FEC868] text-[#473C33] hover:bg-[#f5bd58] font-medium"
                    >
                      <Send className="size-4" />
                      {willAutoAccept
                        ? `Send straight to ${matchedVehicle.nickname}`
                        : `Send to ${matchedVehicle.ownerName} for 1-tap approval`}
                    </Button>
                  </div>
                )}

                {/* TAB: Register Shop */}
                {partnerTab === "register" && (
                  <form onSubmit={handleRegisterProvider} className="space-y-4">
                    <div className="rounded-xl border border-[#CFD9B5] bg-[#EDF1E1]/70 p-3 text-[12px] text-[#55692A]">
                      Onboard any OEM dealer, FNG garage, detailing studio, or wash centre in under a minute. New shops start <strong>unlinked</strong> so owners control consent before anything touches their schedule.
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="sm:col-span-2">
                        <Label htmlFor="reg-name" className="text-[12px] text-[#695C50]">
                          Shop / Dealer name
                        </Label>
                        <Input
                          id="reg-name"
                          required
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          placeholder="e.g., RevLine Detailing or Precision Motors FNG"
                          className="mt-1 h-9 bg-white border-[#D2C9B8] text-[13px]"
                        />
                      </div>
                      <div>
                        <Label className="text-[12px] text-[#695C50]">Business category</Label>
                        <Select
                          value={regCategory}
                          onValueChange={(v) => setRegCategory(v as ProviderCategory)}
                        >
                          <SelectTrigger className="mt-1 h-9 bg-white border-[#D2C9B8] text-[13px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {(Object.keys(CATEGORY_META) as ProviderCategory[]).map((cat) => (
                              <SelectItem key={cat} value={cat}>
                                {CATEGORY_META[cat].label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="reg-city" className="text-[12px] text-[#695C50]">
                          City
                        </Label>
                        <Input
                          id="reg-city"
                          value={regCity}
                          onChange={(e) => setRegCity(e.target.value)}
                          className="mt-1 h-9 bg-white border-[#D2C9B8] text-[13px]"
                        />
                      </div>
                      <div>
                        <Label htmlFor="reg-email" className="text-[12px] text-[#695C50]">
                          Work email
                        </Label>
                        <Input
                          id="reg-email"
                          type="email"
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          placeholder="service@yourshop.in"
                          className="mt-1 h-9 bg-white border-[#D2C9B8] text-[13px]"
                        />
                      </div>
                      <div>
                        <Label htmlFor="reg-gst" className="text-[12px] text-[#695C50]">
                          GSTIN (optional verification)
                        </Label>
                        <Input
                          id="reg-gst"
                          value={regGst}
                          onChange={(e) => setRegGst(e.target.value)}
                          placeholder="29ABCDE1234F1Z5"
                          className="mt-1 h-9 bg-white border-[#D2C9B8] font-mono text-[12px]"
                        />
                      </div>
                    </div>
                    <Button
                      type="submit"
                      className="w-full h-10 bg-[#5F7536] text-white hover:bg-[#51652d]"
                    >
                      <Plus className="size-4" />
                      Register demo partner & switch to upload
                    </Button>
                  </form>
                )}

                {/* TAB: OEM API / DMS Sync */}
                {partnerTab === "api" && (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-[#CFD9B5] bg-[#EDF1E1]/70 p-3 text-[12px] text-[#55692A]">
                      <strong>For Honda / Toyota IT teams:</strong> Zero portal training needed. When a repair order closes in your DMS, fire one signed webhook and Pocket Garage attaches the invoice, notifies the owner, and keeps a verified audit trail.
                    </div>

                    <div className="rounded-xl border border-[#473C33]/20 bg-[#2F2823] text-[#F9F6F0] overflow-hidden">
                      <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2 text-[11px]">
                        <span className="font-mono text-[#FEC868]">
                          POST /api/partners/v1/service-records
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(JSON.stringify(sampleApiPayload, null, 2));
                            toast({ title: "Copied JSON payload" });
                          }}
                          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[#E9EEDB] hover:bg-white/10 cursor-pointer"
                        >
                          <Copy className="size-3" /> Copy
                        </button>
                      </div>
                      <pre className="max-h-60 overflow-auto p-3.5 font-mono text-[11px] leading-relaxed text-[#E9EEDB]">
                        {JSON.stringify(sampleApiPayload, null, 2)}
                      </pre>
                    </div>

                    <Button
                      type="button"
                      onClick={handleSimulateDmsPush}
                      disabled={dmsSyncing}
                      className="w-full h-10 bg-[#FEC868] text-[#473C33] hover:bg-[#f5bd58] font-medium"
                    >
                      <Code2 className="size-4" />
                      {dmsSyncing
                        ? "Syncing from DMS…"
                        : `Simulate ${activeProvider.name.split(" ")[0]} DMS Push`}
                    </Button>

                    {lastApiResponse && (
                      <div className="rounded-xl border border-[#CFD9B5] bg-[#EDF1E1]/60 p-3">
                        <p className="text-[11px] font-medium text-[#55692A] mb-1">
                          Webhook response (202 Accepted)
                        </p>
                        <pre className="font-mono text-[11px] text-[#473C33] overflow-auto">
                          {lastApiResponse}
                        </pre>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB: Sent Bills Log */}
                {partnerTab === "sent" && (
                  <div className="space-y-2.5">
                    {sentByPartner.length === 0 ? (
                      <p className="py-8 text-center text-[13px] text-[#695C50]">
                        No partner bills sent yet.
                      </p>
                    ) : (
                      sentByPartner.map((rec) => {
                        const veh = state.vehicles.find((v) => v.id === rec.vehicleId);
                        return (
                          <div
                            key={rec.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4DDD0] bg-[#F9F6F0] px-3.5 py-2.5"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="truncate text-[13px] font-medium text-[#473C33]">
                                  {rec.title}
                                </span>
                                {rec.source === "oem_api" && (
                                  <span className="rounded bg-[#5F7536]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#5F7536]">
                                    API
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-[#695C50]">
                                {rec.workshop} → {veh?.nickname ?? "Vehicle"} ({veh?.regNumber}) ·{" "}
                                <span className="pg-num">{formatInr(rec.amount)}</span>
                              </p>
                            </div>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                                rec.status === "accepted"
                                  ? "border-[#CFD9B5] bg-[#EDF1E1] text-[#55692A]"
                                  : rec.status === "pending"
                                    ? "border-[#EFCBA9] bg-[#FAECE0] text-[#9B4E19]"
                                    : "border-[#E4DDD0] bg-white text-[#695C50]"
                              }`}
                            >
                              {rec.status === "accepted"
                                ? rec.autoAdded
                                  ? "Auto-added"
                                  : "Approved"
                                : rec.status === "pending"
                                  ? "Awaiting approval"
                                  : "Declined"}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* ================= CUSTOMER SIDE ================= */}
          {(viewMode === "split" || viewMode === "customer") && (
            <section
              className={`${
                viewMode === "split" ? "xl:col-span-6" : ""
              } rounded-2xl border border-[#E4DDD0] bg-[#F9F6F0] overflow-hidden`}
            >
              {/* Customer top bar */}
              <div className="border-b border-[#E4DDD0] bg-[#5F7536] px-4 py-3.5 sm:px-5 text-white">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.08em] text-[#E9EEDB] font-medium">
                      Customer Side · Owner&apos;s Pocket Garage
                    </p>
                    <h2 className="rg-title text-[18px] mt-0.5 flex items-center gap-2">
                      {customerVehicle.model}
                      <span className="rounded border border-white/25 bg-white/15 px-1.5 py-0.5 font-mono text-[11px]">
                        {customerVehicle.regNumber}
                      </span>
                    </h2>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#E9EEDB]">
                      <span className="pg-num">
                        Odo: {customerVehicle.odoKm.toLocaleString("en-IN")} km
                      </span>
                      <span className="pg-num">
                        Next service: {customerVehicle.nextServiceKm.toLocaleString("en-IN")} km
                      </span>
                    </div>
                  </div>

                  {/* Notification Bell */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setShowNotifs((s) => !s);
                        if (!showNotifs && unreadNotifs > 0) markAllRead();
                      }}
                      className="relative flex size-9 items-center justify-center rounded-full border border-white/25 bg-white/10 hover:bg-white/20 cursor-pointer transition-colors"
                      aria-label="Customer notifications"
                    >
                      <Bell className="size-4 text-white" />
                      {unreadNotifs > 0 && (
                        <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-[#FEC868] text-[10px] font-semibold text-[#473C33]">
                          {unreadNotifs}
                        </span>
                      )}
                    </button>

                    {showNotifs && (
                      <div className="absolute right-0 top-11 z-30 w-80 max-w-[85vw] rounded-xl border border-[#E4DDD0] bg-white p-3 text-[#473C33] shadow-lg">
                        <div className="flex items-center justify-between border-b border-[#E4DDD0] pb-2 mb-2">
                          <span className="text-[12px] font-medium">Push / In-App Alerts</span>
                          <button
                            type="button"
                            onClick={() => setShowNotifs(false)}
                            className="text-[#695C50] hover:text-[#473C33] cursor-pointer"
                          >
                            <X className="size-3.5" />
                          </button>
                        </div>
                        <div className="max-h-60 space-y-2 overflow-auto">
                          {state.notifications.slice(0, 8).map((n) => (
                            <div
                              key={n.id}
                              className="rounded-lg border border-[#E4DDD0] bg-[#F9F6F0] p-2 text-[11px]"
                            >
                              <p className="font-medium text-[#473C33]">{n.title}</p>
                              <p className="mt-0.5 text-[#695C50]">{n.message}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Vehicle switcher + Customer tabs */}
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {state.vehicles.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setCustomerVehicleId(v.id)}
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] transition-colors cursor-pointer ${
                          customerVehicle.id === v.id
                            ? "border-[#FEC868] bg-[#FEC868] text-[#473C33] font-medium"
                            : "border-white/25 bg-white/10 text-[#E9EEDB] hover:text-white"
                        }`}
                      >
                        {v.nickname}
                      </button>
                    ))}
                  </div>

                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCustomerTab("services")}
                      className={`rounded-md px-2.5 py-1 text-[11px] cursor-pointer ${
                        customerTab === "services"
                          ? "bg-white text-[#473C33] font-medium"
                          : "bg-white/10 text-[#E9EEDB] hover:text-white"
                      }`}
                    >
                      Services ({customerRecords.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomerTab("pass")}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] cursor-pointer ${
                        customerTab === "pass"
                          ? "bg-white text-[#473C33] font-medium"
                          : "bg-white/10 text-[#E9EEDB] hover:text-white"
                      }`}
                    >
                      <QrCode className="size-3" />
                      Pass & Trust
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-4 sm:p-5 space-y-4">
                {/* Pending approvals banner */}
                {customerTab === "services" && pendingRecords.length > 0 && (
                  <div className="space-y-2.5">
                    {pendingRecords.map((rec) => {
                      const provider = getProvider(rec.providerId);
                      return (
                        <div
                          key={rec.id}
                          className="rounded-xl border border-[#EFCBA9] bg-[#FAECE0] p-3.5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9B4E19]">
                                <ShieldCheck className="size-3.5" />
                                First-time / unlinked shop — confirm to add
                              </span>
                              <h3 className="mt-1 text-[14px] font-medium text-[#473C33]">
                                {rec.title}
                              </h3>
                              <p className="text-[12px] text-[#695C50]">
                                {rec.workshop} · <span className="pg-num">{formatInr(rec.amount)}</span> ·{" "}
                                <span className="pg-num">{rec.odometerKm.toLocaleString("en-IN")} km</span> ·{" "}
                                {rec.resetsInterval ? "Resets interval" : "Record only"}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setPreviewRecord(rec)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#EFCBA9] bg-white px-2 py-1 text-[11px] text-[#473C33] hover:bg-[#F9F6F0] cursor-pointer"
                            >
                              <FileText className="size-3" /> Preview bill
                            </button>
                          </div>

                          <div className="mt-3 flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              onClick={() => handleApproveRecord(rec.id, false)}
                              className="h-8 bg-[#5F7536] text-white hover:bg-[#51652d] text-[12px]"
                            >
                              <Check className="size-3.5" /> Approve once
                            </Button>
                            {provider && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleApproveRecord(rec.id, true)}
                                className="h-8 border-[#CFD9B5] bg-[#EDF1E1] text-[#55692A] hover:bg-[#E1E8CD] text-[12px]"
                              >
                                <UserCheck className="size-3.5" /> Approve & always trust
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleDeclineRecord(rec.id)}
                              className="h-8 border-[#E4DDD0] bg-white text-[#695C50] hover:text-[#9B4E19] text-[12px]"
                            >
                              <XCircle className="size-3.5" /> Decline
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Customer Services Timeline */}
                {customerTab === "services" && (
                  <div className="space-y-3">
                    {customerRecords
                      .filter((r) => r.status !== "pending")
                      .map((rec) => {
                        const isHighlighted = highlightedRecordId === rec.id;
                        const catMeta =
                          rec.category === "general" ? null : CATEGORY_META[rec.category];
                        return (
                          <article
                            key={rec.id}
                            className={`rounded-xl border p-3.5 transition-all bg-white ${
                              isHighlighted
                                ? "border-[#5F7536] ring-2 ring-[#ABC270]/50"
                                : "border-[#E4DDD0]"
                            }`}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {rec.source === "oem_api" ? (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-[#5F7536] bg-[#5F7536] px-2 py-0.5 text-[10px] font-medium text-white">
                                      <BadgeCheck className="size-3" /> Verified OEM Sync
                                    </span>
                                  ) : rec.source === "partner_portal" ? (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-[#CFD9B5] bg-[#EDF1E1] px-2 py-0.5 text-[10px] font-medium text-[#55692A]">
                                      <BadgeCheck className="size-3" /> Verified Partner
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center rounded-full border border-[#E4DDD0] bg-[#F1ECE2] px-2 py-0.5 text-[10px] text-[#695C50]">
                                      Self-logged
                                    </span>
                                  )}

                                  {catMeta && rec.source !== "user" && (
                                    <span className={`rounded-full border px-2 py-0.5 text-[10px] ${catMeta.badgeClass}`}>
                                      {catMeta.shortLabel}
                                    </span>
                                  )}

                                  {isHighlighted && (
                                    <span className="rounded-full bg-[#FEC868] px-2 py-0.5 text-[10px] font-medium text-[#473C33]">
                                      Just arrived
                                    </span>
                                  )}
                                </div>

                                <h3 className="mt-1.5 text-[14px] font-medium text-[#473C33]">
                                  {rec.title}
                                </h3>
                                <p className="text-[12px] text-[#695C50]">{rec.workshop}</p>
                              </div>

                              <div className="text-right">
                                <p className="pg-num text-[15px] font-medium text-[#473C33]">
                                  {formatInr(rec.amount)}
                                </p>
                                <p className="text-[11px] text-[#695C50]">{rec.date}</p>
                              </div>
                            </div>

                            {/* Line items */}
                            <ul className="mt-2.5 flex flex-wrap gap-1.5">
                              {rec.items.map((item, idx) => (
                                <li
                                  key={idx}
                                  className="rounded-md bg-[#F9F6F0] border border-[#E4DDD0] px-2 py-0.5 text-[11px] text-[#473C33]"
                                >
                                  {item}
                                </li>
                              ))}
                            </ul>

                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4DDD0] pt-2.5 text-[11px] text-[#695C50]">
                              <div className="flex flex-wrap items-center gap-3">
                                <span className="pg-num">
                                  {rec.odometerKm.toLocaleString("en-IN")} km
                                </span>
                                <span
                                  className={
                                    rec.resetsInterval ? "text-[#55692A] font-medium" : "text-[#695C50]"
                                  }
                                >
                                  {rec.resetsInterval ? "• Resets service interval" : "• Record only"}
                                </span>
                              </div>

                              {rec.attachment && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewRecord(rec)}
                                  className="inline-flex items-center gap-1 rounded-md border border-[#D2C9B8] bg-[#F9F6F0] px-2.5 py-1 text-[11px] font-medium text-[#473C33] hover:bg-[#EDF1E1] cursor-pointer"
                                >
                                  <FileText className="size-3 text-[#5F7536]" />
                                  View bill
                                  <ChevronRight className="size-3" />
                                </button>
                              )}
                            </div>
                          </article>
                        );
                      })}
                  </div>
                )}

                {/* Customer Vehicle Pass & Consent Settings */}
                {customerTab === "pass" && (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row items-center gap-4 rounded-xl border border-[#E4DDD0] bg-white p-4">
                      <VehicleQrGraphic code={customerVehicle.passCode} />
                      <div className="space-y-1.5 text-center sm:text-left">
                        <p className="text-[11px] uppercase tracking-[0.08em] text-[#55692A] font-medium">
                          Vehicle Service Pass
                        </p>
                        <h3 className="rg-title text-[16px] text-[#473C33]">
                          Show at service desk — zero typing
                        </h3>
                        <p className="text-[12px] text-[#695C50]">
                          Shops scan this code (or enter <span className="pg-plate">{customerVehicle.regNumber}</span>) to attach verified invoices straight to {customerVehicle.nickname}. VIN masked: <span className="font-mono text-[11px]">{customerVehicle.vinMasked}</span>
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#E4DDD0] bg-white p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E4DDD0]">
                        <div>
                          <p className="text-[13px] font-medium text-[#473C33]">
                            Auto-accept linked shops
                          </p>
                          <p className="text-[11px] text-[#695C50]">
                            When on, trusted dealers push bills silently into your history.
                          </p>
                        </div>
                        <Switch
                          checked={state.autoAcceptLinked}
                          onCheckedChange={(checked) =>
                            setState((prev) => ({ ...prev, autoAcceptLinked: checked }))
                          }
                        />
                      </div>

                      <p className="text-[11px] uppercase tracking-[0.08em] text-[#695C50] font-medium">
                        Linked providers for {customerVehicle.nickname}
                      </p>
                      <div className="space-y-2">
                        {state.providers.map((p) => {
                          const linked = customerVehicle.linkedProviderIds.includes(p.id);
                          return (
                            <div
                              key={p.id}
                              className="flex items-center justify-between gap-2 rounded-lg border border-[#E4DDD0] bg-[#F9F6F0] px-3 py-2"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <CategoryIcon category={p.category} className="size-4 text-[#5F7536] shrink-0" />
                                <div className="min-w-0">
                                  <p className="truncate text-[12px] font-medium text-[#473C33]">
                                    {p.name}
                                  </p>
                                  <p className="text-[10px] text-[#695C50]">
                                    {CATEGORY_META[p.category].label} · {linked ? "Auto-adds bills" : "Asks 1-tap approval"}
                                  </p>
                                </div>
                              </div>
                              <Switch
                                checked={linked}
                                onCheckedChange={() => toggleLinkedProvider(customerVehicle, p.id)}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </main>

      {/* Bill Preview Modal */}
      <Dialog open={Boolean(previewRecord)} onOpenChange={(open) => !open && setPreviewRecord(null)}>
        <DialogContent className="max-w-lg bg-[#FAF7F2] border-[#E4DDD0]">
          <DialogHeader>
            <DialogTitle className="rg-title text-[17px] text-[#473C33]">
              {previewRecord?.title}
            </DialogTitle>
            <DialogDescription className="text-[12px] text-[#695C50]">
              {previewRecord?.workshop} · {previewRecord?.date}
            </DialogDescription>
          </DialogHeader>

          {previewRecord && (
            <div className="space-y-3">
              {previewRecord.attachment?.objectUrl &&
              previewRecord.attachment.mimeType.startsWith("image/") ? (
                <img
                  src={previewRecord.attachment.objectUrl}
                  alt={previewRecord.attachment.name}
                  className="max-h-80 w-full rounded-lg border border-[#E4DDD0] object-contain bg-white"
                />
              ) : previewRecord.attachment?.objectUrl &&
                previewRecord.attachment.mimeType === "application/pdf" ? (
                <iframe
                  src={previewRecord.attachment.objectUrl}
                  title={previewRecord.attachment.name}
                  className="h-80 w-full rounded-lg border border-[#E4DDD0] bg-white"
                />
              ) : (
                <div className="rounded-xl border border-[#E4DDD0] bg-white p-5 space-y-4">
                  <div className="flex items-start justify-between border-b border-[#E4DDD0] pb-3">
                    <div>
                      <p className="text-[14px] font-medium text-[#473C33]">
                        {previewRecord.workshop}
                      </p>
                      <p className="text-[11px] text-[#695C50]">
                        Demo Tax Invoice · {previewRecord.attachment?.invoiceNumber ?? "INV-DEMO"}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#EDF1E1] px-2 py-0.5 text-[10px] font-medium text-[#55692A]">
                      <BadgeCheck className="size-3" /> Verified
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[12px]">
                    <div>
                      <p className="text-[10px] uppercase text-[#695C50]">Vehicle</p>
                      <p className="font-medium text-[#473C33]">
                        {state.vehicles.find((v) => v.id === previewRecord.vehicleId)?.regNumber}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] uppercase text-[#695C50]">Odometer</p>
                      <p className="pg-num font-medium text-[#473C33]">
                        {previewRecord.odometerKm.toLocaleString("en-IN")} km
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5 border-t border-b border-[#E4DDD0] py-3">
                    {previewRecord.items.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between text-[12px]">
                        <span className="text-[#473C33]">{item}</span>
                        <span className="text-[11px] text-[#695C50]">Included</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[12px] text-[#695C50]">Total Paid (incl. GST)</span>
                    <span className="pg-num text-[18px] font-medium text-[#473C33]">
                      {formatInr(previewRecord.amount)}
                    </span>
                  </div>

                  {previewRecord.notes && (
                    <p className="rounded-lg bg-[#F9F6F0] px-3 py-2 text-[11px] text-[#695C50]">
                      {previewRecord.notes}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
