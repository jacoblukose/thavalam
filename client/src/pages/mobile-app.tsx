import { useState, useMemo } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Bell,
  Car,
  Check,
  ChevronRight,
  FileText,
  Fuel,
  Gauge,
  Moon,
  ScanLine,
  Sun,
  User,
  Wrench,
  Bike,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationBell } from "@/components/notification-bell";
import { UserMenu } from "@/components/user-menu";
import { fetchCurrentUser, fetchVehicles } from "@/lib/api";

type PhoneScreen = "garage" | "vehicle" | "scan" | "alerts" | "profile";
type PhoneThemeMode = "sync" | "light" | "dark";
type VehicleMiniTab = "service" | "fuel" | "docs";

interface PreviewVehicle {
  id: string;
  nickname: string;
  model: string;
  year: string;
  odoKm: number;
  lastServiceKm: number;
  nextServiceKm: number;
  fuelType: string;
  isBike: boolean;
}

const SAMPLE_VEHICLES: PreviewVehicle[] = [
  {
    id: "sample-gt650",
    nickname: "Weekend Twin",
    model: "Royal Enfield Continental GT 650",
    year: "2023",
    odoKm: 14280,
    lastServiceKm: 10000,
    nextServiceKm: 15000,
    fuelType: "Petrol",
    isBike: true,
  },
  {
    id: "sample-polo",
    nickname: "Sunday Hatch",
    model: "Volkswagen Polo GT TSI",
    year: "2021",
    odoKm: 38450,
    lastServiceKm: 30000,
    nextServiceKm: 40000,
    fuelType: "Petrol",
    isBike: false,
  },
];

const INITIAL_ALERTS = [
  {
    id: "a1",
    title: "Service due soon",
    body: "Weekend Twin is 720 km away from its 15,000 km inspection.",
    tag: "720 km left",
    urgent: true,
  },
  {
    id: "a2",
    title: "PUC renewal window",
    body: "Sunday Hatch emission certificate expires in 11 days.",
    tag: "11 days",
    urgent: false,
  },
  {
    id: "a3",
    title: "Fuel trend steady",
    body: "Average efficiency across your last 4 fill-ups is 26.4 km/L.",
    tag: "Telemetry",
    urgent: false,
  },
];

const UX_FLOW_STEPS: Array<{
  num: string;
  screen: PhoneScreen;
  title: string;
  desc: string;
}> = [
  {
    num: "01",
    screen: "garage",
    title: "Garage hub",
    desc: "Odometer in tabular figures, redline service progress bars, and quick-jump cards built for one-handed pit checks.",
  },
  {
    num: "02",
    screen: "vehicle",
    title: "Vehicle bay",
    desc: "Tap any ride to inspect service logs, fuel efficiency, and saved insurance docs without leaving the thumb zone.",
  },
  {
    num: "03",
    screen: "scan",
    title: "Receipt scan flow",
    desc: "Upgraded center quick-action lets you snap a workshop invoice and auto-fill date, odometer, and spend in one tap.",
  },
  {
    num: "04",
    screen: "alerts",
    title: "Pit-wall alerts",
    desc: "Calm, prioritized renewal reminders with a custom alert window and a clean all-clear checkered-bell state.",
  },
];

const MOBILE_SWATCHES = {
  light: [
    { name: "Pit Wall Chalk", hex: "#F5F7FA" },
    { name: "Guards Red", hex: "#DF1627" },
    { name: "Steel Blue", hex: "#286AB8" },
    { name: "Carbon Ink", hex: "#14181F" },
  ],
  dark: [
    { name: "Carbon Asphalt", hex: "#0F1115" },
    { name: "Redline Red", hex: "#E6192A" },
    { name: "Ice Blue", hex: "#559BF2" },
    { name: "Platinum Ink", hex: "#EFF2F6" },
  ],
};

function km(n: number) {
  return `${n.toLocaleString("en-IN")} km`;
}

