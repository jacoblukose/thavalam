import { useMemo, useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Bell,
  Bike,
  Car,
  Check,
  CheckCircle2,
  ChevronRight,
  FileText,
  Fuel,
  ScanLine,
  ShieldCheck,
  User,
  Wrench,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { NotificationBell } from "@/components/notification-bell";
import { UserMenu } from "@/components/user-menu";
import { fetchAllDocuments, fetchCurrentUser, fetchVehicles } from "@/lib/api";

type PhoneScreen = "garage" | "vehicle" | "scan" | "alerts" | "profile";
type VehicleMiniTab = "service" | "fuel" | "docs";

interface PhoneVehicle {
  id: string;
  nickname: string;
  model: string;
  year: string;
  odoKm: number;
  lastServiceKm: number;
  nextServiceKm: number;
  fuelType: string;
  isBike: boolean;
  insuranceDays?: number | null;
  pucDays?: number | null;
}

function SimpleHomeIcon({ className, strokeWidth = 1.5 }: { className?: string; strokeWidth?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 10.2 12 3l9 7.2V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </svg>
  );
}

const DEMO_VEHICLES: PhoneVehicle[] = [
  {
    id: "gt650",
    nickname: "Weekend Twin",
    model: "Continental GT 650",
    year: "2023",
    odoKm: 14280,
    lastServiceKm: 10000,
    nextServiceKm: 15000,
    fuelType: "Petrol",
    isBike: true,
    insuranceDays: 142,
    pucDays: 9,
  },
  {
    id: "indie",
    nickname: "Daily Scooter",
    model: "River Indie EV",
    year: "2025",
    odoKm: 5690,
    lastServiceKm: 0,
    nextServiceKm: 10000,
    fuelType: "Electric",
    isBike: true,
    insuranceDays: 298,
    pucDays: null,
  },
  {
    id: "polo",
    nickname: "Sunday Hatch",
    model: "VW Polo GT TSI",
    year: "2021",
    odoKm: 38450,
    lastServiceKm: 30000,
    nextServiceKm: 40000,
    fuelType: "Petrol",
    isBike: false,
    insuranceDays: 84,
    pucDays: 52,
  },
];

const INITIAL_ALERTS = [
  {
    id: "a1",
    title: "PUC certificate expiring",
    body: "Sunday Hatch emission certificate expires in 9 days.",
    tag: "9 days left",
    urgent: true,
  },
  {
    id: "a2",
    title: "15,000 km periodic service",
    body: "Weekend Twin is 720 km away from its next scheduled service.",
    tag: "720 km left",
    urgent: true,
  },
  {
    id: "a3",
    title: "Fuel trend steady",
    body: "Average efficiency across your last 6 fill-ups is 26.4 km/L.",
    tag: "26.4 km/L",
    urgent: false,
  },
];

const FLOW_STEPS: Array<{
  num: string;
  screen: PhoneScreen;
  title: string;
  desc: string;
}> = [
  {
    num: "01",
    screen: "garage",
    title: "Your garage",
    desc: "Odometer readings, upcoming service progress, and quick-log actions designed for effortless one-handed checks.",
  },
  {
    num: "02",
    screen: "vehicle",
    title: "Vehicle logbook",
    desc: "Tap any ride to inspect service records, fuel efficiency bar charts, and saved insurance or PUC documents.",
  },
  {
    num: "03",
    screen: "scan",
    title: "Receipt scanning",
    desc: "Frame a workshop bill or fuel slip to auto-extract vendor, odometer, and spend before confirming.",
  },
  {
    num: "04",
    screen: "alerts",
    title: "Renewal alerts",
    desc: "Clear reminders before insurance, PUC, or scheduled service comes due — with a custom 7d–90d window in Profile.",
  },
];

// Sage & Honey light-only phone tokens (synced with /mobile/src/theme/colors.ts)
const P = {
  headerBg: "#5F7536",
  headerInk: "#FFFFFF",
  headerSub: "#E9EEDB",
  headerLine: "rgba(255, 255, 255, 0.22)",
  bg: "#F9F6F0",
  tint: "#F1ECE2",
  sageSoft: "#EDF1E1",
  sageSoftBorder: "#CFD9B5",
  alertBg: "rgba(210, 48, 38, 0.14)",
  alertBorder: "rgba(210, 48, 38, 0.44)",
  expiryText: "#A9261E",
  barNeutral: "#8E8373",
  line: "#E4DDD0",
  lineStrong: "#D2C9B8",
  ink: "#473C33",
  inkSec: "#695C50",
  inkMute: "#8B7E6F",
  sage: "#ABC270",
  sageText: "#55692A",
  honey: "#FEC868",
  apricot: "#FDA769",
  apricotText: "#9B4E19",
  track: "#E8E1D3",
  barMuted: "#D7DEC4",
} as const;

function km(n: number) {
  return `${n.toLocaleString("en-IN")} km`;
}

export default function MobileAppPage() {
  const [screen, setScreen] = useState<PhoneScreen>("garage");
  const [bumpTab, setBumpTab] = useState<"garage" | "scan" | "alerts" | "profile">("scan");
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [miniTab, setMiniTab] = useState<VehicleMiniTab>("service");
  const [alerts, setAlerts] = useState(INITIAL_ALERTS);
  const [scanState, setScanState] = useState<"idle" | "scanning" | "done">("idle");
  const [savedNotice, setSavedNotice] = useState(false);
  const [expiryWindow, setExpiryWindow] = useState<number>(30);

  const { data: user } = useQuery({
    queryKey: ["currentUser"],
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const { data: liveVehicles = [] } = useQuery({
    queryKey: ["vehicles"],
    queryFn: fetchVehicles,
    enabled: !!user,
    retry: false,
  });

  const { data: liveDocs = [] } = useQuery({
    queryKey: ["allDocuments"],
    queryFn: fetchAllDocuments,
    enabled: !!user,
    retry: false,
  });

  const vehicles: PhoneVehicle[] = useMemo(() => {
    if (liveVehicles.length > 0) {
      return liveVehicles.map((v) => {
        const lower = `${v.model} ${v.nickname} ${(v.tags || []).join(" ")}`.toLowerCase();
        const isBike =
          /(bike|enfield|gt\s*650|duke|ktm|cb\d|scooter|activa|ather|indie|river|vespa|yamaha|pulsar|apache|twin)/.test(
            lower,
          );
        const vDocs = liveDocs.filter((doc) => doc.vehicleId === v.id);
        const latestDays = (type: string) => {
          const matches = vDocs.filter((doc) => doc.type === type);
          if (matches.length === 0) return null;
          const latest = matches.reduce((a, b) => (b.expiryDate > a.expiryDate ? b : a));
          return Math.ceil((new Date(`${latest.expiryDate}T00:00:00`).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        };
        return {
          id: v.id,
          nickname: v.nickname,
          model: v.model,
          year: v.year,
          odoKm: v.odoKm,
          lastServiceKm: v.lastServiceKm,
          nextServiceKm: v.nextServiceKm,
          fuelType: v.fuelType.charAt(0).toUpperCase() + v.fuelType.slice(1),
          isBike,
          insuranceDays: latestDays("insurance"),
          pucDays: latestDays("puc"),
        };
      });
    }
    return DEMO_VEHICLES;
  }, [liveVehicles, liveDocs]);

  const activeVehicle = vehicles.find((v) => v.id === selectedVehicleId) ?? vehicles[0];
  const totalKm = vehicles.reduce((sum, v) => sum + v.odoKm, 0);
  const urgentDocCount =
    liveVehicles.length > 0
      ? liveDocs.filter((doc) => {
          const d = Math.ceil((new Date(doc.expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
          return d <= expiryWindow;
        }).length
      : alerts.filter((a) => a.urgent).length;

  const initials = (user?.alias || user?.name || "Sam Carter")
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  function handleRunScan() {
    setSavedNotice(false);
    setScanState("scanning");
    window.setTimeout(() => setScanState("done"), 800);
  }

  function handleSaveScan() {
    setSavedNotice(true);
    setScanState("idle");
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      {/* Pinned Top Bar (outside pg-sage-band so it stays visible while scrolling) */}
      <header className="sticky top-0 z-40 border-b border-white/20 bg-[#5F7536]/95 backdrop-blur-md">
          <div className="mx-auto flex h-15 max-w-6xl items-center justify-between gap-8 px-5 sm:px-8">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Logo className="size-5 text-white" />
              <span className="rg-title text-[15px] font-medium tracking-tight">
                Pocket Garage
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-7 text-[13px] font-normal text-[#E9EEDB]">
              <Link href="/" className="whitespace-nowrap shrink-0 transition-colors hover:text-white">
                Home
              </Link>
              <Link href="/garage" className="whitespace-nowrap shrink-0 transition-colors hover:text-white">
                Garage
              </Link>
              <Link
                href="/mobile"
                className="relative py-4 text-white font-medium whitespace-nowrap shrink-0"
              >
                Mobile app
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#FEC868]" />
              </Link>
              <Link href="/profile" className="whitespace-nowrap shrink-0 transition-colors hover:text-white">
                Profile
              </Link>
            </nav>

            <div className="flex items-center gap-2.5 shrink-0">
              {user && <NotificationBell />}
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

      {/* Full-bleed Sage Top Bar */}
      <div className="pg-sage-band pb-10">
        <section className="mx-auto max-w-6xl px-5 pt-9 pb-2 sm:px-8">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#FEC868]">
            Companion iOS &amp; Android App
          </p>
          <h1
            className="rg-title mt-2.5 font-medium tracking-tight text-white"
            style={{ fontSize: "clamp(2rem, 3.6vw, 2.9rem)", lineHeight: 1.08 }}
          >
            Your garage, tuned for one thumb.
          </h1>
          <p className="mt-3 max-w-xl text-[14.5px] leading-relaxed text-[#E9EEDB]">
            Explore the mobile experience below—synced automatically with your account, vehicles,
            documents, and reminder preferences.
          </p>
        </section>
      </div>

      {/* Rising Linen Beige Sheet */}
      <main className="pg-top-sheet relative -mt-6 flex-1">
        <div className="mx-auto grid max-w-6xl items-start gap-12 px-5 py-10 sm:px-8 lg:grid-cols-12 lg:py-12">
          {/* Left: Interactive flow steps */}
          <div className="lg:col-span-6">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#55692A]">
                Interactive Walkthrough
              </p>
              <span className="rounded border border-[#CFD9B5] bg-[#EDF1E1] px-2 py-0.5 font-mono text-[10px] text-[#55692A]">
                {liveVehicles.length > 0 ? "Live garage synced" : "iOS & Android"}
              </span>
            </div>

            <div className="mt-5 divide-y divide-border border-y border-border">
              {FLOW_STEPS.map((step) => {
                const active = screen === step.screen;
                return (
                  <button
                    key={step.num}
                    type="button"
                    onClick={() => {
                      setScreen(step.screen);
                      if (step.screen === "scan") setSavedNotice(false);
                    }}
                    className="group flex w-full items-start gap-4 py-4.5 text-left transition-colors cursor-pointer"
                  >
                    <span
                      className={`pg-num mt-0.5 text-[11px] font-medium ${
                        active ? "text-[#55692A]" : "text-[#8B7E6F]"
                      }`}
                    >
                      {step.num}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[14.5px] font-medium ${
                            active ? "text-foreground" : "text-foreground/80 group-hover:text-foreground"
                          }`}
                        >
                          {step.title}
                        </span>
                        <ChevronRight
                          className={`size-4 transition-transform ${
                            active
                              ? "translate-x-0.5 text-[#55692A]"
                              : "text-[#8B7E6F] group-hover:translate-x-0.5"
                          }`}
                          strokeWidth={1.4}
                        />
                      </div>
                      <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                        {step.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/garage">
                <Button className="h-9.5 rounded-md bg-[#FEC868] px-5 text-[13px] font-medium text-[#473C33] shadow-none hover:bg-[#fbd180] cursor-pointer">
                  Open web garage
                </Button>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setAlerts(INITIAL_ALERTS);
                  setScreen("garage");
                }}
                className="h-9.5 rounded-md border border-[#D2C9B8] bg-background px-4 text-[12.5px] font-medium text-foreground hover:bg-[#F1ECE2] cursor-pointer"
              >
                Reset walkthrough
              </button>
            </div>
          </div>

          {/* Right: Interactive Sage & Honey Phone Frame */}
          <div className="flex flex-col items-center lg:col-span-6">
            <div
              className="relative flex w-full max-w-[360px] flex-col overflow-hidden rounded-[44px] border-[8px] shadow-2xl"
              style={{
                height: "720px",
                backgroundColor: P.bg,
                borderColor: "#2B251F",
                color: P.ink,
              }}
            >
              {/* Status bar over Sage header */}
              <div
                className="flex items-center justify-between px-6 pt-3 pb-1.5 text-[11px] font-medium"
                style={{ backgroundColor: P.headerBg, color: P.headerInk }}
              >
                <span className="pg-num">9:41</span>
                <div className="h-6 w-24 rounded-full bg-[#14120E]" />
                <div className="flex items-center gap-1.5">
                  <div className="flex items-end gap-[1.5px]">
                    <span className="h-1.5 w-[2.5px] rounded-full bg-white" />
                    <span className="h-2 w-[2.5px] rounded-full bg-white" />
                    <span className="h-2.5 w-[2.5px] rounded-full bg-white" />
                    <span className="h-3 w-[2.5px] rounded-full bg-white/45" />
                  </div>
                  <div className="h-2.5 w-5 rounded-[3px] border border-white/70 p-[1.5px]">
                    <div className="h-full w-4/5 rounded-[1px] bg-white" />
                  </div>
                </div>
              </div>

              {/* Active phone screen */}
              <div className="relative flex-1 overflow-y-auto pb-6">
                <AnimatePresence mode="wait">
                  {screen === "garage" && (
                    <motion.div
                      key="garage"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.18 }}
                    >
                      {/* Sage Header Band */}
                      <div
                        className="px-5 pt-2 pb-8"
                        style={{ backgroundColor: P.headerBg, color: P.headerInk }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <Logo className="size-6 text-white" />
                            <div className="text-[16.5px] font-medium leading-tight tracking-tight">
                              Pocket Garage
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setScreen("profile")}
                            className="grid size-8 place-items-center rounded-full text-[11px] font-medium cursor-pointer"
                            style={{ backgroundColor: P.honey, color: P.ink }}
                          >
                            {initials}
                          </button>
                        </div>

                        <div
                          className="mt-3.5 grid grid-cols-[0.8fr_1.4fr_0.9fr] divide-x border-t pt-3"
                          style={{ borderColor: P.headerLine }}
                        >
                          <div className="pr-2" style={{ borderColor: P.headerLine }}>
                            <div className="font-mono text-[8.5px] uppercase tracking-[0.06em]" style={{ color: P.headerSub }}>
                              Rides
                            </div>
                            <div className="pg-num text-[17px] font-medium text-white">
                              {vehicles.length}
                            </div>
                          </div>
                          <div className="px-3" style={{ borderColor: P.headerLine }}>
                            <div className="font-mono text-[8.5px] uppercase tracking-[0.06em]" style={{ color: P.headerSub }}>
                              Total km
                            </div>
                            <div className="pg-num text-[17px] font-medium text-white whitespace-nowrap">
                              {totalKm.toLocaleString("en-IN")}
                            </div>
                          </div>
                          <div className="pl-3" style={{ borderColor: P.headerLine }}>
                            <div className="font-mono text-[8.5px] uppercase tracking-[0.06em]" style={{ color: P.headerSub }}>
                              Due ≤{expiryWindow}d
                            </div>
                            <div
                              className="pg-num text-[17px] font-medium"
                              style={{ color: urgentDocCount > 0 ? "#F8B3A9" : P.headerInk }}
                            >
                              {urgentDocCount}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Rising Linen Sheet */}
                      <div
                        className="-mt-5 rounded-t-[22px] px-4 pt-3 pb-4"
                        style={{ backgroundColor: P.bg }}
                      >
                        <div
                          className="mx-auto mb-3 h-[3px] w-9 rounded-full"
                          style={{ backgroundColor: P.lineStrong }}
                        />

                        {urgentDocCount > 0 && (
                          <button
                            type="button"
                            onClick={() => setScreen("alerts")}
                            className="mb-4 flex w-full items-center gap-2.5 rounded-md border px-3 py-2.5 text-left cursor-pointer"
                            style={{ backgroundColor: P.alertBg, borderColor: P.alertBorder }}
                          >
                            <span
                              className="flex-1 text-[11.5px] font-medium"
                              style={{ color: P.expiryText }}
                            >
                              {urgentDocCount} renewal {urgentDocCount === 1 ? "alert" : "alerts"} in next {expiryWindow}d
                            </span>
                            <ChevronRight className="size-3.5" style={{ color: P.expiryText }} strokeWidth={1.4} />
                          </button>
                        )}

                        <div className="mb-1 flex items-center justify-between">
                          <span className="font-mono text-[9px] uppercase tracking-[0.08em]" style={{ color: P.inkMute }}>
                            Vehicles
                          </span>
                          <span className="text-[11px] font-medium" style={{ color: P.sageText }}>
                            Tap to inspect
                          </span>
                        </div>

                        <div className="space-y-1.5 border-t pt-2" style={{ borderColor: P.line }}>
                          {vehicles.map((v) => {
                            const span = Math.max(1, v.nextServiceKm - v.lastServiceKm);
                            const pct = Math.min(100, Math.max(4, Math.round(((v.odoKm - v.lastServiceKm) / span) * 100)));
                            const remaining = v.nextServiceKm - v.odoKm;
                            const isOverdue = remaining <= 0;
                            const insUrgent = v.insuranceDays != null && v.insuranceDays <= expiryWindow;
                            const pucUrgent = v.pucDays != null && v.pucDays <= expiryWindow;
                            const isExpiring = isOverdue || insUrgent || pucUrgent;
                            const fmtDays = (d: number) =>
                              d < 0 ? `Expired ${Math.abs(d)}d ago` : d === 0 ? "Expires today" : `${d}d left`;
                            return (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() => {
                                  setSelectedVehicleId(v.id);
                                  setMiniTab("service");
                                  setScreen("vehicle");
                                }}
                                className={`flex flex-col gap-2 py-3 text-left transition-opacity hover:opacity-80 cursor-pointer ${
                                  isExpiring ? "-mx-2.5 w-[calc(100%+20px)] rounded-lg border px-2.5" : "w-full border-b"
                                }`}
                                style={
                                  isExpiring
                                    ? { backgroundColor: P.alertBg, borderColor: P.alertBorder }
                                    : { borderColor: P.line }
                                }
                              >
                                <div className="flex items-center gap-2.5">
                                  <div
                                    className="relative grid size-8.5 shrink-0 place-items-center rounded-md"
                                    style={{
                                      backgroundColor: P.tint,
                                      border: `1px solid ${P.line}`,
                                      color: P.ink,
                                    }}
                                  >
                                    {v.isBike ? (
                                      <Bike className="size-4" strokeWidth={1.35} />
                                    ) : (
                                      <Car className="size-4" strokeWidth={1.35} />
                                    )}
                                    {v.fuelType.toLowerCase() === "electric" && (
                                      <span
                                        aria-label="Electric vehicle"
                                        className="absolute -bottom-1 -right-1 grid size-3.5 place-items-center rounded-full border"
                                        style={{
                                          backgroundColor: P.sage,
                                          borderColor: P.bg,
                                          color: P.ink,
                                        }}
                                      >
                                        <Zap className="size-2 fill-current" strokeWidth={1.5} />
                                      </span>
                                    )}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="truncate text-[13px] font-medium" style={{ color: P.ink }}>
                                      {v.nickname}
                                    </div>
                                    <div className="truncate text-[10.5px]" style={{ color: P.inkSec }}>
                                      {v.model}
                                    </div>
                                  </div>
                                  <ChevronRight className="size-3.5 shrink-0" style={{ color: P.inkMute }} strokeWidth={1.35} />
                                </div>
                                <div
                                  className="h-[2.5px] w-full overflow-hidden rounded-full"
                                  style={{ backgroundColor: P.track }}
                                >
                                  <div
                                    className="h-full rounded-full"
                                    style={{ width: `${pct}%`, backgroundColor: P.barNeutral }}
                                  />
                                </div>
                                <div className="pg-num flex flex-wrap items-center gap-x-1.5 text-[9.5px]" style={{ color: P.inkMute }}>
                                  <span>
                                    Odo: <span style={{ color: P.ink }}>{km(v.odoKm)}</span>
                                  </span>
                                  <span style={{ color: P.lineStrong }}>·</span>
                                  <span>
                                    Next svc:{" "}
                                    <span style={{ color: isOverdue ? P.expiryText : P.ink }}>
                                      {isOverdue ? "Overdue" : km(v.nextServiceKm)}
                                    </span>
                                  </span>
                                </div>
                                {(v.insuranceDays != null || v.pucDays != null) && (
                                  <div className="pg-num flex flex-wrap items-center gap-x-1.5 text-[9.2px]" style={{ color: P.inkMute }}>
                                    {v.insuranceDays != null && (
                                      <span>
                                        Insurance:{" "}
                                        <span style={{ color: insUrgent ? P.expiryText : P.inkMute, fontWeight: insUrgent ? 500 : 400 }}>
                                          {fmtDays(v.insuranceDays)}
                                        </span>
                                      </span>
                                    )}
                                    {v.insuranceDays != null && v.pucDays != null && (
                                      <span style={{ color: P.lineStrong }}>·</span>
                                    )}
                                    {v.pucDays != null && (
                                      <span>
                                        PUC:{" "}
                                        <span style={{ color: pucUrgent ? P.expiryText : P.inkMute, fontWeight: pucUrgent ? 500 : 400 }}>
                                          {fmtDays(v.pucDays)}
                                        </span>
                                      </span>
                                    )}
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {screen === "vehicle" && activeVehicle && (
                    <motion.div
                      key="vehicle"
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -8 }}
                      transition={{ duration: 0.18 }}
                    >
                      <div className="px-5 pt-2 pb-8" style={{ backgroundColor: P.headerBg, color: P.headerInk }}>
                        <button
                          type="button"
                          onClick={() => setScreen("garage")}
                          className="mb-2 inline-flex items-center gap-1 text-[11.5px] font-medium text-white cursor-pointer"
                        >
                          <ArrowLeft className="size-3.5" strokeWidth={1.5} />
                          Garage
                        </button>
                        <div className="text-[22px] font-medium tracking-tight">{activeVehicle.nickname}</div>
                        <div className="pg-num mt-0.5 text-[10px]" style={{ color: P.headerSub }}>
                          {activeVehicle.model} · {activeVehicle.fuelType} · {activeVehicle.year}
                        </div>

                        <div className="mt-4 flex items-end justify-between text-[11px]">
                          <div>
                            <div className="font-mono text-[8.5px] uppercase tracking-[0.06em]" style={{ color: P.headerSub }}>
                              Odometer
                            </div>
                            <div className="pg-num text-[16px] font-medium">{km(activeVehicle.odoKm)}</div>
                          </div>
                          <div className="text-right">
                            <div className="font-mono text-[8.5px] uppercase tracking-[0.06em]" style={{ color: P.headerSub }}>
                              Next service
                            </div>
                            <div className="pg-num text-[16px] font-medium" style={{ color: P.honey }}>
                              {km(activeVehicle.nextServiceKm)}
                            </div>
                          </div>
                        </div>
                        <div className="mt-2 h-[3px] w-full overflow-hidden rounded-full bg-white/25">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, Math.max(8, Math.round(((activeVehicle.odoKm - activeVehicle.lastServiceKm) / Math.max(1, activeVehicle.nextServiceKm - activeVehicle.lastServiceKm)) * 100)))}%`,
                              backgroundColor: P.honey,
                            }}
                          />
                        </div>
                      </div>

                      <div className="-mt-5 rounded-t-[22px] px-4 pt-4 pb-6" style={{ backgroundColor: P.bg }}>
                        <div className="flex gap-5 border-b text-[12px]" style={{ borderColor: P.line }}>
                          {(
                            [
                              { key: "service", label: "Service", icon: Wrench },
                              { key: "fuel", label: "Fuel", icon: Fuel },
                              { key: "docs", label: "Docs", icon: FileText },
                            ] as const
                          ).map((t) => {
                            const IconComp = t.icon;
                            const act = miniTab === t.key;
                            return (
                              <button
                                key={t.key}
                                type="button"
                                onClick={() => setMiniTab(t.key)}
                                className="relative inline-flex items-center gap-1.5 pb-2.5 cursor-pointer"
                                style={{ color: act ? P.ink : P.inkMute, fontWeight: act ? 500 : 400 }}
                              >
                                <IconComp className="size-3.5" strokeWidth={1.35} />
                                {t.label}
                                {act && (
                                  <span
                                    className="absolute inset-x-0 bottom-0 h-[2px]"
                                    style={{ backgroundColor: P.sage }}
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>

                        <div className="mt-3">
                          {miniTab === "service" && (
                            <div className="divide-y" style={{ borderColor: P.line }}>
                              {[
                                { title: "10,000 km Periodic Service", meta: "Aug 21 · 10,000 km", cost: "₹3,860" },
                                { title: "Brake Fluid & Front Pads", meta: "May 04 · 8,420 km", cost: "₹2,450" },
                                { title: "Chain Clean & Lube", meta: "Feb 18 · 6,910 km", cost: "₹450" },
                              ].map((r) => (
                                <div key={r.title} className="flex items-center justify-between py-3">
                                  <div>
                                    <div className="text-[12.5px] font-medium">{r.title}</div>
                                    <div className="pg-num text-[9.5px]" style={{ color: P.inkMute }}>
                                      {r.meta}
                                    </div>
                                  </div>
                                  <div className="pg-num text-[12px]">{r.cost}</div>
                                </div>
                              ))}
                              <div className="pt-4">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSavedNotice(false);
                                    setScreen("scan");
                                  }}
                                  className="flex h-10 w-full items-center justify-center gap-2 rounded-md text-[12.5px] font-medium cursor-pointer"
                                  style={{ backgroundColor: P.honey, color: P.ink }}
                                >
                                  <ScanLine className="size-3.5" strokeWidth={1.5} />
                                  Scan receipt to log service
                                </button>
                              </div>
                            </div>
                          )}

                          {miniTab === "fuel" && (
                            <div>
                              <div className="flex items-center justify-between text-[10px]">
                                <span className="font-mono uppercase tracking-[0.06em]" style={{ color: P.inkMute }}>
                                  Efficiency (km/L)
                                </span>
                                <span className="pg-num font-medium" style={{ color: P.sageText }}>
                                  26.4 avg
                                </span>
                              </div>
                              <div
                                className="mt-4 flex h-32 items-end justify-between gap-2 border-b pb-2"
                                style={{ borderColor: P.lineStrong }}
                              >
                                {[
                                  { lbl: "Aug", val: 24.8 },
                                  { lbl: "Sep", val: 26.1 },
                                  { lbl: "Oct", val: 23.9 },
                                  { lbl: "Nov", val: 27.0 },
                                  { lbl: "Dec", val: 25.4 },
                                  { lbl: "Now", val: 28.2 },
                                ].map((pt, i) => (
                                  <div key={pt.lbl} className="flex flex-1 flex-col items-center gap-1">
                                    <span className="pg-num text-[8.5px]" style={{ color: P.ink }}>
                                      {pt.val.toFixed(1)}
                                    </span>
                                    <div
                                      className="w-full rounded-t"
                                      style={{
                                        height: `${Math.round(((pt.val - 19) / 11) * 90)}px`,
                                        backgroundColor: i === 5 ? P.honey : P.barMuted,
                                      }}
                                    />
                                  </div>
                                ))}
                              </div>
                              <div className="mt-1.5 flex justify-between px-1 text-[9px]" style={{ color: P.inkMute }}>
                                {["Aug", "Sep", "Oct", "Nov", "Dec", "Now"].map((lbl, i) => (
                                  <span key={lbl} style={{ color: i === 5 ? P.ink : P.inkMute }}>
                                    {lbl}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {miniTab === "docs" && (
                            <div className="space-y-1.5">
                              {[
                                { title: "Comprehensive Insurance", exp: "Nov 18, 2027", ok: true },
                                { title: "PUC Emission Cert", exp: "9 days left", ok: false },
                                { title: "Registration (RC)", exp: "Verified", ok: true },
                              ].map((d) => (
                                <div
                                  key={d.title}
                                  className={`flex items-center justify-between py-2.5 ${
                                    d.ok ? "border-b" : "-mx-2.5 rounded-lg border px-2.5"
                                  }`}
                                  style={
                                    d.ok
                                      ? { borderColor: P.line }
                                      : { backgroundColor: P.alertBg, borderColor: P.alertBorder }
                                  }
                                >
                                  <div className="flex items-center gap-2.5">
                                    <ShieldCheck
                                      className="size-4"
                                      strokeWidth={1.4}
                                      style={{ color: d.ok ? P.inkMute : P.expiryText }}
                                    />
                                    <div>
                                      <div className="text-[12.5px] font-medium">{d.title}</div>
                                      <div
                                        className="pg-num text-[9.5px]"
                                        style={{ color: d.ok ? P.inkMute : P.expiryText }}
                                      >
                                        {d.exp}
                                      </div>
                                    </div>
                                  </div>
                                  <ChevronRight className="size-3.5" style={{ color: P.inkMute }} strokeWidth={1.35} />
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {screen === "scan" && (
                    <motion.div
                      key="scan"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.18 }}
                    >
                      <div className="px-5 pt-2 pb-7" style={{ backgroundColor: P.headerBg, color: P.headerInk }}>
                        <div className="font-mono text-[9px] uppercase tracking-[0.1em]" style={{ color: P.honey }}>
                          Quick log
                        </div>
                        <div className="mt-1 text-[22px] font-medium tracking-tight">Scan receipt</div>
                        <div className="mt-1 text-[11.5px]" style={{ color: P.headerSub }}>
                          Frame any fuel slip or service invoice to auto-fill.
                        </div>

                        {/* Crisp minimal viewfinder */}
                        <div className="relative mt-4 flex h-44 items-center justify-center rounded-xl border border-white/20 bg-black/15">
                          <span className="absolute left-3.5 top-3.5 size-5 rounded-tl border-l-2 border-t-2" style={{ borderColor: P.honey }} />
                          <span className="absolute right-3.5 top-3.5 size-5 rounded-tr border-r-2 border-t-2" style={{ borderColor: P.honey }} />
                          <span className="absolute bottom-3.5 left-3.5 size-5 rounded-bl border-b-2 border-l-2" style={{ borderColor: P.honey }} />
                          <span className="absolute bottom-3.5 right-3.5 size-5 rounded-br border-b-2 border-r-2" style={{ borderColor: P.honey }} />
                          <div className="w-40 rounded bg-white px-3.5 py-3 text-left text-[#473C33] shadow">
                            <div className="border-b border-[#E4DDD0] pb-1.5 text-center font-mono text-[8px] tracking-[0.06em]">
                              SHELL INDIRANAGAR
                            </div>
                            <div className="mt-2 flex justify-between font-mono text-[7.5px] text-[#695C50]">
                              <span>Petrol</span>
                              <span>9.80 L</span>
                            </div>
                            <div className="mt-1 flex justify-between font-mono text-[7.5px] text-[#695C50]">
                              <span>Rate / L</span>
                              <span>₹106.12</span>
                            </div>
                            <div className="mt-2 flex justify-between border-t border-[#E4DDD0] pt-1.5 font-mono text-[8.5px]">
                              <span>TOTAL</span>
                              <span style={{ color: P.apricotText }}>₹1,040</span>
                            </div>
                          </div>
                          {scanState === "scanning" && (
                            <motion.div
                              initial={{ top: "18%" }}
                              animate={{ top: "82%" }}
                              transition={{ repeat: Infinity, repeatType: "reverse", duration: 0.6 }}
                              className="absolute inset-x-7 h-[2px]"
                              style={{ backgroundColor: P.honey }}
                            />
                          )}
                        </div>
                      </div>

                      <div className="-mt-4 rounded-t-[22px] px-4 pt-5 pb-6" style={{ backgroundColor: P.bg }}>
                        {scanState === "done" ? (
                          <div>
                            <div className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.06em]" style={{ color: P.sageText }}>
                              <CheckCircle2 className="size-3.5" strokeWidth={1.5} />
                              Detected fields · review before saving
                            </div>
                            <div className="mt-2 divide-y border-y text-[12px]" style={{ borderColor: P.line }}>
                              {[
                                ["Vehicle", activeVehicle?.nickname ?? "Vehicle"],
                                ["Vendor", "Shell Indiranagar"],
                                ["Volume", "9.80 L · Full tank"],
                                ["Amount", "₹1,040"],
                                ["Odometer", km(activeVehicle?.odoKm ?? 14280)],
                              ].map(([k, val]) => (
                                <div key={k} className="flex justify-between py-2.5">
                                  <span style={{ color: P.inkMute }}>{k}</span>
                                  <span className="font-medium">{val}</span>
                                </div>
                              ))}
                            </div>
                            <div className="mt-4 flex gap-2">
                              <button
                                type="button"
                                onClick={() => setScanState("idle")}
                                className="h-9.5 w-24 rounded-md border text-[12px] font-medium cursor-pointer"
                                style={{ borderColor: P.lineStrong, color: P.ink }}
                              >
                                Retake
                              </button>
                              <button
                                type="button"
                                onClick={handleSaveScan}
                                className="h-9.5 flex-1 rounded-md text-[12px] font-medium cursor-pointer"
                                style={{ backgroundColor: P.honey, color: P.ink }}
                              >
                                Confirm &amp; save
                              </button>
                            </div>
                          </div>
                        ) : savedNotice ? (
                          <div
                            className="rounded-lg border p-5 text-center"
                            style={{ backgroundColor: P.sageSoft, borderColor: P.sageSoftBorder }}
                          >
                            <CheckCircle2 className="mx-auto size-6" style={{ color: P.sageText }} strokeWidth={1.5} />
                            <div className="mt-2 text-[13.5px] font-medium">Entry saved</div>
                            <p className="mt-1 text-[11.5px]" style={{ color: P.inkSec }}>
                              Added to {activeVehicle?.nickname ?? "your vehicle"}.
                            </p>
                            <button
                              type="button"
                              onClick={() => setScreen("vehicle")}
                              className="mt-3 text-[12px] font-medium cursor-pointer"
                              style={{ color: P.sageText }}
                            >
                              Open vehicle →
                            </button>
                          </div>
                        ) : (
                          <div className="text-center">
                            <img
                              src="/illustrations/mobile-receipt.jpg"
                              alt=""
                              className="mx-auto mb-2 h-28 w-28 object-contain"
                            />
                            <p className="mx-auto max-w-[240px] text-[12px] leading-relaxed" style={{ color: P.inkSec }}>
                              Auto-extract station, litres, odometer, and total from any fuel slip or invoice.
                            </p>
                            <button
                              type="button"
                              onClick={handleRunScan}
                              disabled={scanState === "scanning"}
                              className="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-md px-6 text-[12.5px] font-medium cursor-pointer disabled:opacity-70"
                              style={{ backgroundColor: P.honey, color: P.ink }}
                            >
                              <ScanLine className="size-3.5" strokeWidth={1.5} />
                              {scanState === "scanning" ? "Reading slip..." : "Try receipt scan"}
                            </button>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}

                  {screen === "alerts" && (
                    <motion.div
                      key="alerts"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.18 }}
                    >
                      <div className="px-5 pt-2 pb-8" style={{ backgroundColor: P.headerBg, color: P.headerInk }}>
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-[22px] font-medium tracking-tight">Alerts</div>
                            <div className="pg-num text-[10px]" style={{ color: P.headerSub }}>
                              Reminder window: {expiryWindow} days
                            </div>
                          </div>
                          {alerts.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setAlerts([])}
                              className="inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer"
                              style={{ color: P.honey }}
                            >
                              <Check className="size-3.5" strokeWidth={1.5} />
                              Clear all
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="-mt-5 rounded-t-[22px] px-4 pt-5 pb-6" style={{ backgroundColor: P.bg }}>
                        {alerts.length === 0 ? (
                          <div className="py-6 text-center">
                            <img
                              src="/illustrations/mobile-alerts.jpg"
                              alt=""
                              className="mx-auto h-32 w-32 object-contain"
                            />
                            <div className="mt-2 text-[15px] font-medium">All clear</div>
                            <p className="mt-1 text-[12px]" style={{ color: P.inkSec }}>
                              Every service interval and document is up to date.
                            </p>
                            <button
                              type="button"
                              onClick={() => setAlerts(INITIAL_ALERTS)}
                              className="mt-4 text-[12px] font-medium cursor-pointer"
                              style={{ color: P.sageText }}
                            >
                              Reset alerts
                            </button>
                          </div>
                        ) : (
                          <div className="divide-y border-t" style={{ borderColor: P.line }}>
                            {alerts.map((a) => (
                              <div key={a.id} className="py-3.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[12.5px] font-medium">{a.title}</span>
                                  <span
                                    className="pg-num text-[9.5px]"
                                    style={{ color: a.urgent ? P.apricotText : P.sageText }}
                                  >
                                    {a.tag}
                                  </span>
                                </div>
                                <p className="mt-1 text-[11.5px] leading-relaxed" style={{ color: P.inkSec }}>
                                  {a.body}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}

                  {screen === "profile" && (
                    <motion.div
                      key="profile"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.18 }}
                    >
                      <div
                        className="flex items-center gap-3.5 px-5 pt-4 pb-8"
                        style={{ backgroundColor: P.headerBg, color: P.headerInk }}
                      >
                        <div
                          className="grid size-11 shrink-0 place-items-center rounded-full text-[14px] font-medium"
                          style={{ backgroundColor: P.honey, color: P.ink }}
                        >
                          {initials}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-[18px] font-medium">
                            {user?.name ?? "Sam Carter"}
                          </div>
                          <div className="truncate font-mono text-[10px]" style={{ color: P.headerSub }}>
                            {user?.email ?? "driver@pocketgarage.club"}
                          </div>
                        </div>
                      </div>

                      <div className="-mt-5 rounded-t-[22px] px-4 pt-5 pb-6" style={{ backgroundColor: P.bg }}>
                        <div className="font-mono text-[9px] uppercase tracking-[0.08em]" style={{ color: P.sageText }}>
                          Reminder window
                        </div>
                        <div className="mt-2.5 flex gap-1.5">
                          {[7, 14, 30, 60, 90].map((d) => {
                            const act = expiryWindow === d;
                            return (
                              <button
                                key={d}
                                type="button"
                                onClick={() => setExpiryWindow(d)}
                                className="pg-num h-8.5 flex-1 rounded-md text-[11px] font-medium cursor-pointer"
                                style={{
                                  backgroundColor: act ? P.honey : P.bg,
                                  color: P.ink,
                                  border: act ? "none" : `1px solid ${P.lineStrong}`,
                                }}
                              >
                                {d}d
                              </button>
                            );
                          })}
                        </div>

                        <div className="mt-5 divide-y border-t text-[12.5px]" style={{ borderColor: P.line }}>
                          {[
                            ["Units & currency", "km · L · ₹"],
                            ["Push notifications", "On"],
                            ["Export garage backup", "JSON"],
                            ["Connected account", "Google"],
                          ].map(([label, val]) => (
                            <div key={label} className="flex items-center justify-between py-3.5">
                              <span>{label}</span>
                              <span className="pg-num text-[10.5px]" style={{ color: P.inkMute }}>
                                {val}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Full-width docked bottom tab bar with rounded sliding bump (default on Scan) */}
              <div
                className="relative z-20 shrink-0 border-t px-2 pb-1.5 pt-0 shadow-[0_-2px_10px_rgba(43,34,25,0.04)]"
                style={{ backgroundColor: "#FCFBF8", borderColor: P.line }}
              >
                <div className="flex h-[52px] items-stretch">
                  {(
                    [
                      { key: "garage", label: "Garage", icon: SimpleHomeIcon },
                      { key: "scan", label: "Scan", icon: ScanLine },
                      { key: "alerts", label: "Alerts", icon: Bell },
                      { key: "profile", label: "Profile", icon: User },
                    ] as const
                  ).map((tab) => {
                    const IconComp = tab.icon;
                    const isActive =
                      tab.key === "garage"
                        ? screen === "garage" || screen === "vehicle"
                        : screen === tab.key;
                    const isScan = tab.key === "scan";
                    const isBumped = bumpTab === tab.key;

                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => {
                          setBumpTab(tab.key);
                          if (tab.key === "scan") setSavedNotice(false);
                          setScreen(tab.key);
                        }}
                        aria-label={isScan ? "Scan receipt" : tab.label}
                        className="relative flex flex-1 flex-col items-center justify-end gap-0.5 pb-1.5 text-[10px] transition-opacity hover:opacity-75 cursor-pointer"
                        style={{
                          color: isActive ? P.sageText : P.inkMute,
                          fontWeight: isActive ? 600 : 500,
                        }}
                      >
                        {isBumped && (
                          <motion.svg
                            layoutId="phoneTabBump"
                            transition={{ type: "spring", stiffness: 280, damping: 24 }}
                            aria-hidden="true"
                            viewBox="0 0 120 16"
                            className="pointer-events-none absolute -top-[15px] left-1/2 h-[16px] w-[120px] -translate-x-1/2"
                            preserveAspectRatio="none"
                          >
                            <path
                              d="M0 14.33 C22 14.33 34 3.0 60 3.0 C86 3.0 98 14.33 120 14.33 L120 16 L0 16 Z"
                              fill="#FCFBF8"
                            />
                            <path
                              d="M0 14.33 C22 14.33 34 3.0 60 3.0 C86 3.0 98 14.33 120 14.33"
                              fill="none"
                              stroke={P.line}
                              strokeWidth="1"
                            />
                          </motion.svg>
                        )}
                        <span
                          className={`relative z-10 grid h-[26px] w-[38px] place-items-center rounded-full transition-all ${
                            isBumped ? "mb-[3px]" : ""
                          }`}
                          style={isScan ? { backgroundColor: "rgba(254, 200, 104, 0.34)" } : undefined}
                        >
                          <IconComp className="size-[19px]" strokeWidth={1.5} />
                          {tab.key === "alerts" && alerts.length > 0 && (
                            <span
                              className="absolute right-1.5 top-0.5 size-1.5 rounded-full"
                              style={{ backgroundColor: P.expiryText }}
                            />
                          )}
                        </span>
                        <span className="relative z-10 leading-[13px]">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="mx-auto mt-1 h-1 w-28 rounded-full bg-[#473C33]/20" />
              </div>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Tap vehicles, bottom tabs, alert chips, or the scan button to explore
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
