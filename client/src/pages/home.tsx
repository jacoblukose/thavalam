import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  FileText,
  Fuel,
  ScanLine,
  Share2,
  Sparkles,
  Wrench,
} from "lucide-react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { SiteHeader } from "@/components/site-header";
import { canViewMobileApp } from "@/lib/mobile-access";
import { AuthModal } from "@/components/auth-modal";
import { useBrandTheme } from "@/lib/brand-theme";
import { fetchCurrentUser, fetchVehicles, fetchAllDocuments, fetchPublicStats } from "@/lib/api";
import type { VehicleDocument } from "@shared/schema";

function km(n: number) {
  return `${n.toLocaleString("en-IN")} km`;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export default function Home() {
  const [authModal, setAuthModal] = useState<{ open: boolean; mode: "signin" | "signup" }>({
    open: false,
    mode: "signin",
  });
  const [activeSection, setActiveSection] = useState<"home" | "features" | "how-it-works">("home");
  const { brand } = useBrandTheme();
  const isPorsche = brand === "porsche";
  const scrollLockUntilRef = useRef(0);

  useEffect(() => {
    const hash = window.location.hash.replace("#", "");
    if (hash !== "features" && hash !== "how-it-works") {
      window.scrollTo({ top: 0, behavior: "auto" });
      setActiveSection("home");
    }

    const updateActiveSection = () => {
      if (Date.now() < scrollLockUntilRef.current) return;
      const scrollY = window.scrollY;
      const howEl = document.getElementById("how-it-works");
      const featuresEl = document.getElementById("features");
      const offset = 140;

      if (howEl && scrollY + offset >= howEl.offsetTop) {
        setActiveSection("how-it-works");
      } else if (featuresEl && scrollY + offset >= featuresEl.offsetTop) {
        setActiveSection("features");
      } else {
        setActiveSection("home");
      }
    };

    window.addEventListener("scroll", updateActiveSection, { passive: true });
    return () => window.removeEventListener("scroll", updateActiveSection);
  }, []);

  function scrollToSection(section: "home" | "features" | "how-it-works") {
    setActiveSection(section);
    scrollLockUntilRef.current = Date.now() + 700;
    if (section === "home") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const el = document.getElementById(section);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  const { data: user } = useQuery({
    queryKey: ["currentUser"],
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const { data: publicStats } = useQuery({
    queryKey: ["publicStats"],
    queryFn: fetchPublicStats,
    retry: false,
    staleTime: 60 * 1000,
  });

  const hasCommunityStats =
    !!publicStats && (publicStats.users > 0 || publicStats.vehicles > 0);

  const { data: vehicles = [] } = useQuery({
    queryKey: ["vehicles"],
    queryFn: fetchVehicles,
    enabled: !!user,
    retry: false,
  });

  const { data: allDocuments = [] } = useQuery({
    queryKey: ["allDocuments"],
    queryFn: fetchAllDocuments,
    enabled: !!user,
    retry: false,
  });

  const totalDistance = vehicles.reduce((sum, v) => sum + v.odoKm, 0);
  const nearestService =
    vehicles.length > 0
      ? Math.min(...vehicles.map((v) => Math.max(0, v.nextServiceKm - v.odoKm)))
      : 0;

  const urgentDocs = allDocuments
    .filter((doc) => {
      const diffDays = Math.ceil(
        (new Date(doc.expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24),
      );
      return diffDays <= 14;
    })
    .sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());

  function docLabel(type: string) {
    return type === "insurance"
      ? "Insurance"
      : type === "puc"
        ? "PUC"
        : type === "warranty"
          ? "Warranty"
          : type;
  }

  function docUrgencyText(doc: VehicleDocument) {
    const diffDays = Math.ceil(
      (new Date(doc.expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24),
    );
    if (diffDays < 0) return `Expired ${Math.abs(diffDays)}d ago`;
    if (diffDays === 0) return "Expires today";
    return `${diffDays}d left`;
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader
        activeSection={activeSection}
        onSelectSection={scrollToSection}
        onSignInClick={() => setAuthModal({ open: true, mode: "signin" })}
      />

      {/* Full-bleed Sage Hero Band (transforms into moody Obsidian gallery backdrop in Porsche Edition) */}
      <div
        className={`relative overflow-hidden pg-sage-band ${
          isPorsche ? "min-h-[430px] flex items-center pb-16 pt-4" : "pb-14"
        }`}
      >
        {isPorsche && (
          <>
            <img
              src="/illustrations/oem-porsche-backdrop.jpg"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-85"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0D0D0D]/95 via-[#0D0D0D]/70 to-[#0D0D0D]/20"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0D0D0D] to-transparent"
            />
          </>
        )}
        {/* Hero Band Content */}
        <section className="relative z-10 mx-auto w-full max-w-6xl px-5 pt-12 pb-6 sm:px-8 sm:pt-16">
          <div className={`grid items-start gap-10 ${user && vehicles.length > 0 ? "lg:grid-cols-12" : hasCommunityStats ? "lg:grid-cols-12" : ""}`}>
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: EASE_OUT }}
              className={user && vehicles.length > 0 ? "lg:col-span-8" : hasCommunityStats ? "lg:col-span-8" : "max-w-2xl"}
            >
              {isPorsche && (
                <div className="mb-4 inline-flex items-center gap-2 border-l-2 border-[#B12B28] pl-3 text-[11px] font-medium uppercase tracking-[0.2em] text-[#D4D4D4]">
                  Porsche Edition · White-Label Concept
                </div>
              )}
              <h1
                className="rg-title font-medium tracking-tight text-white"
                style={{ fontSize: "clamp(2.2rem, 4.2vw, 3.2rem)", lineHeight: 1.08 }}
              >
                {isPorsche ? (
                  <>
                    Every kilometer,
                    <span className="block font-normal text-[#D4D4D4]">
                      documented to factory standard.
                    </span>
                  </>
                ) : (
                  <>
                    A warm, quiet home for
                    <span className="block font-normal text-[#E9EEDB]">
                      every ride in your garage.
                    </span>
                  </>
                )}
              </h1>
              <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#E9EEDB]">
                {isPorsche
                  ? "A dedicated digital service archive for your Porsche — verified dealer bills, provenance records, and renewal precision, powered by Pocket Garage."
                  : "Track service history, fuel efficiency, and renewals for every vehicle in your garage — quietly organized in one calm logbook."}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                {user ? (
                  <Link href="/garage">
                    <Button className="h-9.5 rounded-md bg-[#FEC868] px-5 text-[13px] font-medium text-[#473C33] shadow-none hover:bg-[#fbd180] whitespace-nowrap shrink-0 cursor-pointer">
                      Open your garage
                      <ArrowRight className="ml-1.5 size-3.5" strokeWidth={1.5} />
                    </Button>
                  </Link>
                ) : (
                  <Button
                    className="h-9.5 rounded-md bg-[#FEC868] px-5 text-[13px] font-medium text-[#473C33] shadow-none hover:bg-[#fbd180] whitespace-nowrap shrink-0 cursor-pointer"
                    onClick={() => setAuthModal({ open: true, mode: "signup" })}
                  >
                    Start your garage
                    <ArrowRight className="ml-1.5 size-3.5" strokeWidth={1.5} />
                  </Button>
                )}
                <a
                  href="#features"
                  className="inline-flex h-9.5 items-center rounded-md border border-white/45 bg-white/10 px-4 text-[13px] font-medium text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
                >
                  Explore features
                </a>
              </div>
            </motion.div>

            {/* Right metrics on the sage band — personal when signed in, anonymous community stats otherwise */}
            {user && vehicles.length > 0 ? (
              <div className="border-t border-white/20 pt-6 lg:col-span-4 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-2">
                <div className="space-y-4">
                  <div>
                    <div className="pg-num text-2xl font-medium text-white">
                      {vehicles.length} {vehicles.length === 1 ? "vehicle" : "vehicles"}
                    </div>
                    <div className="text-[12px] text-[#E9EEDB]">parked in your garage</div>
                  </div>
                  <div className="border-t border-white/20 pt-4">
                    <div className="pg-num text-2xl font-medium text-white">
                      {km(totalDistance)}
                    </div>
                    <div className="text-[12px] text-[#E9EEDB]">
                      total distance · next service in {km(nearestService)}
                    </div>
                  </div>
                </div>
              </div>
            ) : hasCommunityStats && publicStats ? (
              <div className="border-t border-white/20 pt-6 lg:col-span-4 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-2">
                <div className="grid grid-cols-3 gap-4 lg:grid-cols-1 lg:gap-0 lg:space-y-4">
                  <div>
                    <div className="pg-num text-2xl font-medium text-white">
                      {publicStats.vehicles.toLocaleString("en-IN")}
                    </div>
                    <div className="text-[12px] text-[#E9EEDB]">
                      {publicStats.vehicles === 1 ? "vehicle tracked" : "vehicles tracked"}
                    </div>
                  </div>
                  <div className="lg:border-t lg:border-white/20 lg:pt-4">
                    <div className="pg-num text-2xl font-medium text-white">
                      {publicStats.users.toLocaleString("en-IN")}
                    </div>
                    <div className="text-[12px] text-[#E9EEDB]">
                      {publicStats.users === 1 ? "owner joined" : "owners joined"}
                    </div>
                  </div>
                  {publicStats.entries > 0 && (
                    <div className="lg:border-t lg:border-white/20 lg:pt-4">
                      <div className="pg-num text-2xl font-medium text-white">
                        {publicStats.entries.toLocaleString("en-IN")}
                      </div>
                      <div className="text-[12px] text-[#E9EEDB]">logs &amp; docs saved</div>
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>

          {user && urgentDocs.length > 0 && (
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/20 pt-4 text-[13px] text-white">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#FEC868]">
                <AlertTriangle className="size-3.5" strokeWidth={1.5} />
                Upcoming renewals:
              </span>
              {urgentDocs.map((doc) => {
                const v = vehicles.find((item) => item.id === doc.vehicleId);
                return (
                  <Link
                    key={doc.id}
                    href={`/garage?vehicle=${doc.vehicleId}&tab=documents`}
                    className="inline-flex items-center gap-1.5 text-[#E9EEDB] underline-offset-4 hover:text-white hover:underline"
                  >
                    <span>{v?.nickname ?? "Vehicle"}</span>
                    <span aria-hidden="true" className="opacity-50">·</span>
                    <span>{docLabel(doc.type)}</span>
                    <span aria-hidden="true" className="opacity-50">·</span>
                    <span className="pg-num text-xs text-[#FDA769]">{docUrgencyText(doc)}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Rising Warm Linen Beige Sheet */}
      <main className="pg-top-sheet relative -mt-8 flex-1">
        {/* Features — quiet hairline directory */}
        <section id="features" className="scroll-mt-20 mx-auto max-w-6xl px-5 pt-12 pb-10 sm:px-8 sm:pt-14">
          <div className="max-w-xl">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#55692A]">
              Designed for everyday clarity
            </p>
            <h2 className="rg-title mt-2.5 text-3xl font-medium tracking-tight text-foreground">
              Everything your vehicles quietly ask you to remember.
            </h2>
          </div>

          <div className="mt-9 divide-y divide-border border-y border-border">
            {[
              {
                icon: Wrench,
                label: "Maintenance",
                title: "Service history that stays tidy",
                desc: "Record every workshop visit with parts, odometer reading, and invoice total. See km and days left before the next interval.",
              },
              {
                icon: Fuel,
                label: "Fuel & range",
                title: "Real efficiency trends",
                desc: "Log tank fill-ups or EV charges in seconds and track average km/L and cost per kilometer across highway and city runs.",
              },
              {
                icon: FileText,
                label: "Paperwork",
                title: "Insurance & PUC ready anytime",
                desc: "Keep policy copies, pollution certificates, and renewal deadlines together with calm early reminders before anything lapses.",
              },
              {
                icon: Sparkles,
                label: "Build notes",
                title: "Track every upgrade",
                desc: "Save tyre specs, exhaust swaps, accessories, dates, and spend so your vehicle's full story lives in one clean table.",
              },
              {
                icon: Share2,
                label: "Family sharing",
                title: "Shared household access",
                desc: "Invite someone you trust to check service logs and insurance dates on shared vehicles while you keep ownership.",
              },
              {
                icon: Bell,
                label: "Gentle reminders",
                title: "Your alert window, 7d–90d",
                desc: "Pick how early you want heads-ups so renewals never catch you off guard before a weekend drive.",
              },
            ].map((item) => {
              const IconComp = item.icon;
              return (
                <div
                  key={item.label}
                  className="grid gap-3 py-6 sm:grid-cols-12 sm:items-center sm:gap-6"
                >
                  <div className="flex items-center gap-3.5 sm:col-span-5">
                    <div className="grid size-9 shrink-0 place-items-center rounded-md border border-[#E4DDD0] bg-[#F1ECE2] text-[#473C33]">
                      <IconComp className="size-4" strokeWidth={1.4} />
                    </div>
                    <div>
                      <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#8B7E6F]">
                        {item.label}
                      </div>
                      <h3 className="text-[15px] font-medium text-foreground">{item.title}</h3>
                    </div>
                  </div>
                  <p className="text-[13.5px] leading-relaxed text-muted-foreground sm:col-span-7">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* How it works — 3 steps highlighting AI Scan */}
        <section id="how-it-works" className="scroll-mt-20 mx-auto max-w-6xl px-5 py-10 sm:px-8">
          <div className="grid items-stretch gap-5 border-b border-border pb-12 sm:grid-cols-3 sm:gap-6">
            <div className="rounded-xl p-5 sm:pl-0">
              <div className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#55692A]">
                01 / SIGN IN
              </div>
              <h3 className="mt-2 text-[15px] font-medium text-foreground">
                One click into your bay
              </h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                Use your Google or Apple account — no extra passwords to remember.
              </p>
            </div>

            <div className="rounded-xl p-5 sm:border-l sm:border-border sm:pl-7">
              <div className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#55692A]">
                02 / ADD YOUR VEHICLE
              </div>
              <h3 className="mt-2 text-[15px] font-medium text-foreground">
                Park your vehicle
              </h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                Enter odometer, service interval, and fuel type in under a minute.
              </p>
            </div>

            <div className="rounded-xl border border-[#FEC868]/80 bg-[#FFF4DC] p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#55692A]">
                  03 / SCAN &amp; LOG
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FEC868] px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.06em] text-[#473C33]">
                  <ScanLine className="size-2.5" strokeWidth={2.2} />
                  AI Scan
                </span>
              </div>
              <h3 className="mt-2 text-[15px] font-semibold text-foreground">
                Snap receipts, skip typing
              </h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#473C33]/85">
                Upload a photo or PDF of service bills, fuel slips, insurance, warranty, or odometer — details auto-fill in seconds.
              </p>
            </div>
          </div>
        </section>

        {/* Quiet CTA band */}
        <section className="mx-auto max-w-6xl px-5 pb-16 pt-4 sm:px-8">
          <div className="flex flex-col items-start justify-between gap-6 rounded-xl border border-[#CFD9B5] bg-[#EDF1E1] px-7 py-8 sm:flex-row sm:items-center">
            <div>
              <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#55692A]">
                Ready in a minute
              </p>
              <h2 className="rg-title mt-1.5 text-2xl font-medium text-foreground">
                Give your vehicles a calmer place to live.
              </h2>
            </div>
            {user ? (
              <Link href="/garage">
                <Button className="h-10 rounded-md bg-[#FEC868] px-5 text-[13px] font-medium text-[#473C33] shadow-none hover:bg-[#fbd180] cursor-pointer">
                  Open your garage
                  <ArrowRight className="ml-1.5 size-3.5" strokeWidth={1.5} />
                </Button>
              </Link>
            ) : (
              <Button
                className="h-10 rounded-md bg-[#FEC868] px-5 text-[13px] font-medium text-[#473C33] shadow-none hover:bg-[#fbd180] cursor-pointer"
                onClick={() => setAuthModal({ open: true, mode: "signup" })}
              >
                Start your garage
                <ArrowRight className="ml-1.5 size-3.5" strokeWidth={1.5} />
              </Button>
            )}
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-border bg-background">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-7 text-xs text-muted-foreground sm:flex-row sm:px-8">
          <div className="flex items-center gap-2 text-foreground">
            <Logo className="size-4 text-[#5F7536]" />
            <span className="rg-title text-sm font-medium">Pocket Garage</span>
          </div>
          <div className="flex items-center gap-6">
            <Link href="/garage" className="transition-colors hover:text-foreground">
              Garage
            </Link>
            {canViewMobileApp(user?.email) && (
              <Link href="/mobile" className="transition-colors hover:text-foreground">
                Mobile app
              </Link>
            )}
            <Link href="/privacy" className="transition-colors hover:text-foreground">
              Privacy
            </Link>
            <Link href="/terms" className="transition-colors hover:text-foreground">
              Terms
            </Link>
          </div>
        </div>
      </footer>

      <AuthModal
        open={authModal.open}
        onOpenChange={(open) => setAuthModal((prev) => ({ ...prev, open }))}
        mode={authModal.mode}
      />
    </div>
  );
}
