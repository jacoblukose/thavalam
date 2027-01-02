import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import {
  AlertCircle,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Clock,
  Droplets,
  FileText,
  Gauge,
  KeyRound,
  Loader2,
  Lock,
  Pencil,
  Plus,
  QrCode,
  Repeat,
  RotateCw,
  Share2,
  ShieldCheck,
  Sparkles,
  Store,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Wrench,
  X,
} from "lucide-react";
import type { PartnerCategory, ProviderRole, ServiceProvider, SharedBill } from "@shared/schema";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "@/hooks/use-toast";
import { fetchCurrentUser } from "@/lib/api";
import { formatInr } from "@/lib/partner-demo-data";
import { prepareReceiptFile, type ParseEntryResult } from "@/lib/receipt-scan";
import { ShareBillDialog } from "@/components/partners/share-bill-dialog";
import { DealerPosterPanel } from "@/components/partners/dealer-poster-tab";
import type { ShareBillCardInput } from "@/lib/share-bill-card";

type ProviderWithRole = ServiceProvider & {
  role: ProviderRole;
  isPrimaryOwner: boolean;
};

interface PartnerMeResponse {
  provider: ProviderWithRole | null;
  role: ProviderRole | null;
  providers: ProviderWithRole[];
  onboardingLocked: boolean;
  onboardingConfigured: boolean;
  stats: {
    billsSent: number;
    billsClaimed: number;
    armedFollowUps: number;
    repeatPipelineInr: number;
  };
}

interface PartnerMemberRow {
  id: string;
  providerId: string;
  userId: string | null;
  email: string;
  role: ProviderRole;
  name: string | null;
  picture: string | null;
  createdAt: string;
}

interface PartnerMembersResponse {
  primaryOwner: {
    id: string;
    name: string;
    email: string;
    picture: string | null;
    role: "owner";
  };
  members: PartnerMemberRow[];
}

const ROLE_LABELS: Record<ProviderRole, string> = {
  owner: "Owner",
  manager: "Manager",
  advisor: "Advisor",
};

const ROLE_BADGE_STYLES: Record<ProviderRole, string> = {
  owner: "border-[#5F7536]/30 bg-[#EDF1E1] text-[#55692A]",
  manager: "border-[#EFCBA9] bg-[#FAECE0] text-[#9B4E19]",
  advisor: "border-[#D2C9B8] bg-[#F9F6F0] text-[#695C50]",
};

const ACTIVE_PROVIDER_KEY = "pg_active_partner_id";

const CATEGORY_OPTIONS: { value: PartnerCategory; label: string; resetsDefault: boolean }[] = [
  { value: "fng", label: "Independent Workshop (FNG)", resetsDefault: true },
  { value: "detailing", label: "Detailing / PPF Studio", resetsDefault: false },
  { value: "wash", label: "Wash Centre", resetsDefault: false },
  { value: "tyre", label: "Tyre & Alignment", resetsDefault: false },
  { value: "oem", label: "Authorized Dealer / OEM", resetsDefault: true },
];

function CategoryIcon({ category, className = "size-4" }: { category: string; className?: string }) {
  switch (category) {
    case "oem":
      return <Building2 className={className} />;
    case "detailing":
      return <Sparkles className={className} />;
    case "wash":
      return <Droplets className={className} />;
    case "tyre":
      return <Gauge className={className} />;
    default:
      return <Wrench className={className} />;
  }
}

async function fetchPartnerMe(providerId?: string | null): Promise<PartnerMeResponse> {
  const qs = providerId ? `?providerId=${encodeURIComponent(providerId)}` : "";
  const res = await fetch(`/api/partners/me${qs}`, { credentials: "include" });
  if (!res.ok) throw new Error("Failed to load partner profile");
  return res.json();
}

async function fetchPartnerBills(providerId: string): Promise<SharedBill[]> {
  const res = await fetch(`/api/partners/bills?providerId=${encodeURIComponent(providerId)}`, {
    credentials: "include",
  });
  if (!res.ok) throw new Error("Failed to load partner bills");
  return res.json();
}

async function fetchPartnerMembers(providerId: string): Promise<PartnerMembersResponse> {
  const res = await fetch(`/api/partners/${encodeURIComponent(providerId)}/members`, {
    credentials: "include",
  });
  if (!res.ok) throw new Error("Failed to load team members");
  return res.json();
}