export default function MobileAppPage() {
  const { resolvedTheme } = useTheme();
  const [phoneThemeMode, setPhoneThemeMode] = useState<PhoneThemeMode>("sync");
  const [screen, setScreen] = useState<PhoneScreen>("garage");
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [miniTab, setMiniTab] = useState<VehicleMiniTab>("service");
  const [alerts, setAlerts] = useState(INITIAL_ALERTS);
  const [scanState, setScanState] = useState<"idle" | "scanning" | "done">("idle");
  const [savedNotice, setSavedNotice] = useState(false);
  const [expiryWindow, setExpiryWindow] = useState<number>(30);

  const phoneDark =
    phoneThemeMode === "sync" ? resolvedTheme === "dark" : phoneThemeMode === "dark";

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

  const vehicles: PreviewVehicle[] = useMemo(() => {
    if (liveVehicles.length > 0) {
      return liveVehicles.map((v) => {
        const lower = `${v.model} ${v.nickname}`.toLowerCase();
        const isBike =
          lower.includes("enfield") ||
          lower.includes("duke") ||
          lower.includes("gt 650") ||
          lower.includes("bike") ||
          lower.includes("twin") ||
          lower.includes("moto");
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
        };
      });
    }
    return SAMPLE_VEHICLES;
  }, [liveVehicles]);

  const activeVehicle =
    vehicles.find((v) => v.id === selectedVehicleId) ?? vehicles[0];

  // Exact tokens synced with /mobile/src/theme/colors.ts
  const p = phoneDark
    ? {
        bg: "#0F1115",
        surface: "#16191F",
        elevated: "#21252D",
        border: "#2B313B",
        text: "#EFF2F6",
        muted: "#9BA4B3",
        primary: "#E6192A",
        blue: "#559BF2",
        success: "#38B27A",
        softRed: "rgba(230, 25, 42, 0.14)",
      }
    : {
        bg: "#F5F7FA",
        surface: "#FFFFFF",
        elevated: "#EAEEF3",
        border: "#D8DEE6",
        text: "#14181F",
        muted: "#5B6472",
        primary: "#DF1627",
        blue: "#286AB8",
        success: "#1F8A59",
        softRed: "rgba(223, 22, 39, 0.08)",
      };

  function handleRunScan() {
    setSavedNotice(false);
    setScanState("scanning");
    window.setTimeout(() => {
      setScanState("done");
    }, 850);
  }

  function handleSaveScan() {
    setSavedNotice(true);
    setScanState("idle");
  }

  const swatches = phoneDark ? MOBILE_SWATCHES.dark : MOBILE_SWATCHES.light;

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      {/* Top Bar — 3-zone contract */}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-5 sm:px-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-foreground whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Logo className="size-6 text-primary" />
            <span className="rg-title text-lg font-semibold tracking-tight">
              Pocket Garage
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-muted-foreground">
            <Link href="/" className="whitespace-nowrap shrink-0 transition-colors hover:text-foreground">
              Home
            </Link>
            <Link href="/garage" className="whitespace-nowrap shrink-0 transition-colors hover:text-foreground">
              Garage
            </Link>
            <Link href="/mobile" className="whitespace-nowrap shrink-0 text-foreground">
              Mobile app
            </Link>
            <Link href="/profile" className="whitespace-nowrap shrink-0 transition-colors hover:text-foreground">
              Profile
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            {user && <NotificationBell />}
            <ThemeToggle />
            {user ? (
              <UserMenu />
            ) : (
              <a href="/api/auth/google">
                <Button className="h-9 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground cursor-pointer whitespace-nowrap shrink-0">
                  Sign in
                </Button>
              </a>
            )}
          </div>
        </div>
      </header>

      <main className="relative flex-1 overflow-hidden pg-warm-wash">
        <div className="pointer-events-none absolute inset-0 pg-dots opacity-35" />
        <div className="relative mx-auto grid max-w-6xl items-start gap-12 px-5 py-12 sm:px-8 lg:grid-cols-12 lg:py-16">
          {/* Left: UX flow guide & tokens */}
          <div className="lg:col-span-6">
            <p className="text-sm font-medium text-primary">
              Companion iOS &amp; Android concept
            </p>
            <h1
              className="rg-title mt-3 font-semibold tracking-tight text-foreground"
              style={{ fontSize: "clamp(2.2rem, 3.8vw, 3.25rem)", lineHeight: 1.06 }}
            >
              Tuned for one thumb in the pit lane.
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
              The same race-tuning red palette and custom motorsport illustrations adapted for the
              Expo mobile app. Tap through the live preview to test the updated navigation and
              receipt-scan quick flow.
            </p>

            {/* Phone theme switcher */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <span className="text-xs font-medium text-muted-foreground">Preview theme</span>
              <div className="inline-flex rounded-full border border-border bg-card p-1">
                {(
                  [
                    { value: "sync", label: "Match site" },
                    { value: "light", label: "Light" },
                    { value: "dark", label: "Dark" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPhoneThemeMode(opt.value)}
                    className={`rounded-full px-3.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      phoneThemeMode === opt.value
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Interactive UX Flow Steps */}
            <div className="mt-9 divide-y divide-border/80 border-y border-border/80">
              {UX_FLOW_STEPS.map((step) => {
                const active = screen === step.screen;
                return (
                  <button
                    key={step.num}
                    type="button"
                    onClick={() => {
                      setScreen(step.screen);
                      if (step.screen === "scan") setSavedNotice(false);
                    }}
                    className="group flex w-full items-start gap-4 py-4 text-left transition-colors cursor-pointer"
                  >
                    <span
                      className={`pg-num mt-0.5 text-xs font-semibold ${
                        active ? "text-primary" : "text-muted-foreground"
                      }`}
                    >
                      {step.num}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-sm font-semibold ${
                            active ? "text-foreground" : "text-foreground/80 group-hover:text-foreground"
                          }`}
                        >
                          {step.title}
                        </span>
                        <ChevronRight
                          className={`size-4 transition-transform ${
                            active
                              ? "translate-x-0.5 text-primary"
                              : "text-muted-foreground/60 group-hover:translate-x-0.5"
                          }`}
                        />
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                        {step.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Synced mobile palette swatches */}
            <div className="mt-8">
              <div className="text-xs font-medium text-muted-foreground">
                Synced mobile palette ({phoneDark ? "Carbon Asphalt" : "Pit Wall Chalk"})
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {swatches.map((s) => (
                  <div
                    key={s.name}
                    className="flex items-center gap-2.5 rounded-2xl border border-border bg-card p-2.5"
                  >
                    <span
                      className="size-7 shrink-0 rounded-lg border border-black/10 dark:border-white/10"
                      style={{ backgroundColor: s.hex }}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-[11px] font-semibold text-foreground">
                        {s.name}
                      </div>
                      <div className="pg-num text-[10px] text-muted-foreground">{s.hex}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Interactive Mobile Phone Preview */}
          <div className="flex flex-col items-center lg:col-span-6">
            <div
              className="relative flex w-full max-w-[356px] flex-col overflow-hidden rounded-[44px] border-[8px] shadow-2xl transition-colors duration-300"
              style={{
                height: "700px",
                backgroundColor: p.bg,
                borderColor: phoneDark ? "#232832" : "#1D222B",
                color: p.text,
              }}
            >
              {/* Status bar + Dynamic Island */}
              <div className="flex items-center justify-between px-6 pt-3 pb-2 text-[11px] font-semibold">
                <span className="pg-num">9:41</span>
                <div className="h-6 w-24 rounded-full bg-black" />
                <div className="flex items-center gap-1.5">
                  <div className="flex items-end gap-[1.5px]">
                    <span className="h-1.5 w-[2.5px] rounded-full bg-current opacity-90" />
                    <span className="h-2 w-[2.5px] rounded-full bg-current opacity-90" />
                    <span className="h-2.5 w-[2.5px] rounded-full bg-current opacity-90" />
                    <span className="h-3 w-[2.5px] rounded-full bg-current opacity-40" />
                  </div>
                  <div className="h-2.5 w-5 rounded-[3px] border border-current/60 p-[1.5px]">
                    <div className="h-full w-4/5 rounded-[1px] bg-current" />
                  </div>
                </div>
              </div>

              {/* Screen viewport */}
              <div className="relative flex-1 overflow-y-auto px-4 pb-20 pt-2">
                <AnimatePresence mode="wait">
                  {screen === "garage" && (
                    <motion.div
                      key="garage"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className="flex items-center justify-between pt-1">
                        <div>
                          <div className="text-[11px] font-medium" style={{ color: p.muted }}>
                            Pit lane
                          </div>
                          <h2 className="rg-title text-2xl font-semibold tracking-tight">
                            Your garage
                          </h2>
                        </div>
                        <div
                          className="grid size-9 place-items-center rounded-full border"
                          style={{ backgroundColor: p.surface, borderColor: p.border }}
                        >
                          <Logo className="size-4.5" />
                        </div>
                      </div>

                      {/* Blended compact illustration header */}
                      <div className="relative mt-2 h-32 w-full overflow-hidden">
                        <img
                          src={
                            phoneDark
                              ? "/illustrations/hero-garage-dark.jpg"
                              : "/illustrations/hero-garage.jpg"
                          }
                          alt="Garage preview"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover object-center pg-art-hero"
                          style={{
                            mixBlendMode: phoneDark ? "lighten" : "multiply",
                            filter: phoneDark
                              ? "contrast(1.1) brightness(0.96)"
                              : "contrast(1.06) brightness(1.04)",
                          }}
                        />
                      </div>

                      {/* Quick stats strip */}
                      <div
                        className="mt-2 grid grid-cols-3 divide-x rounded-2xl border py-2.5 text-center"
                        style={{
                          backgroundColor: p.surface,
                          borderColor: p.border,
                        }}
                      >
                        <div style={{ borderColor: p.border }}>
                          <div className="text-[10px]" style={{ color: p.muted }}>
                            Rides
                          </div>
                          <div className="pg-num text-sm font-semibold">{vehicles.length}</div>
                        </div>
                        <div style={{ borderColor: p.border }}>
                          <div className="text-[10px]" style={{ color: p.muted }}>
                            Next svc
                          </div>
                          <div className="pg-num text-sm font-semibold" style={{ color: p.primary }}>
                            {Math.min(
                              ...vehicles.map((v) => Math.max(0, v.nextServiceKm - v.odoKm)),
                            ).toLocaleString("en-IN")}
                          </div>
                        </div>
                        <div style={{ borderColor: p.border }}>
                          <div className="text-[10px]" style={{ color: p.muted }}>
                            Alerts
                          </div>
                          <div className="pg-num text-sm font-semibold">{alerts.length}</div>
                        </div>
                      </div>

                      {/* Vehicle cards */}
                      <div className="mt-4 space-y-3">
                        {vehicles.map((v) => {
                          const span = Math.max(1, v.nextServiceKm - v.lastServiceKm);
                          const pct = Math.min(
                            100,
                            Math.max(4, ((v.odoKm - v.lastServiceKm) / span) * 100),
                          );
                          const remaining = Math.max(0, v.nextServiceKm - v.odoKm);
                          return (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => {
                                setSelectedVehicleId(v.id);
                                setMiniTab("service");
                                setScreen("vehicle");
                              }}
                              className="w-full rounded-2xl border p-3.5 text-left transition-transform active:scale-[0.985] cursor-pointer"
                              style={{ backgroundColor: p.surface, borderColor: p.border }}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div
                                    className="grid size-9 shrink-0 place-items-center rounded-xl"
                                    style={{ backgroundColor: p.softRed, color: p.primary }}
                                  >
                                    {v.isBike ? (
                                      <Bike className="size-4.5" strokeWidth={1.8} />
                                    ) : (
                                      <Car className="size-4.5" strokeWidth={1.8} />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="truncate text-sm font-semibold">
                                      {v.nickname}
                                    </div>
                                    <div className="truncate text-[11px]" style={{ color: p.muted }}>
                                      {v.model} · {v.year}
                                    </div>
                                  </div>
                                </div>
                                <ChevronRight
                                  className="mt-1 size-4 shrink-0"
                                  style={{ color: p.muted }}
                                />
                              </div>

                              <div className="mt-3 flex items-center justify-between text-[11px]">
                                <span className="pg-num font-medium">{km(v.odoKm)}</span>
                                <span className="pg-num" style={{ color: p.muted }}>
                                  {km(remaining)} to service
                                </span>
                              </div>
                              <div
                                className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full"
                                style={{ backgroundColor: p.elevated }}
                              >
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{ width: `${pct}%`, backgroundColor: p.primary }}
                                />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}

                  {screen === "vehicle" && activeVehicle && (
                    <motion.div
                      key="vehicle"
                      initial={{ opacity: 0, x: 14 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      transition={{ duration: 0.2 }}
                    >
                      <button
                        type="button"
                        onClick={() => setScreen("garage")}
                        className="mb-3 inline-flex items-center gap-1 text-xs font-medium cursor-pointer"
                        style={{ color: p.muted }}
                      >
                        <ArrowLeft className="size-3.5" />
                        Garage
                      </button>

                      <div
                        className="rounded-2xl border p-4"
                        style={{ backgroundColor: p.surface, borderColor: p.border }}
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="text-[11px]" style={{ color: p.primary }}>
                              {activeVehicle.fuelType} · {activeVehicle.year}
                            </div>
                            <h3 className="rg-title mt-0.5 text-xl font-semibold">
                              {activeVehicle.nickname}
                            </h3>
                            <p className="text-xs" style={{ color: p.muted }}>
                              {activeVehicle.model}
                            </p>
                          </div>
                          <div
                            className="grid size-10 place-items-center rounded-xl"
                            style={{ backgroundColor: p.softRed, color: p.primary }}
                          >
                            {activeVehicle.isBike ? (
                              <Bike className="size-5" strokeWidth={1.8} />
                            ) : (
                              <Car className="size-5" strokeWidth={1.8} />
                            )}
                          </div>
                        </div>

                        <div
                          className="mt-4 flex items-center justify-between border-t pt-3 text-xs"
                          style={{ borderColor: p.border }}
                        >
                          <div>
                            <div style={{ color: p.muted }}>Odometer</div>
                            <div className="pg-num mt-0.5 text-base font-semibold">
                              {km(activeVehicle.odoKm)}
                            </div>
                          </div>
                          <div className="text-right">
                            <div style={{ color: p.muted }}>Next service</div>
                            <div
                              className="pg-num mt-0.5 text-base font-semibold"
                              style={{ color: p.primary }}
                            >
                              {km(activeVehicle.nextServiceKm)}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Underline mini tabs */}
                      <div
                        className="mt-4 flex gap-5 border-b text-xs font-semibold"
                        style={{ borderColor: p.border }}
                      >
                        {(
                          [
                            { key: "service", label: "Service", icon: Wrench },
                            { key: "fuel", label: "Fuel", icon: Fuel },
                            { key: "docs", label: "Docs", icon: FileText },
                          ] as const
                        ).map((t) => {
                          const Icon = t.icon;
                          const active = miniTab === t.key;
                          return (
                            <button
                              key={t.key}
                              type="button"
                              onClick={() => setMiniTab(t.key)}
                              className="relative inline-flex items-center gap-1.5 pb-2.5 cursor-pointer"
                              style={{ color: active ? p.text : p.muted }}
                            >
                              <Icon className="size-3.5" />
                              {t.label}
                              {active && (
                                <span
                                  className="absolute inset-x-0 bottom-0 h-[2px] rounded-full"
                                  style={{ backgroundColor: p.primary }}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <div className="mt-3 space-y-2.5">
                        {miniTab === "service" && (
                          <>
                            {[
                              { title: "10k Periodic Service", date: "Aug 21", cost: "₹3,450", odo: "10,000 km" },
                              { title: "Brake Fluid Flush", date: "May 04", cost: "₹1,180", odo: "8,420 km" },
                              { title: "Chain & Sprocket Check", date: "Feb 18", cost: "₹650", odo: "6,910 km" },
                            ].map((r) => (
                              <div
                                key={r.title}
                                className="flex items-center justify-between rounded-xl border p-3"
                                style={{ backgroundColor: p.surface, borderColor: p.border }}
                              >
                                <div>
                                  <div className="text-xs font-semibold">{r.title}</div>
                                  <div className="pg-num text-[10px]" style={{ color: p.muted }}>
                                    {r.date} · {r.odo}
                                  </div>
                                </div>
                                <div className="pg-num text-xs font-semibold">{r.cost}</div>
                              </div>
                            ))}
                            <button
                              type="button"
                              onClick={() => {
                                setSavedNotice(false);
                                setScreen("scan");
                              }}
                              className="mt-2 flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-xs font-semibold text-white cursor-pointer"
                              style={{ backgroundColor: p.primary }}
                            >
                              <ScanLine className="size-3.5" />
                              Scan receipt to log service
                            </button>
                          </>
                        )}

                        {miniTab === "fuel" && (
                          <div
                            className="rounded-xl border p-3.5"
                            style={{ backgroundColor: p.surface, borderColor: p.border }}
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span style={{ color: p.muted }}>Avg efficiency</span>
                              <span className="pg-num font-semibold" style={{ color: p.blue }}>
                                26.4 km/L
                              </span>
                            </div>
                            <div className="mt-4 flex h-24 items-end justify-between gap-2">
                              {[24.2, 26.8, 25.5, 27.6, 26.1, 28.0].map((val, i) => (
                                <div key={i} className="flex flex-1 flex-col items-center gap-1">
                                  <div
                                    className="w-full rounded-t-md"
                                    style={{
                                      height: `${Math.round((val / 30) * 76)}px`,
                                      backgroundColor: i === 5 ? p.primary : p.blue,
                                    }}
                                  />
                                  <span className="pg-num text-[9px]" style={{ color: p.muted }}>
                                    F{i + 1}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {miniTab === "docs" && (
                          <div className="space-y-2.5">
                            {[
                              { title: "Comprehensive Insurance", exp: "Nov 18, 2027", ok: true },
                              { title: "PUC Emission Cert", exp: "In 11 days", ok: false },
                              { title: "Registration (RC)", exp: "Verified", ok: true },
                            ].map((d) => (
                              <div
                                key={d.title}
                                className="flex items-center justify-between rounded-xl border p-3"
                                style={{ backgroundColor: p.surface, borderColor: p.border }}
                              >
                                <div className="flex items-center gap-2.5">
                                  <ShieldCheck
                                    className="size-4"
                                    style={{ color: d.ok ? p.success : p.primary }}
                                  />
                                  <div>
                                    <div className="text-xs font-semibold">{d.title}</div>
                                    <div
                                      className="pg-num text-[10px]"
                                      style={{ color: d.ok ? p.muted : p.primary }}
                                    >
                                      {d.exp}
                                    </div>
                                  </div>
                                </div>
                                <ChevronRight className="size-3.5" style={{ color: p.muted }} />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}

                  {screen === "scan" && (
                    <motion.div
                      key="scan"
                      initial={{ opacity: 0, scale: 0.98 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.98 }}
                      transition={{ duration: 0.2 }}
                      className="flex flex-col items-center text-center"
                    >
                      <div className="w-full text-left">
                        <div className="text-[11px] font-medium" style={{ color: p.primary }}>
                          Quick log
                        </div>
                        <h2 className="rg-title text-2xl font-semibold tracking-tight">
                          Scan receipt
                        </h2>
                      </div>

                      <div className="relative mt-4 size-48">
                        <img
                          src={
                            phoneDark
                              ? "/illustrations/mobile-receipt-dark.jpg"
                              : "/illustrations/mobile-receipt.jpg"
                          }
                          alt="Scan service receipt illustration"
                          referrerPolicy="no-referrer"
                          className={`h-full w-full object-contain pg-art-soft transition-transform duration-500 ${
                            scanState === "scanning" ? "scale-105" : ""
                          }`}
                          style={{
                            mixBlendMode: phoneDark ? "lighten" : "multiply",
                            filter: phoneDark
                              ? "contrast(1.1) brightness(0.96)"
                              : "contrast(1.06) brightness(1.04)",
                          }}
                        />
                        {scanState === "scanning" && (
                          <motion.div
                            initial={{ top: "14%" }}
                            animate={{ top: "82%" }}
                            transition={{
                              repeat: Infinity,
                              repeatType: "reverse",
                              duration: 0.65,
                              ease: "easeInOut",
                            }}
                            className="absolute inset-x-4 h-[2px] rounded-full"
                            style={{ backgroundColor: p.primary }}
                          />
                        )}
                      </div>

                      {scanState === "done" ? (
                        <div
                          className="mt-2 w-full rounded-2xl border p-3.5 text-left"
                          style={{ backgroundColor: p.surface, borderColor: p.border }}
                        >
                          <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: p.success }}>
                            <CheckCircle2 className="size-3.5" />
                            Receipt parsed
                          </div>
                          <div className="mt-2.5 space-y-1.5 text-xs">
                            <div className="flex justify-between">
                              <span style={{ color: p.muted }}>Workshop</span>
                              <span className="font-medium">Apex Moto Garage</span>
                            </div>
                            <div className="flex justify-between">
                              <span style={{ color: p.muted }}>Odometer</span>
                              <span className="pg-num font-medium">14,280 km</span>
                            </div>
                            <div className="flex justify-between">
                              <span style={{ color: p.muted }}>Total</span>
                              <span className="pg-num font-semibold" style={{ color: p.primary }}>
                                ₹3,450
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handleSaveScan}
                            className="mt-3.5 w-full rounded-full py-2.5 text-xs font-semibold text-white cursor-pointer"
                            style={{ backgroundColor: p.primary }}
                          >
                            Save to {activeVehicle?.nickname ?? "vehicle"}
                          </button>
                        </div>
                      ) : savedNotice ? (
                        <div
                          className="mt-3 w-full rounded-2xl border p-4 text-center"
                          style={{ backgroundColor: p.surface, borderColor: p.border }}
                        >
                          <CheckCircle2
                            className="mx-auto size-6"
                            style={{ color: p.success }}
                          />
                          <div className="mt-2 text-sm font-semibold">Service saved</div>
                          <p className="mt-1 text-xs" style={{ color: p.muted }}>
                            Added to {activeVehicle?.nickname ?? "your vehicle"} history.
                          </p>
                          <button
                            type="button"
                            onClick={() => setScreen("vehicle")}
                            className="mt-3 text-xs font-semibold cursor-pointer"
                            style={{ color: p.primary }}
                          >
                            View in vehicle bay →
                          </button>
                        </div>
                      ) : (
                        <>
                          <p className="mt-2 max-w-[230px] text-xs leading-relaxed" style={{ color: p.muted }}>
                            Auto-extract workshop name, odometer, line items, and invoice total from
                            a photo.
                          </p>
                          <button
                            type="button"
                            onClick={handleRunScan}
                            disabled={scanState === "scanning"}
                            className="mt-5 inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-70"
                            style={{ backgroundColor: p.primary }}
                          >
                            <ScanLine className="size-3.5" />
                            {scanState === "scanning" ? "Reading invoice..." : "Scan sample receipt"}
                          </button>
                        </>
                      )}
                    </motion.div>
                  )}

                  {screen === "alerts" && (
                    <motion.div
                      key="alerts"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className="flex items-center justify-between pt-1">
                        <div>
                          <div className="text-[11px] font-medium" style={{ color: p.muted }}>
                            Pit-wall feed
                          </div>
                          <h2 className="rg-title text-2xl font-semibold tracking-tight">
                            Alerts
                          </h2>
                        </div>
                        {alerts.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setAlerts([])}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                            style={{ color: p.primary }}
                          >
                            <Check className="size-3.5" />
                            Clear all
                          </button>
                        )}
                      </div>

                      {alerts.length === 0 ? (
                        <div className="mt-8 flex flex-col items-center text-center">
                          <div className="size-48">
                            <img
                              src={
                                phoneDark
                                  ? "/illustrations/mobile-alerts-dark.jpg"
                                  : "/illustrations/mobile-alerts.jpg"
                              }
                              alt="Pit wall bell all clear illustration"
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-contain pg-art-soft"
                              style={{
                                mixBlendMode: phoneDark ? "lighten" : "multiply",
                                filter: phoneDark
                                  ? "contrast(1.1) brightness(0.96)"
                                  : "contrast(1.06) brightness(1.04)",
                              }}
                            />
                          </div>
                          <h3 className="rg-title mt-2 text-lg font-semibold">All clear on track</h3>
                          <p className="mt-1 max-w-[220px] text-xs" style={{ color: p.muted }}>
                            Every service interval and document is in the green.
                          </p>
                          <button
                            type="button"
                            onClick={() => setAlerts(INITIAL_ALERTS)}
                            className="mt-4 text-xs font-semibold cursor-pointer"
                            style={{ color: p.primary }}
                          >
                            Restore sample alerts
                          </button>
                        </div>
                      ) : (
                        <div className="mt-4 space-y-2.5">
                          {alerts.map((a) => (
                            <div
                              key={a.id}
                              className="rounded-2xl border p-3.5"
                              style={{ backgroundColor: p.surface, borderColor: p.border }}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold">{a.title}</span>
                                <span
                                  className="pg-num text-[10px] font-semibold"
                                  style={{ color: a.urgent ? p.primary : p.blue }}
                                >
                                  {a.tag}
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] leading-relaxed" style={{ color: p.muted }}>
                                {a.body}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  )}

                  {screen === "profile" && (
                    <motion.div
                      key="profile"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className="pt-1">
                        <div className="text-[11px] font-medium" style={{ color: p.muted }}>
                          Driver settings
                        </div>
                        <h2 className="rg-title text-2xl font-semibold tracking-tight">
                          Profile
                        </h2>
                      </div>

                      <div
                        className="mt-4 flex items-center gap-3 rounded-2xl border p-3.5"
                        style={{ backgroundColor: p.surface, borderColor: p.border }}
                      >
                        <div
                          className="grid size-11 shrink-0 place-items-center rounded-full text-sm font-bold text-white"
                          style={{ backgroundColor: p.primary }}
                        >
                          {(user?.name ?? "Aarav Menon").charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold">
                            {user?.name ?? "Aarav Menon"}
                          </div>
                          <div className="truncate text-[11px]" style={{ color: p.muted }}>
                            {user?.email ?? "driver@pocketgarage.club"}
                          </div>
                        </div>
                      </div>

                      <div
                        className="mt-4 rounded-2xl border p-3.5"
                        style={{ backgroundColor: p.surface, borderColor: p.border }}
                      >
                        <div className="text-xs font-semibold">Renewal alert window</div>
                        <div className="mt-2.5 flex gap-1.5">
                          {[7, 14, 30, 60, 90].map((d) => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => setExpiryWindow(d)}
                              className="pg-num flex-1 rounded-lg py-1.5 text-[11px] font-semibold cursor-pointer"
                              style={{
                                backgroundColor: expiryWindow === d ? p.primary : p.elevated,
                                color: expiryWindow === d ? "#FFFFFF" : p.muted,
                              }}
                            >
                              {d}d
                            </button>
                          ))}
                        </div>
                      </div>

                      <div
                        className="mt-3 flex items-center justify-between rounded-2xl border p-3.5"
                        style={{ backgroundColor: p.surface, borderColor: p.border }}
                      >
                        <div className="flex items-center gap-2 text-xs font-semibold">
                          {phoneDark ? <Moon className="size-4" /> : <Sun className="size-4" />}
                          Appearance
                        </div>
                        <button
                          type="button"
                          onClick={() => setPhoneThemeMode(phoneDark ? "light" : "dark")}
                          className="rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer"
                          style={{ backgroundColor: p.elevated, color: p.text }}
                        >
                          {phoneDark ? "Dark" : "Light"}
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Mobile Bottom Tab Bar */}
              <div
                className="absolute inset-x-0 bottom-0 flex h-[72px] items-center justify-around border-t px-2 pb-2"
                style={{
                  backgroundColor: p.surface,
                  borderColor: p.border,
                }}
              >
                <button
                  type="button"
                  onClick={() => setScreen("garage")}
                  className="flex flex-1 flex-col items-center gap-1 text-[10px] font-medium cursor-pointer"
                  style={{ color: screen === "garage" || screen === "vehicle" ? p.primary : p.muted }}
                >
                  <Gauge className="size-4.5" strokeWidth={1.9} />
                  Garage
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSavedNotice(false);
                    setScreen("scan");
                  }}
                  aria-label="Scan receipt"
                  className="relative -mt-6 grid size-12 shrink-0 place-items-center rounded-full text-white shadow-lg transition-transform active:scale-95 cursor-pointer"
                  style={{ backgroundColor: p.primary }}
                >
                  <ScanLine className="size-5" strokeWidth={2} />
                </button>

                <button
                  type="button"
                  onClick={() => setScreen("alerts")}
                  className="relative flex flex-1 flex-col items-center gap-1 text-[10px] font-medium cursor-pointer"
                  style={{ color: screen === "alerts" ? p.primary : p.muted }}
                >
                  <span className="relative">
                    <Bell className="size-4.5" strokeWidth={1.9} />
                    {alerts.length > 0 && (
                      <span
                        className="absolute -right-1 -top-0.5 size-2 rounded-full"
                        style={{ backgroundColor: p.primary }}
                      />
                    )}
                  </span>
                  Alerts
                </button>

                <button
                  type="button"
                  onClick={() => setScreen("profile")}
                  className="flex flex-1 flex-col items-center gap-1 text-[10px] font-medium cursor-pointer"
                  style={{ color: screen === "profile" ? p.primary : p.muted }}
                >
                  <User className="size-4.5" strokeWidth={1.9} />
                  Profile
                </button>
              </div>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Interactive preview · tap vehicles, bottom tabs, or the center scan button
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
