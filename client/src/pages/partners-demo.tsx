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
  KeyRound,
  Link2,
  Lock,
  LogIn,
  Megaphone,
  Play,
  Plus,
  QrCode,
  Repeat,
  RotateCcw,
  ScanLine,
  Search,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Upload,
  UserCheck,
  Users,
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
  generateClaimToken,
  generateInvoiceNumber,
  loadDemoState,
  normalizePlate,
  saveDemoState,
  type BillPreset,
  type DemoBillAttachment,
  type DemoProvider,
  type DemoServiceRecord,
  type DemoSharedBill,
  type DemoState,
  type DemoVehicle,
  type ProviderCategory,
} from "@/lib/partner-demo-data";
import { ShareBillDialog } from "@/components/partners/share-bill-dialog";
import { PARTNER_TOUR_STEPS, PartnerTourBanner } from "@/components/partners/partner-tour";
import { PartnerExplainerReel } from "@/components/partners/partner-explainer-reel";
import { DealerPosterPanel } from "@/components/partners/dealer-poster-tab";
import type { ShareBillCardInput } from "@/lib/share-bill-card";

type ViewMode = "split" | "partner" | "customer";
type PartnerTab = "upload" | "reach" | "poster" | "register" | "api" | "sent";
type CustomerTab = "services" | "claim" | "pass";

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
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const [videoOpen, setVideoOpen] = useState(false);
  const [posterOpen, setPosterOpen] = useState(false);

  const [activeProviderId, setActiveProviderId] = useState<string>(state.providers[0]?.id ?? "prov-honda-apex");
  const [customerVehicleId, setCustomerVehicleId] = useState<string>(state.vehicles[0]?.id ?? "veh-city");

  // Partner lookup state
  const [lookupQuery, setLookupQuery] = useState<string>("PG-4829");
  const [matchedVehicleId, setMatchedVehicleId] = useState<string>("veh-city");
  const [scanAnimating, setScanAnimating] = useState(false);
  const [walkInMode, setWalkInMode] = useState(false);
  const [walkInPlate, setWalkInPlate] = useState("KA 05 AB 7788");
  const [walkInModel, setWalkInModel] = useState("Hyundai Creta SX");

  // Shareable Bill Card dialog & Customer Claim state
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [shareCardInput, setShareCardInput] = useState<ShareBillCardInput | null>(null);
  const [shareCardClaimed, setShareCardClaimed] = useState(false);
  const [activeClaimBillId, setActiveClaimBillId] = useState<string | null>(null);
  const [claimSignedIn, setClaimSignedIn] = useState(false);
  const [claimPlateInput, setClaimPlateInput] = useState("");
  const [claimVerifyInput, setClaimVerifyInput] = useState("");
  const [claimError, setClaimError] = useState<string | null>(null);

  // Bill form state
  const initialPreset = BILL_PRESETS[0];
  const [billTitle, setBillTitle] = useState(initialPreset.title);
  const [billAmount, setBillAmount] = useState(String(initialPreset.amount));
  const [billOdo, setBillOdo] = useState(String(30000));
  const [billDate, setBillDate] = useState("2026-12-30");
  const [billItemsText, setBillItemsText] = useState(initialPreset.items.join("\n"));
  const [billNotes, setBillNotes] = useState(initialPreset.notes);
  const [billNextVisitHook, setBillNextVisitHook] = useState(
    "40,000 km service due in 6 mo · Book at Apex Honda",
  );
  const [billResetsInterval, setBillResetsInterval] = useState(initialPreset.resetsInterval);
  const [shareCardNextHook, setShareCardNextHook] = useState<string | undefined>(undefined);
  const [lastClaimWin, setLastClaimWin] = useState<{
    workshop: string;
    regNumber: string;
    vehicleModel: string;
    hook: string;
    amount: number;
  } | null>(null);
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

  // Reach New (Unknown Customer Discovery) state
  type CampaignType = "idle_bay" | "service_due" | "inspection_camp" | "group_unlock";
  interface DemoCampaign {
    id: string;
    type: CampaignType;
    typeLabel: string;
    providerId: string;
    workshop: string;
    title: string;
    perk: string;
    segmentLabel: string;
    targetMake: "all" | "honda" | "toyota";
    matchedCount: number;
    estTicket: number;
    spotsLeft: number;
    claimedByCustomer: boolean;
    dismissedByCustomer: boolean;
    createdAt: string;
  }
  const [campType, setCampType] = useState<CampaignType>("idle_bay");
  const [campMake, setCampMake] = useState<"all" | "honda" | "toyota">("all");
  const [campArea, setCampArea] = useState("Indiranagar · 5 km");
  const [campTitle, setCampTitle] = useState("2 Empty Bays Thu 11am–3pm · 25% Off");
  const [campPerk, setCampPerk] = useState("Free 15-point brake & fluid inspection included");
  const [campaigns, setCampaigns] = useState<DemoCampaign[]>([
    {
      id: "camp-seed-1",
      type: "service_due",
      typeLabel: "Service-Due Match",
      providerId: "prov-torqueworks",
      workshop: "TorqueWorks FNG Garage",
      title: "₹750 off 30k Periodic Service",
      perk: "Verified parts + free pickup within 4 km",
      segmentLabel: "Cars due within 2,000 km · Koramangala",
      targetMake: "all",
      matchedCount: 18,
      estTicket: 5800,
      spotsLeft: 5,
      claimedByCustomer: false,
      dismissedByCustomer: false,
      createdAt: "2026-12-31T09:00:00.000Z",
    },
  ]);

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
  const unclaimedBills = useMemo(
    () => state.sharedBills.filter((b) => b.claimStatus === "unclaimed"),
    [state.sharedBills],
  );

  const sentByPartner = useMemo(
    () =>
      state.records
        .filter((r) => r.source !== "user")
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [state.records],
  );

  const partnerStats = useMemo(() => {
    const acceptedPartnerRecords = state.records.filter(
      (r) => r.source !== "user" && r.status === "accepted",
    );
    const connectedCars = new Set(acceptedPartnerRecords.map((r) => r.vehicleId)).size;
    const armedFollowUps = acceptedPartnerRecords.filter((r) => Boolean(r.nextVisitHook));
    const estRepeatValue = armedFollowUps.reduce(
      (sum, r) => sum + Math.round(r.amount * 0.85),
      0,
    );
    const cardsSent = state.sharedBills.length;
    const cardsClaimed = state.sharedBills.filter((b) => b.claimStatus === "claimed").length;
    const newLeadsClaimed = campaigns.filter((c) => c.claimedByCustomer).length;
    const newLeadValue = campaigns
      .filter((c) => c.claimedByCustomer)
      .reduce((sum, c) => sum + c.estTicket, 0);
    return {
      connectedCars,
      armedFollowUps,
      estRepeatValue: estRepeatValue + newLeadValue,
      cardsSent,
      cardsClaimed,
      newLeadsClaimed,
    };
  }, [state.records, state.sharedBills, campaigns]);

  const CAMPAIGN_OPTIONS: {
    id: CampaignType;
    label: string;
    shortDesc: string;
    defaultTitle: string;
    defaultPerk: string;
    estTicket: number;
    baseReach: number;
  }[] = [
    {
      id: "idle_bay",
      label: "Idle-Bay Flash Drop",
      shortDesc: "Fill dead Tue–Thu bays with cars actually due this week",
      defaultTitle: "2 Empty Bays Thu 11am–3pm · 25% Off",
      defaultPerk: "Free 15-point brake & fluid inspection included",
      estTicket: 4200,
      baseReach: 14,
    },
    {
      id: "service_due",
      label: "Service-Due Match",
      shortDesc: "Show offer only when an unknown car hits service km/date",
      defaultTitle: "₹750 Off Your Next Periodic Service",
      defaultPerk: "Itemized verified bill + 6-mo follow-up reminder",
      estTicket: 6500,
      baseReach: 22,
    },
    {
      id: "inspection_camp",
      label: "Free Inspection Camp",
      shortDesc: "OEM or specialist FNG diagnostic camp (converts to repairs)",
      defaultTitle: "Free Monsoon Brake & AC Checkup",
      defaultPerk: "Written health report sent straight to your garage",
      estTicket: 5200,
      baseReach: 31,
    },
    {
      id: "group_unlock",
      label: "Apartment / Club Drop",
      shortDesc: "Unlocks discounted rate once 10 cars in an area join",
      defaultTitle: "Weekend Wash & Sealant Pop-Up (₹499)",
      defaultPerk: "Unlocks once 10 neighbours in your society join",
      estTicket: 2800,
      baseReach: 45,
    },
  ];

  const selectedCampOption =
    CAMPAIGN_OPTIONS.find((o) => o.id === campType) ?? CAMPAIGN_OPTIONS[0];
  const estimatedAnonymousReach =
    selectedCampOption.baseReach - (campMake === "all" ? 0 : 9);

  function handleLaunchCampaign() {
    const segMake =
      campMake === "honda"
        ? "Honda owners"
        : campMake === "toyota"
          ? "Toyota owners"
          : "All matching cars";
    const nextCamp: DemoCampaign = {
      id: `camp-${Date.now()}`,
      type: campType,
      typeLabel: selectedCampOption.label,
      providerId: activeProvider.id,
      workshop: activeProvider.name,
      title: campTitle.trim() || selectedCampOption.defaultTitle,
      perk: campPerk.trim() || selectedCampOption.defaultPerk,
      segmentLabel: `${segMake} · ${campArea} (0 PII shared)`,
      targetMake: campMake,
      matchedCount: estimatedAnonymousReach,
      estTicket: selectedCampOption.estTicket,
      spotsLeft: campType === "group_unlock" ? 10 : 4,
      claimedByCustomer: false,
      dismissedByCustomer: false,
      createdAt: new Date().toISOString(),
    };
    setCampaigns((prev) => [nextCamp, ...prev]);
    setCustomerTab("services");
    toast({
      title: `Sent anonymously to ${nextCamp.matchedCount} owners`,
      description: "Zero names, phones, or plates exposed — check the Customer Side perk banner.",
    });
  }

  function handleClaimCampaignSpot(campId: string) {
    const camp = campaigns.find((c) => c.id === campId);
    if (!camp) return;
    setCampaigns((prev) =>
      prev.map((c) =>
        c.id === campId
          ? { ...c, claimedByCustomer: true, spotsLeft: Math.max(0, c.spotsLeft - 1) }
          : c,
      ),
    );
    toast({
      title: `Spot booked with ${camp.workshop} (demo)`,
      description: `First time your plate is shared — only because YOU opted in. Partner ROI updated (+${formatInr(camp.estTicket)}).`,
    });
  }

  function handleDismissCampaign(campId: string) {
    setCampaigns((prev) =>
      prev.map((c) => (c.id === campId ? { ...c, dismissedByCustomer: true } : c)),
    );
  }

  const customerVisibleCampaigns = useMemo(() => {
    const modelLower = customerVehicle.model.toLowerCase();
    return campaigns.filter((c) => {
      if (c.dismissedByCustomer) return false;
      if (c.targetMake === "honda") return modelLower.includes("honda");
      if (c.targetMake === "toyota") return modelLower.includes("toyota");
      return true;
    });
  }, [campaigns, customerVehicle.model]);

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
      setWalkInMode(false);
      setMatchedVehicleId(hit.id);
      setBillOdo(String(hit.odoKm + 250));
    } else if (normalizePlate(query).length >= 6) {
      setWalkInMode(true);
      setWalkInPlate(query.toUpperCase());
    }
  }

  function toShareCardFromSharedBill(bill: DemoSharedBill): ShareBillCardInput {
    const provider = state.providers.find((p) => p.id === bill.providerId);
    const verifiedLabel =
      bill.category === "oem"
        ? "Verified OEM"
        : provider?.verified
          ? "Verified Partner"
          : "Pocket Garage Bill";
    return {
      workshop: bill.workshop,
      category: bill.category,
      verifiedLabel,
      city: bill.city,
      title: bill.title,
      date: bill.date,
      odometerKm: bill.odometerKm,
      amount: bill.amount,
      regNumber: bill.regNumber,
      vehicleModel: bill.vehicleModel,
      items: bill.items,
      resetsInterval: bill.resetsInterval,
      invoiceNumber: bill.invoiceNumber,
      claimToken: bill.claimToken,
    };
  }

  function toShareCardFromRecord(rec: DemoServiceRecord): ShareBillCardInput {
    const veh = state.vehicles.find((v) => v.id === rec.vehicleId);
    const provider = getProvider(rec.providerId);
    const verifiedLabel =
      rec.source === "oem_api"
        ? "Verified OEM"
        : rec.source === "partner_portal"
          ? "Verified Partner"
          : "Owner Logged";
    return {
      workshop: rec.workshop,
      category: rec.category,
      verifiedLabel,
      city: provider?.city || "Bengaluru",
      title: rec.title,
      date: rec.date,
      odometerKm: rec.odometerKm,
      amount: rec.amount,
      regNumber: veh?.regNumber || "KA 03 MN 4829",
      vehicleModel: veh?.model || "Vehicle",
      items: rec.items,
      resetsInterval: rec.resetsInterval,
      invoiceNumber: rec.attachment?.invoiceNumber || "INV-DEMO",
    };
  }

  function openShareCardForBill(bill: DemoSharedBill) {
    setShareCardInput(toShareCardFromSharedBill(bill));
    setShareCardClaimed(bill.claimStatus === "claimed");
    setShareCardNextHook(bill.nextVisitHook);
    setActiveClaimBillId(bill.id);
    setShareDialogOpen(true);
  }

  function openClaimFlowForBill(bill: DemoSharedBill) {
    setActiveClaimBillId(bill.id);
    setClaimPlateInput(bill.regNumber);
    setClaimVerifyInput(bill.claimToken);
    setClaimError(null);
    setClaimSignedIn(false);
    setCustomerTab("claim");
    if (viewMode === "partner") setViewMode("split");
  }

  function handleGenerateShareableCard() {
    const amount = Math.max(0, Number(billAmount) || 0);
    const odo = Math.max(0, Number(billOdo) || (walkInMode ? 24000 : matchedVehicle.odoKm));
    const items = billItemsText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    const regDisplay = walkInMode
      ? walkInPlate.trim().toUpperCase() || "KA 05 AB 7788"
      : matchedVehicle.regNumber;
    const regKey = normalizePlate(regDisplay);
    if (regKey.length < 4) {
      toast({ title: "Enter a valid vehicle number plate", variant: "destructive" });
      return;
    }

    const vehicleModel = walkInMode
      ? walkInModel.trim() || "Customer Vehicle"
      : matchedVehicle.model;
    const invoiceNumber = generateInvoiceNumber(activeProvider);
    const claimToken = generateClaimToken(regKey);

    const newSharedBill: DemoSharedBill = {
      id: `sb-${Date.now()}`,
      claimToken,
      providerId: activeProvider.id,
      workshop: activeProvider.name,
      category: activeProvider.category,
      city: activeProvider.city,
      vehicleModel,
      regNumber: regDisplay,
      regKey,
      title: billTitle.trim() || "Service Visit",
      date: billDate,
      odometerKm: odo,
      amount,
      items: items.length > 0 ? items : ["General service & inspection"],
      resetsInterval: billResetsInterval,
      invoiceNumber,
      notes: billNotes.trim() || undefined,
      nextVisitHook:
        billNextVisitHook.trim() || `Next checkup recommended · Book at ${activeProvider.name}`,
      attachmentName: uploadedFile?.name ?? `${activeProvider.name.replace(/\s+/g, "-")}-${billDate}.pdf`,
      attachmentMimeType: uploadedFile?.mimeType ?? "application/pdf",
      attachmentObjectUrl: uploadedFile?.objectUrl,
      claimStatus: "unclaimed",
      createdAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      sharedBills: [newSharedBill, ...prev.sharedBills],
    }));
    openShareCardForBill(newSharedBill);
    toast({
      title: "Shareable bill card generated",
      description: `Send PNG or WhatsApp link for ${regDisplay} — zero app account required to preview.`,
    });
  }

  function handleClaimSharedBill(e: React.FormEvent) {
    e.preventDefault();
    setClaimError(null);

    if (!claimSignedIn) {
      setClaimError("Sign in first so we can save this verified bill to your account.");
      return;
    }

    const normalizedInput = normalizePlate(claimPlateInput);
    if (normalizedInput.length < 4) {
      setClaimError("Enter your vehicle registration number (e.g., KA 05 AB 7788).");
      return;
    }

    const bill = state.sharedBills.find(
      (b) => b.claimStatus === "unclaimed" && b.regKey === normalizedInput && (!activeClaimBillId || b.id === activeClaimBillId),
    ) ?? state.sharedBills.find(
      (b) => b.claimStatus === "unclaimed" && b.regKey === normalizedInput,
    );

    if (!bill) {
      setClaimError(
        `No unclaimed bill found for ${normalizedInput}. Check the number plate or generate one from the Partner Side.`,
      );
      return;
    }

    const proof = claimVerifyInput.trim().toUpperCase();
    const matchesToken = proof === bill.claimToken.toUpperCase();
    const matchesInvoice = proof === bill.invoiceNumber.toUpperCase();
    if (!matchesToken && !matchesInvoice) {
      setClaimError(
        "Ownership check failed. Enter the private WhatsApp claim token OR exact Invoice # printed on your receipt.",
      );
      return;
    }

    // Match existing vehicle by normalized plate, or auto-register the walk-in vehicle!
    const existingVeh = state.vehicles.find((v) => normalizePlate(v.regNumber) === bill.regKey);
    const targetVehicleId = existingVeh ? existingVeh.id : `veh-${Date.now()}`;
    const shortNick = bill.vehicleModel.split(/\s+/).slice(-2).join(" ");

    const newRecord: DemoServiceRecord = {
      id: `rec-claim-${Date.now()}`,
      vehicleId: targetVehicleId,
      title: bill.title,
      category: bill.category,
      date: bill.date,
      odometerKm: bill.odometerKm,
      amount: bill.amount,
      workshop: bill.workshop,
      providerId: bill.providerId,
      items: bill.items,
      resetsInterval: bill.resetsInterval,
      source: bill.category === "oem" ? "oem_api" : "partner_portal",
      status: "accepted",
      autoAdded: false,
      createdAt: new Date().toISOString(),
      attachment: {
        name: bill.attachmentName,
        mimeType: bill.attachmentMimeType,
        objectUrl: bill.attachmentObjectUrl,
        invoiceNumber: bill.invoiceNumber,
        isUploadedFile: Boolean(bill.attachmentObjectUrl),
      },
      notes: bill.notes
        ? `${bill.notes} · Claimed via verified WhatsApp link`
        : "Claimed via verified WhatsApp link & vehicle plate match.",
      nextVisitHook:
        bill.nextVisitHook || `Next recommended visit · Book at ${bill.workshop}`,
    };

    const nextVehicles: DemoVehicle[] = existingVeh
      ? state.vehicles.map((v) =>
          v.id !== existingVeh.id
            ? v
            : {
                ...v,
                odoKm: Math.max(v.odoKm, bill.odometerKm),
                lastServiceKm: bill.resetsInterval ? bill.odometerKm : v.lastServiceKm,
                lastServiceDate: bill.resetsInterval ? bill.date : v.lastServiceDate,
                nextServiceKm: bill.resetsInterval ? bill.odometerKm + v.serviceIntervalKm : v.nextServiceKm,
              },
        )
      : [
          ...state.vehicles,
          {
            id: targetVehicleId,
            ownerName: "Aarav Nair",
            ownerEmail: "aarav.nair@example.com",
            nickname: shortNick,
            model: bill.vehicleModel,
            year: bill.date.slice(0, 4),
            regNumber: bill.regNumber,
            passCode: `PG-${bill.regKey.slice(-4)}`,
            vinMasked: "VERIFIED•ON•CLAIM",
            odoKm: bill.odometerKm,
            lastServiceKm: bill.resetsInterval ? bill.odometerKm : 0,
            lastServiceDate: bill.resetsInterval ? bill.date : "",
            serviceIntervalKm: 10000,
            serviceIntervalMonths: 12,
            nextServiceKm: bill.odometerKm + 10000,
            fuelType: "Petrol",
            linkedProviderIds: [bill.providerId],
          },
        ];

    setState((prev) => ({
      ...prev,
      vehicles: nextVehicles,
      records: [newRecord, ...prev.records],
      sharedBills: prev.sharedBills.map((b) =>
        b.id === bill.id
          ? {
              ...b,
              claimStatus: "claimed",
              claimedVehicleId: targetVehicleId,
              claimedAt: new Date().toISOString(),
            }
          : b,
      ),
      notifications: [
        {
          id: `notif-${Date.now()}`,
          vehicleId: targetVehicleId,
          title: `Claimed verified bill from ${bill.workshop}`,
          message: existingVeh
            ? `${bill.title} (${formatInr(bill.amount)}) added to ${existingVeh.nickname}.`
            : `Registered ${bill.vehicleModel} (${bill.regNumber}) and unlocked your full PDF bill!`,
          createdAt: new Date().toISOString(),
          read: false,
          kind: "approved",
        },
        ...prev.notifications,
      ],
    }));

    setCustomerVehicleId(targetVehicleId);
    setActiveClaimBillId(null);
    setClaimVerifyInput("");
    setHighlightedRecordId(newRecord.id);
    setLastClaimWin({
      workshop: bill.workshop,
      regNumber: bill.regNumber,
      vehicleModel: bill.vehicleModel,
      hook: bill.nextVisitHook || `Next recommended visit · Book at ${bill.workshop}`,
      amount: bill.amount,
    });
    setPartnerTab("sent");
    setCustomerTab("services");

    toast({
      title: existingVeh ? "Bill claimed into your garage!" : "Vehicle registered & bill unlocked!",
      description: `${bill.workshop} now has an armed follow-up alert on ${bill.regNumber} for repeat visits.`,
    });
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

  function defaultHookForCategory(cat: ProviderCategory, shopName: string) {
    switch (cat) {
      case "oem":
        return `Next periodic service in 6 mo · Book at ${shopName}`;
      case "detailing":
        return `6-month ceramic top-up & inspection due · Book at ${shopName}`;
      case "wash":
        return `Wash pass: 4 of 5 remaining · Next wash at ${shopName}`;
      case "tyre":
        return `Alignment & tread check in 5,000 km · Book at ${shopName}`;
      case "fng":
      default:
        return `Brake & fluid recheck in 5,000 km · Book at ${shopName}`;
    }
  }

  function applyPreset(preset: BillPreset) {
    setBillTitle(preset.title);
    setBillAmount(String(preset.amount));
    setBillOdo(String(matchedVehicle.odoKm + preset.odoDelta));
    setBillItemsText(preset.items.join("\n"));
    setBillNotes(preset.notes);
    const provider = state.providers.find((p) => p.id === preset.recommendedProviderId);
    setBillNextVisitHook(
      defaultHookForCategory(preset.category, provider?.name || activeProvider.name),
    );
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
      nextVisitHook:
        billNextVisitHook.trim() ||
        defaultHookForCategory(activeProvider.category, activeProvider.name),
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
    setWalkInMode(false);
    setWalkInPlate("KA 05 AB 7788");
    setWalkInModel("Hyundai Creta SX");
    setClaimSignedIn(false);
    setClaimPlateInput("");
    setClaimVerifyInput("");
    setClaimError(null);
    setActiveClaimBillId(null);
    setUploadedFile(null);
    setLastApiResponse(null);
    setLastClaimWin(null);
    setShareCardNextHook(undefined);
    setPartnerTab("upload");
    setCustomerTab("services");
    setTourOpen(false);
    setTourStep(0);
    toast({ title: "Demo reset", description: "Restored sample OEMs, shops, and vehicles." });
  }

  function goToTourStep(nextIndex: number) {
    const clamped = Math.max(0, Math.min(PARTNER_TOUR_STEPS.length - 1, nextIndex));
    setTourStep(clamped);
    setViewMode("split");

    const stepId = PARTNER_TOUR_STEPS[clamped].id;
    switch (stepId) {
      case "intro":
        setWalkInMode(false);
        setPartnerTab("upload");
        setCustomerTab("services");
        break;
      case "share-card":
        setWalkInMode(true);
        setWalkInPlate("KA 05 AB 7788");
        setWalkInModel("Hyundai Creta SX");
        setPartnerTab("upload");
        setCustomerTab("services");
        break;
      case "claim": {
        const pending = state.sharedBills.find((b) => b.claimStatus === "unclaimed");
        setPartnerTab("sent");
        setCustomerTab("claim");
        if (pending) {
          setActiveClaimBillId(pending.id);
          setClaimPlateInput(pending.regNumber);
          setClaimVerifyInput(pending.claimToken);
          setClaimError(null);
        }
        break;
      }
      case "roi":
        setPartnerTab("sent");
        setCustomerTab("services");
        break;
      case "reach-new":
        setPartnerTab("reach");
        setCustomerTab("services");
        break;
      case "oem-dms":
        setWalkInMode(false);
        setActiveProviderId("prov-honda-apex");
        setPartnerTab("api");
        setCustomerTab("services");
        break;
      case "trust":
        setPartnerTab("upload");
        setCustomerTab("pass");
        break;
    }
  }

  function handleTourAction(stepId: string) {
    switch (stepId) {
      case "share-card": {
        const pending = state.sharedBills.find((b) => b.claimStatus === "unclaimed");
        if (pending) openShareCardForBill(pending);
        else handleGenerateShareableCard();
        break;
      }
      case "claim": {
        setClaimSignedIn(true);
        const pending = state.sharedBills.find((b) => b.claimStatus === "unclaimed");
        if (pending) {
          setActiveClaimBillId(pending.id);
          setClaimPlateInput(pending.regNumber);
          setClaimVerifyInput(pending.claimToken);
          toast({
            title: "Signed in & link pre-loaded",
            description: "Now click 'Verify & Claim Bill into Garage' on the right!",
          });
        } else {
          toast({
            title: "All sample bills already claimed",
            description: "Click Reset in the top bar or generate a new Share Bill Card.",
          });
        }
        break;
      }
      case "roi":
        setPartnerTab("sent");
        setCustomerTab("services");
        toast({
          title: "Look at the Partner ROI Strip",
          description: "Connected Cars, Armed Follow-ups, and Repeat Pipeline live-track every claim.",
        });
        break;
      case "reach-new":
        handleLaunchCampaign();
        break;
      case "oem-dms":
        handleSimulateDmsPush();
        break;
    }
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
              onClick={() => setPosterOpen(true)}
              className="h-8 border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
            >
              <QrCode className="size-3.5" />
              <span className="hidden sm:inline">Poster</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setVideoOpen(true)}
              className="h-8 border-[#FEC868] bg-[#FEC868] text-[#473C33] hover:bg-[#f5bd58] font-medium"
            >
              <Play className="size-3.5" />
              <span className="hidden sm:inline">Pitch Video</span>
            </Button>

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
        <PartnerExplainerReel />
        <PartnerTourBanner
          open={tourOpen}
          stepIndex={tourStep}
          onStart={() => {
            setTourOpen(true);
            goToTourStep(0);
          }}
          onClose={() => setTourOpen(false)}
          onGoToStep={goToTourStep}
          onTriggerAction={handleTourAction}
        />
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

                {/* Live Partner ROI Strip */}
                <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="rounded-lg border border-[#E4DDD0] bg-white px-2.5 py-2">
                    <p className="text-[10px] uppercase tracking-[0.06em] text-[#695C50]">
                      Connected Cars
                    </p>
                    <p className="pg-num text-[16px] font-medium text-[#473C33]">
                      {partnerStats.connectedCars}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#CFD9B5] bg-[#EDF1E1]/70 px-2.5 py-2">
                    <p className="text-[10px] uppercase tracking-[0.06em] text-[#55692A]">
                      Alerts Armed
                    </p>
                    <p className="pg-num text-[16px] font-medium text-[#55692A]">
                      {partnerStats.armedFollowUps.length}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#E4DDD0] bg-white px-2.5 py-2">
                    <p className="text-[10px] uppercase tracking-[0.06em] text-[#695C50]">
                      Cards Claimed
                    </p>
                    <p className="pg-num text-[16px] font-medium text-[#473C33]">
                      {partnerStats.cardsClaimed}/{partnerStats.cardsSent}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#EFCBA9] bg-[#FAECE0]/70 px-2.5 py-2">
                    <p className="text-[10px] uppercase tracking-[0.06em] text-[#9B4E19]">
                      Repeat Pipeline
                    </p>
                    <p className="pg-num text-[16px] font-medium text-[#9B4E19]">
                      {formatInr(partnerStats.estRepeatValue)}
                    </p>
                  </div>
                </div>

                {/* Partner sub-tabs */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: "upload", label: "Send Bill", icon: Upload },
                      { id: "reach", label: "Reach New", icon: Megaphone },
                      { id: "poster", label: "Poster", icon: QrCode },
                      { id: "register", label: "Register Shop", icon: Plus },
                      { id: "api", label: "OEM API / DMS", icon: Code2 },
                      { id: "sent", label: `Sent (${sentByPartner.length + state.sharedBills.length})`, icon: Clock },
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

                    {/* Matched vehicle summary OR Walk-in / New customer plate */}
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E4DDD0] bg-white px-3 py-2.5">
                      {!walkInMode ? (
                        <>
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

                          <div className="flex items-center gap-2">
                            {willAutoAccept ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[#CFD9B5] bg-[#EDF1E1] px-2.5 py-0.5 text-[11px] font-medium text-[#55692A]">
                                <Link2 className="size-3" /> Linked · auto-adds
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[#EFCBA9] bg-[#FAECE0] px-2.5 py-0.5 text-[11px] font-medium text-[#9B4E19]">
                                <ShieldCheck className="size-3" /> Unlinked · asks approval
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setWalkInMode(true);
                                setLookupQuery(walkInPlate);
                              }}
                              className="text-[11px] text-[#55692A] underline-offset-2 hover:underline cursor-pointer"
                            >
                              New walk-in?
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="w-full space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#EFCBA9] bg-[#FAECE0] px-2.5 py-0.5 text-[11px] font-medium text-[#9B4E19]">
                              <Share2 className="size-3" /> Not on Pocket Garage yet — share bill card on WhatsApp
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setWalkInMode(false);
                                setLookupQuery(matchedVehicle.passCode);
                              }}
                              className="text-[11px] text-[#695C50] hover:text-[#473C33] cursor-pointer"
                            >
                              Back to registered
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <Input
                              value={walkInPlate}
                              onChange={(e) => setWalkInPlate(e.target.value.toUpperCase())}
                              placeholder="Vehicle plate (e.g., KA 05 AB 7788)"
                              className="h-8 bg-[#F9F6F0] border-[#D2C9B8] font-mono text-[12px]"
                            />
                            <Input
                              value={walkInModel}
                              onChange={(e) => setWalkInModel(e.target.value)}
                              placeholder="Model (e.g., Hyundai Creta SX)"
                              className="h-8 bg-[#F9F6F0] border-[#D2C9B8] text-[12px]"
                            />
                          </div>
                        </div>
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
                      <div className="sm:col-span-2">
                        <Label htmlFor="bill-hook" className="text-[12px] text-[#55692A] flex items-center gap-1.5 font-medium">
                          <Repeat className="size-3.5" />
                          Next-visit hook (what brings the customer back to you)
                        </Label>
                        <Input
                          id="bill-hook"
                          value={billNextVisitHook}
                          onChange={(e) => setBillNextVisitHook(e.target.value)}
                          placeholder="e.g., Rear tyres at 40% — recheck at 48,000 km"
                          className="mt-1 h-9 bg-[#EDF1E1]/40 border-[#CFD9B5] text-[12px]"
                        />
                        <p className="mt-1 text-[10px] text-[#695C50]">
                          Once the customer claims this bill, this reminder locks into their Pocket Garage alerts with your shop name.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <Button
                        type="button"
                        onClick={handleGenerateShareableCard}
                        className="w-full h-10 bg-[#FEC868] text-[#473C33] hover:bg-[#f5bd58] font-medium text-[13px]"
                      >
                        <Share2 className="size-4" />
                        Share Bill Card (WhatsApp)
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={walkInMode}
                        onClick={() => deliverBill("partner_portal")}
                        className="w-full h-10 border-[#5F7536] bg-white text-[#55692A] hover:bg-[#EDF1E1] font-medium text-[13px]"
                      >
                        <Send className="size-4" />
                        {walkInMode
                          ? "Direct push (needs account)"
                          : willAutoAccept
                            ? `Push straight to ${matchedVehicle.nickname}`
                            : `Push for 1-tap approval`}
                      </Button>
                    </div>
                  </div>
                )}

                {/* TAB: OEM-Safe Dealership Counter Poster */}
                {partnerTab === "poster" && <DealerPosterPanel />}

                {/* TAB: Reach New (Anonymous Discovery of Unknown Customers) */}
                {partnerTab === "reach" && (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-[#CFD9B5] bg-[#EDF1E1]/70 p-3 text-[12px] text-[#55692A]">
                      <strong>Acquiring unknown customers without selling their data:</strong> Pocket Garage never shares owner names, phones, or plates. You pick a <strong>vehicle-state cohort</strong>; we deliver the offer anonymously. Identity is shared <em>only if the owner taps Book Spot</em>.
                    </div>

                    {/* 4 Acquisition Mechanics */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {CAMPAIGN_OPTIONS.map((opt) => {
                        const active = campType === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setCampType(opt.id);
                              setCampTitle(opt.defaultTitle);
                              setCampPerk(opt.defaultPerk);
                            }}
                            className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                              active
                                ? "border-[#5F7536] bg-[#EDF1E1] text-[#473C33]"
                                : "border-[#E4DDD0] bg-[#F9F6F0] text-[#473C33] hover:bg-white"
                            }`}
                          >
                            <p className="text-[12px] font-medium flex items-center justify-between gap-1">
                              <span>{opt.label}</span>
                              <span className="pg-num text-[10px] text-[#55692A]">
                                ~{formatInr(opt.estTicket)}
                              </span>
                            </p>
                            <p className="mt-1 text-[11px] text-[#695C50] leading-snug">
                              {opt.shortDesc}
                            </p>
                          </button>
                        );
                      })}
                    </div>

                    {/* Audience Filter (Zero PII) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-[#E4DDD0] bg-[#F9F6F0] p-3.5">
                      <div>
                        <Label className="text-[11px] text-[#695C50]">Target vehicle make</Label>
                        <Select
                          value={campMake}
                          onValueChange={(v) => setCampMake(v as "all" | "honda" | "toyota")}
                        >
                          <SelectTrigger className="mt-1 h-8 bg-white border-[#D2C9B8] text-[12px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All models (due soon)</SelectItem>
                            <SelectItem value="honda">Honda owners only</SelectItem>
                            <SelectItem value="toyota">Toyota owners only</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label className="text-[11px] text-[#695C50]">Area / radius</Label>
                        <Input
                          value={campArea}
                          onChange={(e) => setCampArea(e.target.value)}
                          className="mt-1 h-8 bg-white border-[#D2C9B8] text-[12px]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <Label className="text-[11px] text-[#695C50]">Offer headline</Label>
                        <Input
                          value={campTitle}
                          onChange={(e) => setCampTitle(e.target.value)}
                          className="mt-1 h-8 bg-white border-[#D2C9B8] text-[12px]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <Label className="text-[11px] text-[#695C50]">Extra perk</Label>
                        <Input
                          value={campPerk}
                          onChange={(e) => setCampPerk(e.target.value)}
                          className="mt-1 h-8 bg-white border-[#D2C9B8] text-[12px]"
                        />
                      </div>

                      <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#CFD9B5] bg-white px-3 py-2 text-[11px]">
                        <span className="inline-flex items-center gap-1.5 text-[#55692A] font-medium">
                          <Users className="size-3.5" />
                          {estimatedAnonymousReach} anonymous owners matched
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#695C50]">
                          <Lock className="size-3" /> 0 names / phones / plates exposed
                        </span>
                      </div>
                    </div>

                    <Button
                      type="button"
                      onClick={handleLaunchCampaign}
                      className="w-full h-10 bg-[#FEC868] text-[#473C33] hover:bg-[#f5bd58] font-medium text-[13px]"
                    >
                      <Megaphone className="size-4" />
                      Send Anonymous Offer to {estimatedAnonymousReach} Unknown Owners
                    </Button>

                    {/* Campaign Performance */}
                    <div className="space-y-2 pt-1">
                      <p className="text-[11px] uppercase tracking-[0.08em] text-[#695C50] font-medium">
                        Live Campaign Attribution ({campaigns.length})
                      </p>
                      {campaigns.map((c) => (
                        <div
                          key={c.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4DDD0] bg-white px-3 py-2.5 text-[11px]"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[#473C33] truncate">{c.title}</p>
                            <p className="text-[#695C50] truncate">
                              {c.typeLabel} · {c.workshop} · Reached {c.matchedCount}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 font-medium ${
                              c.claimedByCustomer
                                ? "border-[#CFD9B5] bg-[#EDF1E1] text-[#55692A]"
                                : "border-[#E4DDD0] bg-[#F9F6F0] text-[#695C50]"
                            }`}
                          >
                            {c.claimedByCustomer
                              ? `Booked (+${formatInr(c.estTicket)})`
                              : `${c.spotsLeft} spots left`}
                          </span>
                        </div>
                      ))}
                    </div>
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
                  <div className="space-y-4">
                    {/* Live win banner when a customer claims a share card */}
                    {lastClaimWin && (
                      <div className="rounded-xl border border-[#5F7536] bg-[#EDF1E1] p-3.5 space-y-1.5">
                        <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#55692A]">
                          <CheckCircle2 className="size-3.5" />
                          Customer just claimed your bill — here&apos;s what {lastClaimWin.workshop} won:
                        </p>
                        <p className="text-[13px] font-medium text-[#473C33]">
                          {lastClaimWin.vehicleModel} ({lastClaimWin.regNumber}) is now connected
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#CFD9B5] bg-white px-2.5 py-0.5 text-[#55692A]">
                            <Repeat className="size-3" /> Armed: {lastClaimWin.hook}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#EFCBA9] bg-[#FAECE0] px-2.5 py-0.5 text-[#9B4E19]">
                            <Star className="size-3" /> Google review unlocked
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#CFD9B5] bg-white px-2.5 py-0.5 text-[#473C33]">
                            Est. repeat value: +{formatInr(Math.round(lastClaimWin.amount * 0.85))}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Armed Repeat Follow-Ups */}
                    {partnerStats.armedFollowUps.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-[11px] uppercase tracking-[0.08em] text-[#55692A] font-medium">
                          Armed Repeat-Visit Reminders ({partnerStats.armedFollowUps.length})
                        </p>
                        {partnerStats.armedFollowUps.slice(0, 4).map((rec) => {
                          const veh = state.vehicles.find((v) => v.id === rec.vehicleId);
                          return (
                            <div
                              key={`hook-${rec.id}`}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#CFD9B5] bg-white px-3 py-2 text-[11px]"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-[#473C33] truncate">
                                  {veh?.nickname ?? "Vehicle"} ({veh?.regNumber}) → {rec.workshop}
                                </p>
                                <p className="text-[#55692A] truncate">{rec.nextVisitHook}</p>
                              </div>
                              <span className="pg-num shrink-0 rounded-full bg-[#EDF1E1] px-2 py-0.5 text-[10px] font-medium text-[#55692A]">
                                ~{formatInr(Math.round(rec.amount * 0.85))}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Shared WhatsApp Bill Cards */}
                    {state.sharedBills.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-[11px] uppercase tracking-[0.08em] text-[#695C50] font-medium">
                          Shareable Bill Cards (WhatsApp / Link)
                        </p>
                        {state.sharedBills.map((bill) => (
                          <div
                            key={bill.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#CFD9B5] bg-[#EDF1E1]/45 px-3.5 py-2.5"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="truncate text-[13px] font-medium text-[#473C33]">
                                  {bill.title}
                                </span>
                                <span className="pg-plate text-[10px]">{bill.regNumber}</span>
                              </div>
                              <p className="text-[11px] text-[#695C50]">
                                {bill.workshop} · {bill.vehicleModel} ·{" "}
                                <span className="pg-num">{formatInr(bill.amount)}</span> · Inv{" "}
                                <span className="font-mono">{bill.invoiceNumber}</span>
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openShareCardForBill(bill)}
                                className="inline-flex items-center gap-1 rounded-md border border-[#D2C9B8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#473C33] hover:bg-[#F9F6F0] cursor-pointer"
                              >
                                <Share2 className="size-3 text-[#5F7536]" />
                                Card
                              </button>
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                                  bill.claimStatus === "claimed"
                                    ? "border-[#CFD9B5] bg-[#EDF1E1] text-[#55692A]"
                                    : "border-[#EFCBA9] bg-[#FAECE0] text-[#9B4E19]"
                                }`}
                              >
                                {bill.claimStatus === "claimed" ? "Claimed" : "Unclaimed"}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="space-y-2.5">
                      <p className="text-[11px] uppercase tracking-[0.08em] text-[#695C50] font-medium">
                        Direct Pushes & DMS Syncs
                      </p>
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
                      onClick={() => setCustomerTab("claim")}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] cursor-pointer ${
                        customerTab === "claim"
                          ? "bg-[#FEC868] text-[#473C33] font-medium"
                          : "bg-white/10 text-[#E9EEDB] hover:text-white"
                      }`}
                    >
                      <KeyRound className="size-3" />
                      Claim ({unclaimedBills.length})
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
                {/* Matched Anonymous Offer from Unknown Brand (Acquisition Loop) */}
                {customerTab === "services" && customerVisibleCampaigns.length > 0 && (
                  <div className="space-y-2">
                    {customerVisibleCampaigns.slice(0, 2).map((camp) => (
                      <div
                        key={camp.id}
                        className="rounded-xl border border-[#CFD9B5] bg-white p-3.5 space-y-2"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#EDF1E1] px-2 py-0.5 text-[10px] font-medium text-[#55692A]">
                              <Megaphone className="size-2.5" />
                              {camp.typeLabel} · Matched anonymously
                            </span>
                            <h3 className="mt-1 text-[13px] font-medium text-[#473C33]">
                              {camp.title}
                            </h3>
                            <p className="text-[11px] text-[#695C50]">
                              {camp.workshop} · {camp.perk}
                            </p>
                          </div>
                          <span className="text-[10px] text-[#695C50] shrink-0">
                            {camp.spotsLeft} left
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="inline-flex items-center gap-1 text-[10px] text-[#695C50]">
                            <Lock className="size-2.5" />
                            Shop can&apos;t see you unless you opt in
                          </span>
                          <div className="flex items-center gap-1.5">
                            {camp.claimedByCustomer ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-[#EDF1E1] px-2.5 py-1 text-[11px] font-medium text-[#55692A]">
                                <CheckCircle2 className="size-3" /> Spot reserved!
                              </span>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleDismissCampaign(camp.id)}
                                  className="rounded-md border border-[#E4DDD0] px-2 py-1 text-[11px] text-[#695C50] hover:text-[#473C33] cursor-pointer"
                                >
                                  Dismiss
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleClaimCampaignSpot(camp.id)}
                                  className="inline-flex items-center gap-1 rounded-md bg-[#5F7536] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#51652d] cursor-pointer"
                                >
                                  Opt in &amp; book spot
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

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

                            {/* Next-visit retention hook & Google review moment (visible customer <-> partner payoff) */}
                            {rec.source !== "user" && rec.nextVisitHook && (
                              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#CFD9B5] bg-[#EDF1E1]/55 px-3 py-2 text-[11px]">
                                <span className="inline-flex items-center gap-1.5 text-[#55692A] font-medium">
                                  <Repeat className="size-3 shrink-0" />
                                  {rec.nextVisitHook}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      toast({
                                        title: "Google review prompt (demo)",
                                        description: `Opens ${rec.workshop}'s Google Maps review link at peak customer happiness.`,
                                      })
                                    }
                                    className="inline-flex items-center gap-1 rounded border border-[#EFCBA9] bg-[#FAECE0] px-2 py-0.5 text-[10px] font-medium text-[#9B4E19] hover:bg-[#f6e0cc] cursor-pointer"
                                  >
                                    <Star className="size-2.5" /> Rate shop
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      toast({
                                        title: `Book next visit at ${rec.workshop} (demo)`,
                                        description: "Opens shop WhatsApp / slot booking with vehicle plate & history pre-filled.",
                                      })
                                    }
                                    className="inline-flex items-center gap-1 rounded bg-[#5F7536] px-2 py-0.5 text-[10px] font-medium text-white hover:bg-[#51652d] cursor-pointer"
                                  >
                                    Book again
                                  </button>
                                </div>
                              </div>
                            )}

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

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShareCardInput(toShareCardFromRecord(rec));
                                    setShareCardClaimed(true);
                                    setShareCardNextHook(rec.nextVisitHook);
                                    setActiveClaimBillId(null);
                                    setShareDialogOpen(true);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-md border border-[#D2C9B8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#473C33] hover:bg-[#EDF1E1] cursor-pointer"
                                >
                                  <Share2 className="size-3 text-[#5F7536]" />
                                  Share card
                                </button>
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
                            </div>
                          </article>
                        );
                      })}
                  </div>
                )}

                {/* Customer Claim Bill Flow (from WhatsApp share card) */}
                {customerTab === "claim" && (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-[#CFD9B5] bg-[#EDF1E1]/70 p-3.5 text-[12px] text-[#55692A]">
                      <strong>From WhatsApp screenshot → Verified Garage:</strong> Anyone can view the clean summary image sent by the shop. To unlock the full itemized PDF, warranty & reminders, sign in and register the vehicle number plate.
                    </div>

                    {/* Pick an unclaimed bill to simulate clicking */}
                    {unclaimedBills.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-[11px] uppercase tracking-[0.08em] text-[#695C50] font-medium">
                          Waiting to be claimed ({unclaimedBills.length})
                        </p>
                        {unclaimedBills.map((bill) => {
                          const selected = activeClaimBillId === bill.id;
                          return (
                            <div
                              key={bill.id}
                              className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 bg-white ${
                                selected ? "border-[#5F7536] ring-1 ring-[#ABC270]" : "border-[#E4DDD0]"
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="truncate text-[13px] font-medium text-[#473C33]">
                                    {bill.title}
                                  </span>
                                  <span className="pg-plate text-[10px]">{bill.regNumber}</span>
                                </div>
                                <p className="text-[11px] text-[#695C50]">
                                  {bill.workshop} · <span className="pg-num">{formatInr(bill.amount)}</span> ·{" "}
                                  <span className="font-mono">Inv {bill.invoiceNumber}</span>
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openShareCardForBill(bill)}
                                  className="inline-flex items-center gap-1 rounded-md border border-[#D2C9B8] bg-[#F9F6F0] px-2 py-1 text-[11px] text-[#473C33] hover:bg-[#EDF1E1] cursor-pointer"
                                >
                                  <Share2 className="size-3 text-[#5F7536]" /> Card
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveClaimBillId(bill.id);
                                    setClaimPlateInput(bill.regNumber);
                                    setClaimVerifyInput(bill.claimToken);
                                    setClaimError(null);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-md bg-[#5F7536] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#51652d] cursor-pointer"
                                >
                                  Load link
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <form onSubmit={handleClaimSharedBill} className="rounded-xl border border-[#E4DDD0] bg-white p-4 space-y-4">
                      {/* Step 1: Sign in */}
                      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E4DDD0]">
                        <div>
                          <p className="text-[12px] font-medium text-[#473C33]">
                            1. Sign in to Pocket Garage
                          </p>
                          <p className="text-[11px] text-[#695C50]">
                            {claimSignedIn
                              ? "Signed in as aarav.nair@example.com (demo)"
                              : "Required before viewing full PDF or registering a plate"}
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant={claimSignedIn ? "outline" : "default"}
                          onClick={() => {
                            setClaimSignedIn((s) => !s);
                            setClaimError(null);
                          }}
                          className={
                            claimSignedIn
                              ? "h-8 border-[#CFD9B5] bg-[#EDF1E1] text-[#55692A] text-[12px]"
                              : "h-8 bg-[#FEC868] text-[#473C33] hover:bg-[#f5bd58] text-[12px]"
                          }
                        >
                          {claimSignedIn ? (
                            <>
                              <CheckCircle2 className="size-3.5" /> Signed in
                            </>
                          ) : (
                            <>
                              <LogIn className="size-3.5" /> Sign in (demo)
                            </>
                          )}
                        </Button>
                      </div>

                      {/* Step 2: Register vehicle number plate */}
                      <div className="space-y-1.5">
                        <Label htmlFor="claim-plate" className="text-[12px] font-medium text-[#473C33]">
                          2. Register / confirm vehicle number plate
                        </Label>
                        <Input
                          id="claim-plate"
                          value={claimPlateInput}
                          onChange={(e) => setClaimPlateInput(e.target.value.toUpperCase())}
                          placeholder="e.g., ka-05-ab-7788 (format-insensitive)"
                          className="h-9 bg-[#F9F6F0] border-[#D2C9B8] font-mono text-[13px]"
                        />
                        <p className="text-[10px] text-[#695C50]">
                          Normalized key:{" "}
                          <span className="font-mono text-[#473C33]">
                            {normalizePlate(claimPlateInput) || "—"}
                          </span>
                          . If it&apos;s a new car, claiming registers it in your garage automatically.
                        </p>
                      </div>

                      {/* Step 3: Ownership check */}
                      <div className="space-y-1.5">
                        <Label htmlFor="claim-verify" className="text-[12px] font-medium text-[#473C33] flex items-center gap-1.5">
                          <Lock className="size-3.5 text-[#5F7536]" />
                          3. Private claim token OR Invoice #
                        </Label>
                        <Input
                          id="claim-verify"
                          value={claimVerifyInput}
                          onChange={(e) => setClaimVerifyInput(e.target.value)}
                          placeholder="From WhatsApp link (TW-7788-K9P) or receipt (TWF-26-7788)"
                          className="h-9 bg-[#F9F6F0] border-[#D2C9B8] font-mono text-[12px]"
                        />
                        <p className="text-[10px] text-[#695C50]">
                          Prevents strangers who only see the public screenshot/plate from hijacking the bill.
                        </p>
                      </div>

                      {claimError && (
                        <div className="rounded-lg border border-[#EFCBA9] bg-[#FAECE0] px-3 py-2 text-[12px] text-[#9B4E19]">
                          {claimError}
                        </div>
                      )}

                      <Button
                        type="submit"
                        className="w-full h-10 bg-[#5F7536] text-white hover:bg-[#51652d] font-medium text-[13px]"
                      >
                        <ShieldCheck className="size-4" />
                        Verify & Claim Bill into Garage
                      </Button>
                    </form>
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

      {/* OEM-Safe Dealership Counter Poster Modal */}
      <Dialog open={posterOpen} onOpenChange={setPosterOpen}>
        <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto bg-[#FAF7F2] border-[#E4DDD0]">
          <DialogHeader>
            <DialogTitle className="rg-title text-[17px] text-[#473C33]">
              Dealership Counter Poster (Printable A4 · OEM-Safe)
            </DialogTitle>
            <DialogDescription className="text-[12px] text-[#695C50]">
              Customize for any bike or car service desk, preview live, download as A4 PNG, or print straight to a table tent.
            </DialogDescription>
          </DialogHeader>
          <DealerPosterPanel />
        </DialogContent>
      </Dialog>

      {/* Pitch Video Modal (Narrated MP4) */}
      <Dialog open={videoOpen} onOpenChange={setVideoOpen}>
        <DialogContent className="max-w-4xl bg-[#FAF7F2] border-[#E4DDD0]">
          <DialogHeader>
            <DialogTitle className="rg-title text-[17px] text-[#473C33]">
              Pocket Garage — Repeat Customers &amp; New Reach Story (3m 26s)
            </DialogTitle>
            <DialogDescription className="text-[12px] text-[#695C50]">
              Part 1: Rohan &amp; Arjun (repeat customer loop). Part 2: Reaching unknown customers anonymously + Honda / Toyota DMS sync.
            </DialogDescription>
          </DialogHeader>
          <div className="overflow-hidden rounded-xl border border-[#E4DDD0] bg-[#2F2823]">
            <video
              controls
              autoPlay
              playsInline
              poster="/illustrations/partner-handoff.jpg"
              className="w-full max-h-[68vh] bg-[#F9F6F0]"
              src="/videos/partner-pitch.mp4"
            />
          </div>
        </DialogContent>
      </Dialog>

      {/* Shareable Bill Card PNG / WhatsApp Modal */}
      <ShareBillDialog
        open={shareDialogOpen}
        onOpenChange={setShareDialogOpen}
        cardInput={shareCardInput}
        alreadyClaimed={shareCardClaimed}
        nextVisitHook={shareCardNextHook}
        onTryClaimFlow={() => {
          const bill = state.sharedBills.find((b) => b.id === activeClaimBillId);
          if (bill) openClaimFlowForBill(bill);
        }}
      />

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
