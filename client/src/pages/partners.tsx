import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import {
  BadgeCheck,
  Building2,
  CheckCircle2,
  Clock,
  Droplets,
  FileText,
  Gauge,
  KeyRound,
  Lock,
  QrCode,
  Repeat,
  Share2,
  ShieldCheck,
  Sparkles,
  Store,
  Upload,
  Wrench,
  X,
} from "lucide-react";
import type { PartnerCategory, ServiceProvider, SharedBill } from "@shared/schema";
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
import { toast } from "@/hooks/use-toast";
import { fetchCurrentUser } from "@/lib/api";
import { formatInr } from "@/lib/partner-demo-data";
import { ShareBillDialog } from "@/components/partners/share-bill-dialog";
import { DealerPosterPanel } from "@/components/partners/dealer-poster-tab";
import type { ShareBillCardInput } from "@/lib/share-bill-card";

interface PartnerMeResponse {
  provider: ServiceProvider | null;
  onboardingLocked: boolean;
  onboardingConfigured: boolean;
  stats: {
    billsSent: number;
    billsClaimed: number;
    armedFollowUps: number;
    repeatPipelineInr: number;
  };
}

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

async function fetchPartnerMe(): Promise<PartnerMeResponse> {
  const res = await fetch("/api/partners/me", { credentials: "include" });
  if (!res.ok) throw new Error("Failed to load partner profile");
  return res.json();
}

async function fetchPartnerBills(): Promise<SharedBill[]> {
  const res = await fetch("/api/partners/bills", { credentials: "include" });
  if (!res.ok) throw new Error("Failed to load partner bills");
  return res.json();
}

export default function PartnersPage() {
  const queryClient = useQueryClient();
  const { data: user, isLoading: userLoading } = useQuery({
    queryKey: ["currentUser"],
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const { data: partnerMe, isLoading: partnerLoading } = useQuery({
    queryKey: ["partnerMe"],
    queryFn: fetchPartnerMe,
    enabled: Boolean(user),
    retry: false,
  });

  const provider = partnerMe?.provider ?? null;

  const { data: bills = [] } = useQuery({
    queryKey: ["partnerBills"],
    queryFn: fetchPartnerBills,
    enabled: Boolean(provider),
  });

  const [activeTab, setActiveTab] = useState<"issue" | "bills" | "poster">("issue");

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
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
      return body as ServiceProvider;
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["partnerMe"] });
      toast({
        title: "Partner shop activated",
        description: `${created.name} is ready to issue verified bills.`,
      });
      setInviteCode("");
    },
    onError: (err: Error) => {
      toast({ title: "Onboarding locked", description: err.message, variant: "destructive" });
    },
  });

  const issueBillMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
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
      toast({
        title: "Verified bill created",
        description: `Share card & live claim link ready for ${created.registrationNumber}.`,
      });
    },
    onError: (err: Error) => {
      toast({ title: "Could not issue bill", description: err.message, variant: "destructive" });
    },
  });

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
                Send verified service bills that bring customers back.
              </h1>
              <p className="text-[14px] sm:text-[15px] text-[#E9EEDB] max-w-xl leading-relaxed">
                For workshops, detailing studios, wash centres, and dealerships. Share a clean branded bill card on WhatsApp, arm next-visit reminders, and let owners claim the full PDF into their Pocket Garage.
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                icon: Share2,
                title: "Share-safe WhatsApp cards",
                desc: "No thermal paper clutter. Generate crisp branded PNG summaries with zero owner phone or address printed.",
              },
              {
                icon: Repeat,
                title: "Armed repeat-visit hooks",
                desc: "Attach tyre rechecks, 6-month ceramic top-ups, or next service reminders that point back to your bays.",
              },
              {
                icon: ShieldCheck,
                title: "Zero POS changes",
                desc: "Works alongside Tally, Vyapar, Zoho, or legacy billing. Customers claim bills directly into their private account.",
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
            {/* Active shop summary + Live ROI Strip */}
            <div className="rounded-2xl border border-[#E4DDD0] bg-white p-5 space-y-4">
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
                    Creates a clean PNG card + private <code>/claim/…</code> link. Customers don&apos;t need an account to view the summary card.
                  </p>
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
                  <div className="sm:col-span-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    />
                    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-[#D2C9B8] bg-[#F9F6F0] p-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                        className="h-8 bg-white border-[#D2C9B8] text-[12px]"
                      >
                        <Upload className="size-3.5" />
                        {file ? "Change bill PDF / photo" : "Attach bill PDF / photo"}
                      </Button>
                      {file ? (
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E4DDD0] bg-white px-2 py-1 text-[11px]">
                          <FileText className="size-3 text-[#5F7536]" />
                          <span className="max-w-[200px] truncate">{file.name}</span>
                          <button
                            type="button"
                            onClick={() => setFile(null)}
                            className="text-[#695C50] hover:text-[#473C33] cursor-pointer"
                          >
                            <X className="size-3" />
                          </button>
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#695C50]">
                          Stored privately in Supabase — unlocked only when the owner claims.
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={issueBillMutation.isPending}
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
                        <p className="text-[11px] text-[#695C50]">
                          {bill.vehicleModel} · <span className="pg-num">{formatInr(bill.amount)}</span> ·{" "}
                          <span className="font-mono">Inv {bill.invoiceNumber}</span> · {bill.date}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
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
    </div>
  );
}