export default function PartnersPage() {
  const queryClient = useQueryClient();
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(ACTIVE_PROVIDER_KEY);
    } catch {
      return null;
    }
  });

  function selectProvider(id: string | null) {
    setSelectedProviderId(id);
    try {
      if (id) window.localStorage.setItem(ACTIVE_PROVIDER_KEY, id);
      else window.localStorage.removeItem(ACTIVE_PROVIDER_KEY);
    } catch {
      // ignore storage errors
    }
  }

  const { data: user, isLoading: userLoading } = useQuery({
    queryKey: ["currentUser"],
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const { data: partnerMe, isLoading: partnerLoading } = useQuery({
    queryKey: ["partnerMe", selectedProviderId],
    queryFn: () => fetchPartnerMe(selectedProviderId),
    enabled: Boolean(user),
    retry: false,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });

  const provider = partnerMe?.provider ?? null;
  const providers = partnerMe?.providers ?? [];
  const activeRole: ProviderRole | null = partnerMe?.role ?? provider?.role ?? null;
  const canManageTeam = activeRole === "owner" || activeRole === "manager";
  const isOwner = activeRole === "owner";
  const isPrimaryOwner = Boolean(provider?.isPrimaryOwner);

  const { data: bills = [] } = useQuery({
    queryKey: ["partnerBills", provider?.id],
    queryFn: () => fetchPartnerBills(provider!.id),
    enabled: Boolean(provider),
  });

  const { data: teamData } = useQuery({
    queryKey: ["partnerMembers", provider?.id],
    queryFn: () => fetchPartnerMembers(provider!.id),
    enabled: Boolean(provider && canManageTeam),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  const [activeTab, setActiveTab] = useState<"issue" | "bills" | "team" | "poster">("issue");
  const [addFirmOpen, setAddFirmOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  // Edit unclaimed bill dialog state
  const [editingBill, setEditingBill] = useState<SharedBill | null>(null);
  const [deletingBill, setDeletingBill] = useState<SharedBill | null>(null);
  const [editPlate, setEditPlate] = useState("");
  const [editModel, setEditModel] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editOdo, setEditOdo] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editInvoice, setEditInvoice] = useState("");
  const [editItemsText, setEditItemsText] = useState("");
  const [editHook, setEditHook] = useState("");
  const [editResetsInterval, setEditResetsInterval] = useState(true);
  const [editFile, setEditFile] = useState<File | null>(null);
  const [editRemoveFile, setEditRemoveFile] = useState(false);
  const [editFileError, setEditFileError] = useState("");
  const editFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (activeTab === "team" && !canManageTeam) {
      setActiveTab("issue");
    }
  }, [activeTab, canManageTeam]);

  // Team invite form state
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<ProviderRole>("advisor");

  // Invite-only onboarding form state
  const [inviteCode, setInviteCode] = useState("");
  const [shopName, setShopName] = useState("");
  const [shopCategory, setShopCategory] = useState<PartnerCategory>("fng");
  const [shopCity, setShopCity] = useState("Bengaluru");
  const [shopGstin, setShopGstin] = useState("");
  const [shopEmail, setShopEmail] = useState("");
  const [shopWhatsapp, setShopWhatsapp] = useState("");

  // Issue Bill form state
  const [regNumber, setRegNumber] = useState("");
  const [vehicleModel, setVehicleModel] = useState("");
  const [billTitle, setBillTitle] = useState("");
  const [billDate, setBillDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [billOdo, setBillOdo] = useState("");
  const [billAmount, setBillAmount] = useState("");
  const [billInvoice, setBillInvoice] = useState("");
  const [billItemsText, setBillItemsText] = useState("");
  const [billHook, setBillHook] = useState("");
  const [billNotes, setBillNotes] = useState("");
  const [resetsInterval, setResetsInterval] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [scanState, setScanState] = useState<"idle" | "scanning" | "done" | "error">("idle");
  const [scanMessage, setScanMessage] = useState<string>("");
  const [scanWarnings, setScanWarnings] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scanSeqRef = useRef(0);

  // Share Card Dialog
  const [shareOpen, setShareOpen] = useState(false);
  const [shareCard, setShareCard] = useState<ShareBillCardInput | null>(null);
  const [shareClaimUrl, setShareClaimUrl] = useState<string | undefined>(undefined);
  const [shareHook, setShareHook] = useState<string | undefined>(undefined);
  const [shareClaimed, setShareClaimed] = useState(false);

  const registerMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/partners/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          inviteCode: inviteCode.trim(),
          name: shopName.trim(),
          category: shopCategory,
          city: shopCity.trim(),
          gstin: shopGstin.trim() || null,
          contactEmail: shopEmail.trim() || null,
          whatsappNumber: shopWhatsapp.trim() || null,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Could not complete partner onboarding");
      return body as ProviderWithRole;
    },
    onSuccess: (created) => {
      selectProvider(created.id);
      queryClient.invalidateQueries({ queryKey: ["partnerMe"] });
      setAddFirmOpen(false);
      setShopName("");
      setShopGstin("");
      setShopEmail("");
      setShopWhatsapp("");
      setInviteCode("");
      toast({
        title: "Partner shop activated",
        description: `${created.name} is ready to issue verified bills.`,
      });
    },
    onError: (err: Error) => {
      toast({ title: "Onboarding locked", description: err.message, variant: "destructive" });
    },
  });

  const deleteFirmMutation = useMutation({
    mutationFn: async (providerId: string) => {
      const res = await fetch(`/api/partners/${encodeURIComponent(providerId)}`, {
        method: "DELETE",
        credentials: "include",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Failed to delete partner shop");
      return body as { deleted: boolean; providerId: string };
    },
    onSuccess: (_data, deletedId) => {
      const remaining = providers.filter((p) => p.id !== deletedId);
      selectProvider(remaining[0]?.id ?? null);
      setDeleteDialogOpen(false);
      setActiveTab("issue");
      queryClient.invalidateQueries({ queryKey: ["partnerMe"] });
      queryClient.invalidateQueries({ queryKey: ["partnerBills"] });
      toast({
        title: "Partner shop deleted",
        description: "Unclaimed bills and team access were removed. Claimed customer copies remain safe.",
      });
    },
    onError: (err: Error) => {
      toast({ title: "Could not delete firm", description: err.message, variant: "destructive" });
    },
  });

  const inviteMemberMutation = useMutation({
    mutationFn: async () => {
      if (!provider) throw new Error("No active partner shop");
      const res = await fetch(`/api/partners/${encodeURIComponent(provider.id)}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          email: inviteEmail.trim().toLowerCase(),
          role: inviteRole,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Could not add team member");
      return body as PartnerMemberRow;
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["partnerMembers", provider?.id] });
      setInviteEmail("");
      setInviteRole("advisor");
      toast({
        title: "Teammate added",
        description: `${created.email} now has ${ROLE_LABELS[created.role]} access.`,
      });
    },
    onError: (err: Error) => {
      toast({ title: "Could not invite teammate", description: err.message, variant: "destructive" });
    },
  });

  const updateMemberRoleMutation = useMutation({
    mutationFn: async ({ memberId, role }: { memberId: string; role: ProviderRole }) => {
      if (!provider) throw new Error("No active partner shop");
      const res = await fetch(
        `/api/partners/${encodeURIComponent(provider.id)}/members/${encodeURIComponent(memberId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ role }),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Could not update role");
      return body;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["partnerMembers", provider?.id] });
      toast({ title: "Role updated" });
    },
    onError: (err: Error) => {
      toast({ title: "Could not update role", description: err.message, variant: "destructive" });
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: async (memberId: string) => {
      if (!provider) throw new Error("No active partner shop");
      const res = await fetch(
        `/api/partners/${encodeURIComponent(provider.id)}/members/${encodeURIComponent(memberId)}`,
        {
          method: "DELETE",
          credentials: "include",
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Could not remove team member");
      return body;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["partnerMembers", provider?.id] });
      queryClient.invalidateQueries({ queryKey: ["partnerMe"] });
      toast({ title: "Member removed" });
    },
    onError: (err: Error) => {
      toast({ title: "Could not remove member", description: err.message, variant: "destructive" });
    },
  });

  const issueBillMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      if (provider) fd.append("providerId", provider.id);
      fd.append("registrationNumber", regNumber.trim());
      fd.append("vehicleModel", vehicleModel.trim());
      fd.append("title", billTitle.trim());
      fd.append("date", billDate);
      fd.append("odometerKm", billOdo || "0");
      fd.append("amount", billAmount || "0");
      fd.append("resetsInterval", String(resetsInterval));
      fd.append(
        "items",
        JSON.stringify(
          billItemsText
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      );
      if (billInvoice.trim()) fd.append("invoiceNumber", billInvoice.trim());
      if (billHook.trim()) fd.append("nextVisitHook", billHook.trim());
      if (billNotes.trim()) fd.append("notes", billNotes.trim());
      if (file) fd.append("file", file);

      const res = await fetch("/api/partners/bills", {
        method: "POST",
        credentials: "include",
        body: fd,
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Failed to create bill");
      return body as SharedBill;
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["partnerBills"] });
      queryClient.invalidateQueries({ queryKey: ["partnerMe"] });
      openBillCard(created);
      setRegNumber("");
      setVehicleModel("");
      setBillTitle("");
      setBillOdo("");
      setBillAmount("");
      setBillInvoice("");
      setBillItemsText("");
      setBillHook("");
      setBillNotes("");
      setFile(null);
      setScanState("idle");
      setScanMessage("");
      setScanWarnings([]);
      toast({
        title: "Verified bill created",
        description: `Share card & live claim link ready for ${created.registrationNumber}.`,
      });
    },
    onError: (err: Error) => {
      toast({ title: "Could not issue bill", description: err.message, variant: "destructive" });
    },
  });

  async function runBillAutoScan(selected: File) {
    const seq = ++scanSeqRef.current;
    setScanState("scanning");
    setScanMessage("Reading bill & auto-filling fields…");
    setScanWarnings([]);

    try {
      const prepared = await prepareReceiptFile(selected);
      if (seq !== scanSeqRef.current) return;
      // Store the prepared PDF/JPEG so HEIC photos upload cleanly too.
      setFile(prepared);

      const fd = new FormData();
      fd.append("category", "service");
      fd.append("file", prepared);

      const res = await fetch("/api/parse-entry", {
        method: "POST",
        credentials: "include",
        body: fd,
      });
      const body = await res.json().catch(() => ({}));
      if (seq !== scanSeqRef.current) return;

      if (!res.ok) {
        setScanState("error");
        setScanMessage(body.error || "Could not auto-read this bill. File is still attached — fill details below.");
        return;
      }

      const result = body as ParseEntryResult<"service">;
      const f = result.fields;
      const filled: string[] = [];

      if (f.registrationNumber) {
        setRegNumber(f.registrationNumber.toUpperCase());
        filled.push("plate");
      }
      if (f.vehicleModel) {
        setVehicleModel(f.vehicleModel);
        filled.push("model");
      }
      if (f.title) {
        setBillTitle(f.title);
        filled.push("title");
      }
      if (f.date) {
        setBillDate(f.date);
        filled.push("date");
      }
      if (f.odometerKm != null) {
        setBillOdo(String(f.odometerKm));
        filled.push("odometer");
      }
      if (f.amount != null) {
        setBillAmount(String(f.amount));
        filled.push("amount");
      }
      if (f.invoiceNumber) {
        setBillInvoice(f.invoiceNumber);
        filled.push("invoice #");
      }
      if (Array.isArray(f.items) && f.items.length > 0) {
        setBillItemsText(f.items.join("\n"));
        filled.push(`${f.items.length} item${f.items.length === 1 ? "" : "s"}`);
      }
      if (typeof f.isPeriodicService === "boolean") {
        setResetsInterval(f.isPeriodicService);
      }

      setScanWarnings(result.warnings ?? []);
      if (filled.length > 0) {
        setScanState("done");
        setScanMessage(`Auto-filled ${filled.join(", ")} — please review before creating.`);
      } else {
        setScanState("error");
        setScanMessage("No clear bill details detected. File is still attached — enter details below.");
      }
    } catch (err) {
      if (seq !== scanSeqRef.current) return;
      setScanState("error");
      setScanMessage(
        err instanceof Error
          ? `${err.message} File is still attached — enter details below.`
          : "Could not scan this file. Please enter details below.",
      );
    }
  }

  function clearAttachedBill() {
    scanSeqRef.current++;
    setFile(null);
    setScanState("idle");
    setScanMessage("");
    setScanWarnings([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  const updateBillMutation = useMutation({
    mutationFn: async () => {
      if (!provider || !editingBill) throw new Error("No bill selected");
      const itemsList = editItemsText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);

      let res: Response;
      if (editFile || editRemoveFile) {
        const fd = new FormData();
        fd.append("registrationNumber", editPlate.trim());
        fd.append("vehicleModel", editModel.trim());
        fd.append("title", editTitle.trim());
        fd.append("date", editDate);
        fd.append("odometerKm", String(Number(editOdo || 0)));
        fd.append("amount", String(Number(editAmount || 0)));
        fd.append("invoiceNumber", editInvoice.trim());
        fd.append("items", JSON.stringify(itemsList));
        fd.append("nextVisitHook", editHook.trim());
        fd.append("resetsInterval", String(editResetsInterval));
        if (editFile) fd.append("file", editFile);
        else if (editRemoveFile) fd.append("removeFile", "true");

        res = await fetch(
          `/api/partners/${encodeURIComponent(provider.id)}/bills/${encodeURIComponent(editingBill.id)}`,
          {
            method: "PATCH",
            credentials: "include",
            body: fd,
          },
        );
      } else {
        res = await fetch(
          `/api/partners/${encodeURIComponent(provider.id)}/bills/${encodeURIComponent(editingBill.id)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({
              registrationNumber: editPlate.trim(),
              vehicleModel: editModel.trim(),
              title: editTitle.trim(),
              date: editDate,
              odometerKm: Number(editOdo || 0),
              amount: Number(editAmount || 0),
              invoiceNumber: editInvoice.trim(),
              items: itemsList,
              nextVisitHook: editHook.trim() || null,
              resetsInterval: editResetsInterval,
            }),
          },
        );
      }
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Failed to update bill");
      return body as SharedBill;
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["partnerBills", provider?.id] });
      queryClient.invalidateQueries({ queryKey: ["partnerMe"] });
      setEditingBill(null);
      setEditFile(null);
      setEditRemoveFile(false);
      setEditFileError("");
      toast({
        title: "Bill updated",
        description: `Saved changes for ${updated.registrationNumber}.`,
      });
    },
    onError: (err: Error) => {
      toast({ title: "Could not update bill", description: err.message, variant: "destructive" });
    },
  });

  const deleteBillMutation = useMutation({
    mutationFn: async (bill: SharedBill) => {
      if (!provider) throw new Error("No active partner shop");
      const res = await fetch(
        `/api/partners/${encodeURIComponent(provider.id)}/bills/${encodeURIComponent(bill.id)}`,
        {
          method: "DELETE",
          credentials: "include",
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Failed to delete bill");
      return body as { deleted: boolean; billId: string };
    },
    onSuccess: () => {
      setDeletingBill(null);
      queryClient.invalidateQueries({ queryKey: ["partnerBills", provider?.id] });
      queryClient.invalidateQueries({ queryKey: ["partnerMe"] });
      toast({ title: "Unclaimed bill deleted" });
    },
    onError: (err: Error) => {
      toast({ title: "Could not delete bill", description: err.message, variant: "destructive" });
    },
  });

  function openEditBill(bill: SharedBill) {
    setEditingBill(bill);
    setEditPlate(bill.registrationNumber);
    setEditModel(bill.vehicleModel);
    setEditTitle(bill.title);
    setEditDate(bill.date);
    setEditOdo(String(bill.odometerKm));
    setEditAmount(String(bill.amount));
    setEditInvoice(bill.invoiceNumber);
    setEditItemsText((bill.items ?? []).join("\n"));
    setEditHook(bill.nextVisitHook ?? "");
    setEditResetsInterval(bill.resetsInterval);
    setEditFile(null);
    setEditRemoveFile(false);
    setEditFileError("");
  }

  async function handleEditFilePick(selected: File) {
    setEditFileError("");
    try {
      const prepared = await prepareReceiptFile(selected);
      setEditFile(prepared);
      setEditRemoveFile(false);
    } catch (err) {
      setEditFileError(err instanceof Error ? err.message : "Could not prepare file.");
    }
  }

  function openBillCard(bill: SharedBill) {
    if (!provider) return;
    setShareCard({
      workshop: provider.name,
      category: (provider.category as PartnerCategory) || "fng",
      verifiedLabel: provider.verified ? "Verified Partner" : "Partner Receipt",
      city: provider.city,
      title: bill.title,
      date: bill.date,
      odometerKm: bill.odometerKm,
      amount: bill.amount,
      regNumber: bill.registrationNumber,
      vehicleModel: bill.vehicleModel,
      items: bill.items,
      resetsInterval: bill.resetsInterval,
      invoiceNumber: bill.invoiceNumber,
      claimToken: bill.claimToken,
    });
    setShareClaimUrl(`${window.location.origin}/claim/${bill.claimToken}`);
    setShareHook(bill.nextVisitHook ?? undefined);
    setShareClaimed(bill.claimStatus === "claimed");
    setShareOpen(true);
  }

  return (
    <div className="min-h-screen bg-[#F9F6F0] text-[#473C33]">
      <SiteHeader />

      {/* Sage Hero Band */}
      <section className="bg-[#5F7336] text-white overflow-hidden">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-8 sm:py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-8">
            <div className="md:col-span-7 space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-medium text-[#E9EEDB]">
                <Lock className="size-3" /> Invite-only pilot · Open to preview
              </span>
              <h1 className="rg-title text-[30px] sm:text-[38px] leading-[1.12] tracking-tight">
                Keep customers coming back after every service.
              </h1>
              <p className="text-[14px] sm:text-[15px] text-[#E9EEDB] max-w-xl leading-relaxed">
                Send clean digital bills to your customers on WhatsApp. Add a reminder for their next oil change, tyre check, or coating top-up so your shop stays top of mind when it&apos;s due — no change to your current billing software.
              </p>

              {!user && !userLoading && (
                <div className="flex flex-wrap gap-3 pt-2">
                  <a href="/api/auth/google?returnTo=/partners">
                    <Button className="h-10 bg-[#FEC868] text-[#473C33] hover:bg-[#f5bd58] font-medium px-5">
                      <Store className="size-4" />
                      Sign in as Service Partner
                    </Button>
                  </a>
                  <Link href="/garage">
                    <Button
                      variant="outline"
                      className="h-10 border-white/30 bg-transparent text-white hover:bg-white/15 hover:text-white"
                    >
                      Vehicle Owner? Open Garage
                    </Button>
                  </Link>
                </div>
              )}
            </div>

            <div className="md:col-span-5 flex justify-center md:justify-end">
              <div className="w-full max-w-[460px]">
                <img
                  src="/illustrations/partner-hero.jpg"
                  alt="Modern service bay syncing a verified digital service certificate directly to an owner's phone"
                  className="w-full h-auto object-contain select-none [mask-image:radial-gradient(ellipse_90%_88%_at_50%_50%,black_78%,transparent_100%)]"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 space-y-8">
        {/* Public overview cards when signed out OR onboarding */}
        {!provider && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                {
                  icon: Share2,
                  title: "Clean WhatsApp bill cards",
                  desc: "Replace crumpled paper slips with a neat digital receipt carrying your shop name. No phone number or address is shown on the shared image.",
                },
                {
                  icon: Repeat,
                  title: "Next-visit reminders",
                  desc: "Add a follow-up note — like a 6-month coating top-up or next service km — so customers remember to return to your shop, not somewhere else.",
                },
                {
                  icon: ShieldCheck,
                  title: "Keep your billing software",
                  desc: "Use Tally, Vyapar, Zoho, or your dealer system as usual. Enter the bill here in 20 seconds and share the link; customers save the full bill in their garage.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-[#E4DDD0] bg-white p-5 space-y-2"
                  >
                    <div className="flex size-9 items-center justify-center rounded-lg bg-[#EDF1E1] text-[#5F7536]">
                      <Icon className="size-4.5" />
                    </div>
                    <h2 className="rg-title text-[16px] text-[#473C33]">{item.title}</h2>
                    <p className="text-[13px] text-[#695C50] leading-relaxed">{item.desc}</p>
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl border border-[#E4DDD0] bg-white/80 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px] text-[#473C33]">
              <span className="font-medium text-[#55692A] shrink-0">How it works:</span>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[#695C50]">
                <span><strong className="text-[#473C33]">1.</strong> Enter or upload the bill</span>
                <span><strong className="text-[#473C33]">2.</strong> Share card &amp; link on WhatsApp</span>
                <span><strong className="text-[#473C33]">3.</strong> Customer saves it &amp; gets reminded to return</span>
              </div>
            </div>
          </div>
        )}

        {/* STATE 1: Signed out preview + locked onboarding callout */}
        {!user && !userLoading && (
          <section className="rounded-2xl border border-[#EFCBA9] bg-[#FAECE0]/65 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#9B4E19]">
                <KeyRound className="size-3.5" /> Partner onboarding is currently invite-only
              </p>
              <h2 className="rg-title text-[18px] text-[#473C33]">
                Have a pilot invite code?
              </h2>
              <p className="text-[13px] text-[#695C50]">
                Sign in with your Google account as a Service Partner and enter your special access code to activate your workshop.
              </p>
            </div>
            <a href="/api/auth/google?returnTo=/partners" className="shrink-0">
              <Button className="h-10 bg-[#5F7536] text-white hover:bg-[#51652d] px-5">
                Sign in &amp; Enter Code
              </Button>
            </a>
          </section>
        )}

        {/* STATE 2: Signed in, no shop yet -> Invite-Code-Locked Onboarding */}
        {user && !partnerLoading && !provider && (
          <section className="max-w-2xl rounded-2xl border border-[#E4DDD0] bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E4DDD0] pb-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.08em] text-[#9B4E19] font-medium flex items-center gap-1.5">
                  <Lock className="size-3" /> Invite-only onboarding
                </p>
                <h2 className="rg-title text-[20px] text-[#473C33] mt-1">
                  Register your workshop or studio
                </h2>
                <p className="text-[13px] text-[#695C50] mt-0.5">
                  Signed in as <span className="font-medium text-[#473C33]">{user.email}</span>. Enter your private pilot invite code to unlock onboarding.
                </p>
              </div>
            </div>

            {partnerMe && !partnerMe.onboardingConfigured && (
              <div className="rounded-xl border border-[#EFCBA9] bg-[#FAECE0] px-4 py-3 text-[12px] text-[#9B4E19]">
                Onboarding invite code is not yet configured on this server (set <code>PARTNER_INVITE_CODE</code> to unlock registration).
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                registerMutation.mutate();
              }}
              className="space-y-4"
            >
              <div>
                <Label htmlFor="invite-code" className="text-[12px] font-medium text-[#9B4E19]">
                  Special invite code *
                </Label>
                <Input
                  id="invite-code"
                  type="password"
                  required
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="Enter your private pilot code"
                  className="mt-1 h-10 border-[#EFCBA9] bg-[#FAECE0]/35 font-mono text-[13px]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <Label htmlFor="shop-name" className="text-[12px] text-[#695C50]">
                    Workshop / Studio / Dealer name *
                  </Label>
                  <Input
                    id="shop-name"
                    required
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="e.g., TorqueWorks Garage"
                    className="mt-1 h-9 border-[#D2C9B8]"
                  />
                </div>
                <div>
                  <Label className="text-[12px] text-[#695C50]">Category</Label>
                  <Select
                    value={shopCategory}
                    onValueChange={(v) => setShopCategory(v as PartnerCategory)}
                  >
                    <SelectTrigger className="mt-1 h-9 border-[#D2C9B8] bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORY_OPTIONS.map((c) => (
                        <SelectItem key={c.value} value={c.value}>
                          {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="shop-city" className="text-[12px] text-[#695C50]">
                    City *
                  </Label>
                  <Input
                    id="shop-city"
                    required
                    value={shopCity}
                    onChange={(e) => setShopCity(e.target.value)}
                    className="mt-1 h-9 border-[#D2C9B8]"
                  />
                </div>
                <div>
                  <Label htmlFor="shop-email" className="text-[12px] text-[#695C50]">
                    Contact email (optional)
                  </Label>
                  <Input
                    id="shop-email"
                    type="email"
                    value={shopEmail}
                    onChange={(e) => setShopEmail(e.target.value)}
                    placeholder="service@yourshop.in"
                    className="mt-1 h-9 border-[#D2C9B8]"
                  />
                </div>
                <div>
                  <Label htmlFor="shop-gst" className="text-[12px] text-[#695C50]">
                    GSTIN (optional)
                  </Label>
                  <Input
                    id="shop-gst"
                    value={shopGstin}
                    onChange={(e) => setShopGstin(e.target.value)}
                    placeholder="29ABCDE1234F1Z5"
                    className="mt-1 h-9 border-[#D2C9B8] font-mono text-[12px]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="shop-wa" className="text-[12px] text-[#695C50]">
                    WhatsApp booking number (optional)
                  </Label>
                  <Input
                    id="shop-wa"
                    value={shopWhatsapp}
                    onChange={(e) => setShopWhatsapp(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="mt-1 h-9 border-[#D2C9B8]"
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={registerMutation.isPending}
                className="w-full h-10 bg-[#FEC868] text-[#473C33] hover:bg-[#f5bd58] font-medium"
              >
                <KeyRound className="size-4" />
                {registerMutation.isPending ? "Verifying invite code…" : "Unlock & Register Partner Shop"}
              </Button>
            </form>
          </section>
        )}

        {/* STATE 3: Active Registered Partner Dashboard (Live DB) */}
        {user && provider && (
          <section className="space-y-5">
            {/* Active shop summary + Multi-Firm Switcher + Live ROI Strip */}
            <div className="rounded-2xl border border-[#E4DDD0] bg-white p-5 space-y-4">
              {/* Firm switcher row */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4DDD0] pb-3">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  {providers.length > 1 ? (
                    <Select
                      value={provider.id}
                      onValueChange={(id) => {
                        selectProvider(id);
                        setActiveTab("issue");
                      }}
                    >
                      <SelectTrigger className="h-8 w-[240px] border-[#D2C9B8] bg-[#F9F6F0] text-[12px] font-medium">
                        <SelectValue placeholder="Switch partner firm" />
                      </SelectTrigger>
                      <SelectContent>
                        {providers.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name} ({ROLE_LABELS[p.role]})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <span className="text-[11px] uppercase tracking-[0.06em] text-[#695C50] font-medium">
                      Active Partner Firm
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                      ROLE_BADGE_STYLES[activeRole ?? "advisor"]
                    }`}
                  >
                    {ROLE_LABELS[activeRole ?? "advisor"]}
                  </span>
                </div>

                {isOwner && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setAddFirmOpen(true)}
                    className="h-8 border-[#D2C9B8] bg-[#F9F6F0] text-[12px] text-[#473C33] hover:bg-[#EDF1E1]"
                  >
                    <Plus className="size-3.5" />
                    Add another firm
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex size-11 items-center justify-center rounded-xl bg-[#EDF1E1] text-[#5F7536]">
                    <CategoryIcon category={provider.category} className="size-5" />
                  </div>
                  <div>
                    <h2 className="rg-title text-[19px] text-[#473C33] flex items-center gap-2">
                      {provider.name}
                      {provider.verified && (
                        <BadgeCheck className="size-4 text-[#5F7536]" aria-label="Verified partner" />
                      )}
                    </h2>
                    <p className="text-[12px] text-[#695C50]">
                      {CATEGORY_OPTIONS.find((c) => c.value === provider.category)?.label ?? provider.category} · {provider.city}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: "issue", label: "Issue Bill", icon: Upload },
                      { id: "bills", label: `Issued (${bills.length})`, icon: Clock },
                      ...(canManageTeam ? [{ id: "team" as const, label: "Team & Roles", icon: Users }] : []),
                      { id: "poster", label: "Counter Poster", icon: QrCode },
                    ] as const
                  ).map((t) => {
                    const Icon = t.icon;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveTab(t.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] transition-colors cursor-pointer ${
                          activeTab === t.id
                            ? "border-[#5F7536] bg-[#5F7536] text-white font-medium"
                            : "border-[#E4DDD0] bg-[#F9F6F0] text-[#473C33] hover:bg-[#EDF1E1]"
                        }`}
                      >
                        <Icon className="size-3.5" />
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl border border-[#E4DDD0] bg-[#F9F6F0] p-3">
                  <p className="text-[10px] uppercase tracking-[0.06em] text-[#695C50]">Bills Sent</p>
                  <p className="pg-num text-[20px] font-medium text-[#473C33]">
                    {partnerMe?.stats.billsSent ?? 0}
                  </p>
                </div>
                <div className="rounded-xl border border-[#CFD9B5] bg-[#EDF1E1]/70 p-3">
                  <p className="text-[10px] uppercase tracking-[0.06em] text-[#55692A]">Claimed</p>
                  <p className="pg-num text-[20px] font-medium text-[#55692A]">
                    {partnerMe?.stats.billsClaimed ?? 0}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E4DDD0] bg-[#F9F6F0] p-3">
                  <p className="text-[10px] uppercase tracking-[0.06em] text-[#695C50]">Alerts Armed</p>
                  <p className="pg-num text-[20px] font-medium text-[#473C33]">
                    {partnerMe?.stats.armedFollowUps ?? 0}
                  </p>
                </div>
                <div className="rounded-xl border border-[#EFCBA9] bg-[#FAECE0]/70 p-3">
                  <p className="text-[10px] uppercase tracking-[0.06em] text-[#9B4E19]">Repeat Pipeline*</p>
                  <p className="pg-num text-[20px] font-medium text-[#9B4E19]">
                    {formatInr(partnerMe?.stats.repeatPipelineInr ?? 0)}
                  </p>
                </div>
              </div>
            </div>

            {/* Tab: Issue real bill */}
            {activeTab === "issue" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  issueBillMutation.mutate();
                }}
                className="rounded-2xl border border-[#E4DDD0] bg-white p-5 sm:p-6 space-y-4"
              >
                <div>
                  <h3 className="rg-title text-[17px] text-[#473C33]">
                    Issue a verified shareable bill
                  </h3>
                  <p className="text-[12px] text-[#695C50]">
                    Attach a bill PDF or photo to auto-fill the form, or enter details manually. Generates a clean WhatsApp card + private <code>/claim/…</code> link.
                  </p>
                </div>

                {/* Attach & Auto-Scan dropzone */}
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
                    className="hidden"
                    onChange={(e) => {
                      const picked = e.target.files?.[0];
                      if (!picked) return;
                      setFile(picked);
                      void runBillAutoScan(picked);
                    }}
                  />
                  <div className="rounded-xl border border-dashed border-[#CFD9B5] bg-[#EDF1E1]/40 p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={scanState === "scanning"}
                          onClick={() => fileInputRef.current?.click()}
                          className="h-8 bg-white border-[#5F7536]/40 text-[12px] text-[#473C33] hover:bg-[#EDF1E1]"
                        >
                          {scanState === "scanning" ? (
                            <Loader2 className="size-3.5 animate-spin text-[#5F7536]" />
                          ) : (
                            <Sparkles className="size-3.5 text-[#5F7536]" />
                          )}
                          {file ? "Replace & re-scan bill" : "Attach bill PDF / photo (auto-scan)"}
                        </Button>

                        {file && (
                          <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E4DDD0] bg-white px-2 py-1 text-[11px]">
                            <FileText className="size-3 text-[#5F7536]" />
                            <span className="max-w-[200px] truncate">{file.name}</span>
                            <button
                              type="button"
                              onClick={clearAttachedBill}
                              className="text-[#695C50] hover:text-[#473C33] cursor-pointer"
                              aria-label="Remove attached bill"
                            >
                              <X className="size-3" />
                            </button>
                          </span>
                        )}
                      </div>

                      {file && scanState !== "scanning" && (
                        <button
                          type="button"
                          onClick={() => void runBillAutoScan(file)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#55692A] hover:underline cursor-pointer"
                        >
                          <RotateCw className="size-3" />
                          Scan again
                        </button>
                      )}
                    </div>

                    {scanState === "idle" && (
                      <p className="text-[11px] text-[#695C50]">
                        Attaching a PDF, JPG, PNG, WebP, or iPhone photo automatically extracts plate, model, amount, odometer, invoice #, and items.
                      </p>
                    )}
                    {scanState === "scanning" && (
                      <p className="text-[11px] font-medium text-[#55692A] flex items-center gap-1.5">
                        <Loader2 className="size-3 animate-spin" />
                        {scanMessage}
                      </p>
                    )}
                    {scanState === "done" && (
                      <div className="space-y-1">
                        <p className="text-[11px] font-medium text-[#55692A] flex items-center gap-1.5">
                          <CheckCircle2 className="size-3.5 shrink-0" />
                          {scanMessage}
                        </p>
                        {scanWarnings.length > 0 && (
                          <p className="text-[11px] text-[#9B4E19]">
                            Note: {scanWarnings.join(" ")}
                          </p>
                        )}
                      </div>
                    )}
                    {scanState === "error" && (
                      <p className="text-[11px] text-[#9B4E19] flex items-start gap-1.5">
                        <AlertCircle className="size-3.5 shrink-0 mt-0.5" />
                        <span>{scanMessage}</span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="p-plate" className="text-[12px] text-[#695C50]">
                      Vehicle number plate *
                    </Label>
                    <Input
                      id="p-plate"
                      required
                      value={regNumber}
                      onChange={(e) => setRegNumber(e.target.value.toUpperCase())}
                      placeholder="KA 05 AB 7788"
                      className="mt-1 h-9 border-[#D2C9B8] font-mono text-[13px]"
                    />
                  </div>
                  <div>
                    <Label htmlFor="p-model" className="text-[12px] text-[#695C50]">
                      Vehicle model *
                    </Label>
                    <Input
                      id="p-model"
                      required
                      value={vehicleModel}
                      onChange={(e) => setVehicleModel(e.target.value)}
                      placeholder="Hyundai Creta SX"
                      className="mt-1 h-9 border-[#D2C9B8] text-[13px]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="p-title" className="text-[12px] text-[#695C50]">
                      Service title *
                    </Label>
                    <Input
                      id="p-title"
                      required
                      value={billTitle}
                      onChange={(e) => setBillTitle(e.target.value)}
                      placeholder="40,000 km Periodic Service"
                      className="mt-1 h-9 border-[#D2C9B8] text-[13px]"
                    />
                  </div>
                  <div>
                    <Label htmlFor="p-odo" className="text-[12px] text-[#695C50]">
                      Odometer (km) *
                    </Label>
                    <Input
                      id="p-odo"
                      type="number"
                      required
                      min={0}
                      value={billOdo}
                      onChange={(e) => setBillOdo(e.target.value)}
                      placeholder="39840"
                      className="mt-1 h-9 border-[#D2C9B8] font-mono text-[13px]"
                    />
                  </div>
                  <div>
                    <Label htmlFor="p-amount" className="text-[12px] text-[#695C50]">
                      Total paid (INR) *
                    </Label>
                    <Input
                      id="p-amount"
                      type="number"
                      required
                      min={0}
                      value={billAmount}
                      onChange={(e) => setBillAmount(e.target.value)}
                      placeholder="9250"
                      className="mt-1 h-9 border-[#D2C9B8] font-mono text-[13px]"
                    />
                  </div>
                  <div>
                    <Label htmlFor="p-date" className="text-[12px] text-[#695C50]">
                      Service date *
                    </Label>
                    <Input
                      id="p-date"
                      type="date"
                      required
                      value={billDate}
                      onChange={(e) => setBillDate(e.target.value)}
                      className="mt-1 h-9 border-[#D2C9B8] text-[13px]"
                    />
                  </div>
                  <div>
                    <Label htmlFor="p-inv" className="text-[12px] text-[#695C50]">
                      Invoice # (optional — auto-generated)
                    </Label>
                    <Input
                      id="p-inv"
                      value={billInvoice}
                      onChange={(e) => setBillInvoice(e.target.value)}
                      placeholder="INV-26-7788"
                      className="mt-1 h-9 border-[#D2C9B8] font-mono text-[12px]"
                    />
                  </div>
                  <div className="sm:col-span-2 flex items-center justify-between rounded-lg border border-[#E4DDD0] bg-[#F9F6F0] px-3.5 py-2.5">
                    <div>
                      <p className="text-[12px] font-medium text-[#473C33]">Resets service interval</p>
                      <p className="text-[11px] text-[#695C50]">
                        Turn off for wash, detailing, coating, or tyre visits.
                      </p>
                    </div>
                    <Switch checked={resetsInterval} onCheckedChange={setResetsInterval} />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="p-items" className="text-[12px] text-[#695C50]">
                      Line items (one per line)
                    </Label>
                    <Textarea
                      id="p-items"
                      rows={3}
                      value={billItemsText}
                      onChange={(e) => setBillItemsText(e.target.value)}
                      placeholder={"Synthetic engine oil & filter\nFront brake pads\nWheel alignment"}
                      className="mt-1 border-[#D2C9B8] text-[12px]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="p-hook" className="text-[12px] font-medium text-[#55692A] flex items-center gap-1.5">
                      <Repeat className="size-3.5" />
                      Next-visit reminder hook (optional)
                    </Label>
                    <Input
                      id="p-hook"
                      value={billHook}
                      onChange={(e) => setBillHook(e.target.value)}
                      placeholder="Rear tyres at 40% — recheck at 48,000 km"
                      className="mt-1 h-9 border-[#CFD9B5] bg-[#EDF1E1]/40 text-[12px]"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={issueBillMutation.isPending || scanState === "scanning"}
                  className="w-full h-10 bg-[#FEC868] text-[#473C33] hover:bg-[#f5bd58] font-medium"
                >
                  <Share2 className="size-4" />
                  {issueBillMutation.isPending
                    ? "Creating verified bill…"
                    : "Create Bill & Generate Shareable Card"}
                </Button>
              </form>
            )}

            {/* Tab: Issued Bills Audit Log */}
            {activeTab === "bills" && (
              <div className="rounded-2xl border border-[#E4DDD0] bg-white p-5 space-y-3">
                {bills.length === 0 ? (
                  <p className="py-10 text-center text-[13px] text-[#695C50]">
                    No bills issued yet. Create your first shareable bill in the Issue Bill tab.
                  </p>
                ) : (
                  bills.map((bill) => (
                    <div
                      key={bill.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4DDD0] bg-[#F9F6F0] px-4 py-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[13px] font-medium text-[#473C33]">
                            {bill.title}
                          </span>
                          <span className="pg-plate text-[10px]">{bill.registrationNumber}</span>
                        </div>
                        <p className="text-[11px] text-[#695C50] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span>{bill.vehicleModel}</span>
                          <span>·</span>
                          <span className="pg-num">{formatInr(bill.amount)}</span>
                          <span>·</span>
                          <span className="font-mono">Inv {bill.invoiceNumber}</span>
                          <span>·</span>
                          <span>{bill.date}</span>
                          {bill.fileUrl ? (
                            <span className="inline-flex items-center gap-1 rounded bg-[#EDF1E1] px-1.5 py-0.5 text-[10px] font-medium text-[#55692A]">
                              <FileText className="size-2.5" />
                              File attached
                            </span>
                          ) : bill.claimStatus === "unclaimed" ? (
                            <span className="inline-flex items-center gap-1 rounded bg-[#FAECE0] px-1.5 py-0.5 text-[10px] text-[#9B4E19]">
                              No file
                            </span>
                          ) : null}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {bill.claimStatus === "unclaimed" && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditBill(bill)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#D2C9B8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#473C33] hover:bg-[#EDF1E1] cursor-pointer"
                            >
                              <Pencil className="size-3 text-[#5F7536]" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingBill(bill)}
                              className="inline-flex items-center justify-center rounded-md border border-[#EFCBA9] bg-white p-1.5 text-[#9B4E19] hover:bg-[#FAECE0] cursor-pointer"
                              aria-label={`Delete ${bill.title}`}
                              title="Delete unclaimed bill"
                            >
                              <Trash2 className="size-3" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => openBillCard(bill)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#D2C9B8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#473C33] hover:bg-[#EDF1E1] cursor-pointer"
                        >
                          <Share2 className="size-3 text-[#5F7536]" />
                          Card &amp; Link
                        </button>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                            bill.claimStatus === "claimed"
                              ? "border-[#CFD9B5] bg-[#EDF1E1] text-[#55692A]"
                              : "border-[#EFCBA9] bg-[#FAECE0] text-[#9B4E19]"
                          }`}
                        >
                          {bill.claimStatus === "claimed" ? (
                            <>
                              <CheckCircle2 className="size-3" /> Claimed
                            </>
                          ) : (
                            "Unclaimed"
                          )}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Tab: Team & Roles */}
            {activeTab === "team" && canManageTeam && (
              <div className="space-y-5">
                <div className="rounded-2xl border border-[#E4DDD0] bg-white p-5 sm:p-6 space-y-5">
                  <div>
                    <h3 className="rg-title text-[17px] text-[#473C33]">
                      Team &amp; Role Access
                    </h3>
                    <p className="text-[12px] text-[#695C50]">
                      Share <span className="font-medium text-[#473C33]">{provider.name}</span> with managers or service advisors by email. Invited staff sign in with Google — no pilot invite code needed.
                    </p>
                  </div>

                  {/* Invite form */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      inviteMemberMutation.mutate();
                    }}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 rounded-xl border border-[#E4DDD0] bg-[#F9F6F0] p-3.5"
                  >
                    <div className="sm:col-span-6">
                      <Label htmlFor="invite-email" className="text-[11px] text-[#695C50]">
                        Teammate Google email
                      </Label>
                      <Input
                        id="invite-email"
                        type="email"
                        required
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="advisor@yourshop.in"
                        className="mt-1 h-9 bg-white border-[#D2C9B8] text-[13px]"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Label className="text-[11px] text-[#695C50]">Role</Label>
                      <Select
                        value={inviteRole}
                        onValueChange={(v) => setInviteRole(v as ProviderRole)}
                      >
                        <SelectTrigger className="mt-1 h-9 bg-white border-[#D2C9B8] text-[12px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="advisor">Advisor</SelectItem>
                          {isOwner && <SelectItem value="manager">Manager</SelectItem>}
                          {isOwner && <SelectItem value="owner">Owner</SelectItem>}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="sm:col-span-3 flex items-end">
                      <Button
                        type="submit"
                        disabled={inviteMemberMutation.isPending}
                        className="w-full h-9 bg-[#5F7536] text-white hover:bg-[#51652d] text-[12px]"
                      >
                        <UserPlus className="size-3.5" />
                        {inviteMemberMutation.isPending ? "Adding…" : "Add member"}
                      </Button>
                    </div>
                  </form>

                  {/* Role legend */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
                    <div className="rounded-lg border border-[#CFD9B5] bg-[#EDF1E1]/50 p-2.5">
                      <p className="font-medium text-[#55692A]">Owner</p>
                      <p className="text-[#695C50] mt-0.5">Full control: issue bills, manage all roles &amp; firm settings (primary owner can delete firm).</p>
                    </div>
                    <div className="rounded-lg border border-[#EFCBA9] bg-[#FAECE0]/50 p-2.5">
                      <p className="font-medium text-[#9B4E19]">Manager</p>
                      <p className="text-[#695C50] mt-0.5">Issue/view bills, view ROI, and add or remove Advisors.</p>
                    </div>
                    <div className="rounded-lg border border-[#E4DDD0] bg-[#F9F6F0] p-2.5">
                      <p className="font-medium text-[#473C33]">Advisor</p>
                      <p className="text-[#695C50] mt-0.5">Issue &amp; view service bills for this firm only.</p>
                    </div>
                  </div>

                  {/* Member list */}
                  <div className="space-y-2">
                    {teamData?.primaryOwner && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4DDD0] bg-[#F9F6F0] px-4 py-3">
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-[#473C33] truncate">
                            {teamData.primaryOwner.name}
                          </p>
                          <p className="text-[11px] text-[#695C50] truncate">
                            {teamData.primaryOwner.email}
                          </p>
                        </div>
                        <span className="inline-flex items-center rounded-full border border-[#5F7536]/30 bg-[#EDF1E1] px-2.5 py-0.5 text-[11px] font-medium text-[#55692A]">
                          Primary Owner
                        </span>
                      </div>
                    )}

                    {(teamData?.members ?? []).map((m) => {
                      const canRemove =
                        isOwner || (activeRole === "manager" && m.role === "advisor") || m.userId === user.id;
                      return (
                        <div
                          key={m.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4DDD0] bg-white px-4 py-3"
                        >
                          <div className="min-w-0">
                            <p className="text-[13px] font-medium text-[#473C33] flex flex-wrap items-center gap-2">
                              <span className="truncate">{m.name || m.email}</span>
                              {!m.userId && (
                                <span className="rounded-full border border-[#EFCBA9] bg-[#FAECE0] px-2 py-0.5 text-[10px] text-[#9B4E19]">
                                  Pending sign-in
                                </span>
                              )}
                            </p>
                            {m.name && (
                              <p className="text-[11px] text-[#695C50] truncate">{m.email}</p>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            {isOwner ? (
                              <Select
                                value={m.role}
                                onValueChange={(role) =>
                                  updateMemberRoleMutation.mutate({
                                    memberId: m.id,
                                    role: role as ProviderRole,
                                  })
                                }
                              >
                                <SelectTrigger className="h-8 w-[112px] border-[#D2C9B8] text-[11px]">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="advisor">Advisor</SelectItem>
                                  <SelectItem value="manager">Manager</SelectItem>
                                  <SelectItem value="owner">Owner</SelectItem>
                                </SelectContent>
                              </Select>
                            ) : (
                              <span
                                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                                  ROLE_BADGE_STYLES[m.role]
                                }`}
                              >
                                {ROLE_LABELS[m.role]}
                              </span>
                            )}

                            {canRemove && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={removeMemberMutation.isPending}
                                onClick={() => removeMemberMutation.mutate(m.id)}
                                className="h-8 px-2 text-[#9B4E19] hover:bg-[#FAECE0] hover:text-[#7a3b11]"
                                aria-label={`Remove ${m.email}`}
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {(teamData?.members ?? []).length === 0 && (
                      <p className="py-4 text-center text-[12px] text-[#695C50]">
                        No additional teammates yet. Add a manager or advisor above.
                      </p>
                    )}
                  </div>
                </div>

                {/* Danger zone: delete firm (primary owner only) */}
                {isPrimaryOwner && (
                  <div className="rounded-2xl border border-[#EFCBA9] bg-[#FAECE0]/45 p-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-0.5">
                      <h4 className="text-[14px] font-medium text-[#9B4E19]">Delete partner firm</h4>
                      <p className="text-[12px] text-[#695C50]">
                        Removes <strong>{provider.name}</strong>, team access, and unclaimed bills. Bills already claimed by customers stay safely in their garages.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setDeleteDialogOpen(true)}
                      className="h-9 border-[#C8643C]/40 bg-white text-[#9B4E19] hover:bg-[#FAECE0]"
                    >
                      <Trash2 className="size-3.5" />
                      Delete firm
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Tab: Counter Poster */}
            {activeTab === "poster" && (
              <div className="rounded-2xl border border-[#E4DDD0] bg-white p-5">
                <DealerPosterPanel />
              </div>
            )}
          </section>
        )}
      </main>

      <ShareBillDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        cardInput={shareCard}
        alreadyClaimed={shareClaimed}
        nextVisitHook={shareHook}
        claimUrlOverride={shareClaimUrl}
      />

      {/* Add Another Firm Dialog */}
      <Dialog open={addFirmOpen} onOpenChange={setAddFirmOpen}>
        <DialogContent className="max-w-lg bg-[#F9F6F0] border-[#E4DDD0] text-[#473C33]">
          <DialogHeader>
            <DialogTitle className="rg-title text-[20px]">Register another partner firm</DialogTitle>
            <DialogDescription className="text-[12px] text-[#695C50]">
              Manage multiple branches, dealerships, or studios from one account. Each new firm requires your pilot invite code.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              registerMutation.mutate();
            }}
            className="space-y-3 pt-1"
          >
            <div>
              <Label htmlFor="add-invite-code" className="text-[12px] font-medium text-[#9B4E19]">
                Special invite code *
              </Label>
              <Input
                id="add-invite-code"
                type="password"
                required
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="Enter pilot invite code"
                className="mt-1 h-9 border-[#EFCBA9] bg-white font-mono text-[13px]"
              />
            </div>
            <div>
              <Label htmlFor="add-shop-name" className="text-[12px] text-[#695C50]">
                Firm / Branch name *
              </Label>
              <Input
                id="add-shop-name"
                required
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="e.g., GlossLab Detailing Indiranagar"
                className="mt-1 h-9 border-[#D2C9B8] bg-white"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-[12px] text-[#695C50]">Category</Label>
                <Select
                  value={shopCategory}
                  onValueChange={(v) => setShopCategory(v as PartnerCategory)}
                >
                  <SelectTrigger className="mt-1 h-9 border-[#D2C9B8] bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORY_OPTIONS.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="add-shop-city" className="text-[12px] text-[#695C50]">
                  City *
                </Label>
                <Input
                  id="add-shop-city"
                  required
                  value={shopCity}
                  onChange={(e) => setShopCity(e.target.value)}
                  className="mt-1 h-9 border-[#D2C9B8] bg-white"
                />
              </div>
              <div>
                <Label htmlFor="add-shop-email" className="text-[12px] text-[#695C50]">
                  Contact email
                </Label>
                <Input
                  id="add-shop-email"
                  type="email"
                  value={shopEmail}
                  onChange={(e) => setShopEmail(e.target.value)}
                  className="mt-1 h-9 border-[#D2C9B8] bg-white"
                />
              </div>
              <div>
                <Label htmlFor="add-shop-gst" className="text-[12px] text-[#695C50]">
                  GSTIN
                </Label>
                <Input
                  id="add-shop-gst"
                  value={shopGstin}
                  onChange={(e) => setShopGstin(e.target.value)}
                  className="mt-1 h-9 border-[#D2C9B8] bg-white font-mono text-[12px]"
                />
              </div>
            </div>
            <Button
              type="submit"
              disabled={registerMutation.isPending}
              className="w-full h-10 bg-[#FEC868] text-[#473C33] hover:bg-[#f5bd58] font-medium"
            >
              {registerMutation.isPending ? "Adding firm…" : "Add Partner Firm"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Unclaimed Bill Dialog */}
      <Dialog open={Boolean(editingBill)} onOpenChange={(open) => !open && setEditingBill(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto bg-[#F9F6F0] border-[#E4DDD0] text-[#473C33]">
          <DialogHeader>
            <DialogTitle className="rg-title text-[20px]">Edit issued bill</DialogTitle>
            <DialogDescription className="text-[12px] text-[#695C50]">
              Fix typos in the number plate, invoice #, amount, or items before the customer claims this bill. Claimed bills are locked.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateBillMutation.mutate();
            }}
            className="space-y-3 pt-1"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="edit-plate" className="text-[12px] font-medium text-[#55692A]">
                  Vehicle number plate *
                </Label>
                <Input
                  id="edit-plate"
                  required
                  value={editPlate}
                  onChange={(e) => setEditPlate(e.target.value.toUpperCase())}
                  className="mt-1 h-9 border-[#CFD9B5] bg-white font-mono text-[13px]"
                />
              </div>
              <div>
                <Label htmlFor="edit-model" className="text-[12px] text-[#695C50]">
                  Vehicle model *
                </Label>
                <Input
                  id="edit-model"
                  required
                  value={editModel}
                  onChange={(e) => setEditModel(e.target.value)}
                  className="mt-1 h-9 border-[#D2C9B8] bg-white text-[13px]"
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="edit-title" className="text-[12px] text-[#695C50]">
                  Service title *
                </Label>
                <Input
                  id="edit-title"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="mt-1 h-9 border-[#D2C9B8] bg-white text-[13px]"
                />
              </div>
              <div>
                <Label htmlFor="edit-odo" className="text-[12px] text-[#695C50]">
                  Odometer (km) *
                </Label>
                <Input
                  id="edit-odo"
                  type="number"
                  required
                  min={0}
                  value={editOdo}
                  onChange={(e) => setEditOdo(e.target.value)}
                  className="mt-1 h-9 border-[#D2C9B8] bg-white font-mono text-[13px]"
                />
              </div>
              <div>
                <Label htmlFor="edit-amount" className="text-[12px] text-[#695C50]">
                  Total paid (INR) *
                </Label>
                <Input
                  id="edit-amount"
                  type="number"
                  required
                  min={0}
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="mt-1 h-9 border-[#D2C9B8] bg-white font-mono text-[13px]"
                />
              </div>
              <div>
                <Label htmlFor="edit-date" className="text-[12px] text-[#695C50]">
                  Service date *
                </Label>
                <Input
                  id="edit-date"
                  type="date"
                  required
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="mt-1 h-9 border-[#D2C9B8] bg-white text-[13px]"
                />
              </div>
              <div>
                <Label htmlFor="edit-inv" className="text-[12px] text-[#695C50]">
                  Invoice # *
                </Label>
                <Input
                  id="edit-inv"
                  required
                  value={editInvoice}
                  onChange={(e) => setEditInvoice(e.target.value)}
                  className="mt-1 h-9 border-[#D2C9B8] bg-white font-mono text-[12px]"
                />
              </div>
              <div className="sm:col-span-2 flex items-center justify-between rounded-lg border border-[#E4DDD0] bg-white px-3 py-2">
                <p className="text-[12px] font-medium text-[#473C33]">Resets service interval</p>
                <Switch checked={editResetsInterval} onCheckedChange={setEditResetsInterval} />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="edit-items" className="text-[12px] text-[#695C50]">
                  Line items (one per line)
                </Label>
                <Textarea
                  id="edit-items"
                  rows={3}
                  value={editItemsText}
                  onChange={(e) => setEditItemsText(e.target.value)}
                  className="mt-1 border-[#D2C9B8] bg-white text-[12px]"
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="edit-hook" className="text-[12px] text-[#55692A]">
                  Next-visit reminder hook (optional)
                </Label>
                <Input
                  id="edit-hook"
                  value={editHook}
                  onChange={(e) => setEditHook(e.target.value)}
                  className="mt-1 h-9 border-[#CFD9B5] bg-white text-[12px]"
                />
              </div>
              <div className="sm:col-span-2">
                <Label className="text-[12px] text-[#695C50]">
                  Bill PDF / photo (sent to owner once claimed)
                </Label>
                <input
                  ref={editFileInputRef}
                  type="file"
                  accept=".pdf,image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
                  className="hidden"
                  onChange={(e) => {
                    const picked = e.target.files?.[0];
                    if (picked) void handleEditFilePick(picked);
                    if (editFileInputRef.current) editFileInputRef.current.value = "";
                  }}
                />
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[#D2C9B8] bg-white p-3">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => editFileInputRef.current?.click()}
                      className="h-8 border-[#D2C9B8] bg-[#F9F6F0] text-[12px]"
                    >
                      <Upload className="size-3.5" />
                      {editFile || (editingBill?.fileUrl && !editRemoveFile)
                        ? "Replace bill file"
                        : "Attach bill PDF / photo"}
                    </Button>
                    {editFile ? (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-[#CFD9B5] bg-[#EDF1E1]/60 px-2 py-1 text-[11px] text-[#55692A]">
                        <FileText className="size-3 shrink-0" />
                        <span className="max-w-[180px] truncate">{editFile.name}</span>
                        <button
                          type="button"
                          onClick={() => setEditFile(null)}
                          className="hover:text-[#473C33] cursor-pointer"
                          aria-label="Clear new file"
                        >
                          <X className="size-3" />
                        </button>
                      </span>
                    ) : editingBill?.fileUrl && !editRemoveFile ? (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E4DDD0] bg-[#F9F6F0] px-2 py-1 text-[11px] text-[#473C33]">
                        <FileText className="size-3 text-[#5F7536] shrink-0" />
                        <span className="max-w-[180px] truncate">
                          {editingBill.fileName || "Attached bill"}
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditRemoveFile(true)}
                          className="text-[#9B4E19] hover:text-[#7a3b11] cursor-pointer"
                          aria-label="Remove existing file"
                        >
                          <X className="size-3" />
                        </button>
                      </span>
                    ) : (
                      <span className="text-[11px] text-[#9B4E19]">
                        {editRemoveFile ? "Current file will be removed on save." : "No file attached yet."}
                      </span>
                    )}
                  </div>
                </div>
                {editFileError && (
                  <p className="mt-1 text-[11px] text-[#9B4E19]">{editFileError}</p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingBill(null)}
                className="h-9 border-[#D2C9B8] bg-white text-[#473C33]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={updateBillMutation.isPending}
                className="h-9 bg-[#5F7536] text-white hover:bg-[#51652d]"
              >
                {updateBillMutation.isPending ? "Saving…" : "Save Changes"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirm Delete Unclaimed Bill Dialog */}
      <AlertDialog open={Boolean(deletingBill)} onOpenChange={(open) => !open && setDeletingBill(null)}>
        <AlertDialogContent className="bg-[#F9F6F0] border-[#E4DDD0] text-[#473C33]">
          <AlertDialogHeader>
            <AlertDialogTitle className="rg-title text-[18px]">
              Delete unclaimed bill?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[13px] text-[#695C50]">
              This permanently removes <strong>{deletingBill?.title}</strong> ({deletingBill?.registrationNumber}) and its attached file and claim link. Only unclaimed bills can be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-[#D2C9B8] bg-white text-[#473C33]">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingBill && deleteBillMutation.mutate(deletingBill)}
              disabled={deleteBillMutation.isPending}
              className="bg-[#9B4E19] text-white hover:bg-[#7f3e12]"
            >
              {deleteBillMutation.isPending ? "Deleting…" : "Yes, delete bill"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirm Delete Firm Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="bg-[#F9F6F0] border-[#E4DDD0] text-[#473C33]">
          <AlertDialogHeader>
            <AlertDialogTitle className="rg-title text-[18px]">
              Delete {provider?.name}?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[13px] text-[#695C50]">
              This permanently removes this partner firm, all team role invitations, and its unclaimed bills/attachments. Bills already claimed by vehicle owners remain safely inside their garages.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-[#D2C9B8] bg-white text-[#473C33]">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => provider && deleteFirmMutation.mutate(provider.id)}
              disabled={deleteFirmMutation.isPending}
              className="bg-[#9B4E19] text-white hover:bg-[#7f3e12]"
            >
              {deleteFirmMutation.isPending ? "Deleting…" : "Yes, delete firm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
