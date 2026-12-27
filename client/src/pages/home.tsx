import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Bike,
  Car,
  FileText,
  Fuel,
  Share2,
  Sparkles,
  Wrench,
} from "lucide-react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { NotificationBell } from "@/components/notification-bell";
import { UserMenu } from "@/components/user-menu";
import { AuthModal } from "@/components/auth-modal";
import { fetchCurrentUser, fetchVehicles, fetchAllDocuments } from "@/lib/api";
import type { VehicleDocument } from "@shared/schema";

function km(n: number) {
  return `${n.toLocaleString("en-IN")} km`;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

const SAMPLE_ROWS = [
  {
    kind: "bike" as const,
    tone: "honey" as const,
    name: "Weekend Twin",
    model: "Royal Enfield Continental GT 650 · 2023",
    plate: "KA 03 MQ 4821",
    odo: "14,280 / 15,000 km",
    pct: 95,
    cost: "₹4.10 / km",
    status: "Service in 720 km",
    due: true,
  },
  {
    kind: "scooter" as const,
    tone: "sage" as const,
    name: "Indi Commuter",
    model: "River Indie EV · 2025",
    plate: "KA 05 EV 1104",
    odo: "5,690 / 10,000 km",
    pct: 57,
    cost: "₹0.42 / km",
    status: "Healthy",
    due: false,
  },
  {
    kind: "car" as const,
    tone: "apricot" as const,
    name: "Sunday Hatch",
    model: "Volkswagen Polo GT TSI · 2021",
    plate: "KA 01 NJ 7730",
    odo: "38,450 / 40,000 km",
    pct: 96,
    cost: "₹7.85 / km",
    status: "PUC due in 9d",
    due: true,
  },
];

export default function Home() {
  const [authModal, setAuthModal] = useState<{ open: boolean; mode: "signin" | "signup" }>({
    open: false,
    mode: "signin",
  });

  const { data: user } = useQuery({
    queryKey: ["currentUser"],
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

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
    return type === "insurance" ? "Insurance" : type === "puc" ? "PUC" : type;
  }

  function docUrgencyText(doc: VehicleDocument) {
    const diffDays = Math.ceil(
      (new Date(doc.expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24),
    );
    if (diffDays < 0) return { text: `Expired ${Math.abs(diffDays)}d ago`, expired: true };
    if (diffDays === 0) return { text: "Expires today", expired: true };
    return { text: `${diffDays}d left`, expired: false };
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      {/* Full-bleed Sage Top Band + Navigation */}
      <div className="pg-sage-band pb-14">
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
              <Link
                href="/"
                className="relative py-4 text-white font-medium whitespace-nowrap shrink-0"
              >
                Home
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#FEC868]" />
              </Link>
              <a
                href="#features"
                className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
              >
                Features
              </a>
              <Link
                href="/garage"
                className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
              >
                Garage
              </Link>
              <Link
                href="/mobile"
                className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
              >
                Mobile app
              </Link>
            </nav>

            <div className="flex items-center gap-2.5 shrink-0">
              {user && (
                <div className="text-white [&_button]:text-white [&_button:hover]:bg-white/15">
                  <NotificationBell />
                </div>
              )}
              {user ? (
                <>
                  <Link href="/garage">
                    <Button className="h-8 rounded-md bg-[#FEC868] px-3.5 text-[12px] font-medium text-[#473C33] shadow-none hover:bg-[#fbd180] whitespace-nowrap shrink-0 cursor-pointer">
                      Open garage
                    </Button>
                  </Link>
                  <div className="text-white [&_button]:text-white">
                    <UserMenu />
                  </div>
                </>
              ) : (
                <Button
                  className="h-8 rounded-md border border-white/50 bg-white/15 px-4 text-[12px] font-medium text-white shadow-none hover:bg-white/25 whitespace-nowrap shrink-0 cursor-pointer"
                  onClick={() => setAuthModal({ open: true, mode: "signin" })}
                >
                  Sign in
                </Button>
              )}
            </div>
          </div>
        </header>

        {/* Hero Band Content */}
        <section className="mx-auto max-w-6xl px-5 pt-12 pb-6 sm:px-8 sm:pt-16">
          <div className="grid items-start gap-10 lg:grid-cols-12">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: EASE_OUT }}
              className="lg:col-span-8"
            >
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#FEC868]">
                Vehicle Logbook · iOS, Android &amp; Web
              </p>
              <h1
                className="rg-title mt-3 font-medium tracking-tight text-white"
                style={{ fontSize: "clamp(2.2rem, 4.2vw, 3.2rem)", lineHeight: 1.08 }}
              >
                A warm, quiet home for
                <span className="block font-normal text-[#E9EEDB]">
                  every ride in your garage.
                </span>
              </h1>
              <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#E9EEDB]">
                Track service history, fuel efficiency, and renewals across cars, bikes, and EVs —
                quietly organized in one calm logbook.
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

            {/* Right quiet metrics on the sage band */}
            <div className="border-t border-white/20 pt-6 lg:col-span-4 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-2">
              {user && vehicles.length > 0 ? (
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
              ) : (
                <div className="space-y-4">
                  <div>
                    <div className="pg-num text-2xl font-medium text-white">Cars, bikes &amp; EVs</div>
                    <div className="text-[12px] text-[#E9EEDB]">side by side in one logbook</div>
                  </div>
                  <div className="border-t border-white/20 pt-4">
                    <div className="pg-num text-2xl font-medium text-white">AI receipt scan</div>
                    <div className="text-[12px] text-[#E9EEDB]">auto-fill fuel slips &amp; invoices</div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {user && urgentDocs.length > 0 && (
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/20 pt-4 text-[13px] text-white">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#FEC868]">
                <AlertTriangle className="size-3.5" strokeWidth={1.5} />
                Upcoming renewals:
              </span>
              {urgentDocs.map((doc) => {
                const v = vehicles.find((item) => item.id === doc.vehicleId);
                const { text } = docUrgencyText(doc);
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
                    <span className="pg-num text-xs text-[#FDA769]">{text}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Rising Warm Linen Beige Sheet */}
      <main className="pg-top-sheet relative -mt-8 flex-1">
        {/* Live Hairline Garage Ledger */}
        <section className="mx-auto max-w-6xl px-5 pt-10 pb-12 sm:px-8">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.12em]">
            <span className="text-[#55692A]">Inside Pocket Garage</span>
            <span className="text-[#8B7E6F]">pocketgarage.club/garage</span>
          </div>

          <div className="mt-5 overflow-x-auto">
            <div className="min-w-[700px]">
              <div className="grid grid-cols-12 border-b border-border pb-3 font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#8B7E6F]">
                <div className="col-span-4">Vehicle</div>
                <div className="col-span-2">Plate</div>
                <div className="col-span-3">Odometer / Next</div>
                <div className="col-span-1">Cost</div>
                <div className="col-span-2 text-right">Status</div>
              </div>
              {SAMPLE_ROWS.map((row) => {
                const iconBg =
                  row.tone === "honey"
                    ? "bg-[#FEC868]"
                    : row.tone === "apricot"
                      ? "bg-[#FDA769]"
                      : "bg-[#EDF1E1] border border-[#CFD9B5]";
                const barColor =
                  row.tone === "honey"
                    ? "bg-[#FEC868]"
                    : row.tone === "apricot"
                      ? "bg-[#FDA769]"
                      : "bg-[#ABC270]";
                return (
                  <div
                    key={row.name}
                    className="grid grid-cols-12 items-center border-b border-border py-5"
                  >
                    <div className="col-span-4 flex items-center gap-3.5">
                      <div className={`grid size-9 shrink-0 place-items-center rounded-md ${iconBg}`}>
                        {row.kind === "car" ? (
                          <Car className="size-4.5 text-[#473C33]" strokeWidth={1.35} />
                        ) : (
                          <Bike
                            className={`size-4.5 ${row.tone === "sage" ? "text-[#55692A]" : "text-[#473C33]"}`}
                            strokeWidth={1.35}
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[14px] font-medium text-foreground">{row.name}</div>
                        <div className="truncate text-[12px] text-muted-foreground">{row.model}</div>
                      </div>
                    </div>
                    <div className="col-span-2">
                      <span className="pg-plate">{row.plate}</span>
                    </div>
                    <div className="col-span-3 pr-6">
                      <div className="pg-num text-[11.5px] text-foreground">{row.odo}</div>
                      <div className="mt-2 h-[2.5px] w-full overflow-hidden rounded-full bg-[#E8E1D3]">
                        <div className={`h-full rounded-full ${barColor}`} style={{ width: `${row.pct}%` }} />
                      </div>
                    </div>
                    <div className="col-span-1 pg-num text-[12px] text-foreground">{row.cost}</div>
                    <div
                      className={`col-span-2 text-right text-[12px] font-medium ${
                        row.due ? "text-[#9B4E19]" : "text-[#55692A]"
                      }`}
                    >
                      {row.status}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Hairline 3-column index */}
          <div className="mt-10 grid gap-8 border-b border-border pb-12 sm:grid-cols-3">
            {[
              {
                num: "01 / SCAN",
                desc: "Snap any service bill or fuel slip — date, litres, odometer, and cost fill in cleanly.",
              },
              {
                num: "02 / REMIND",
                desc: "Gentle heads-ups before insurance, PUC, or your next service interval creeps up.",
              },
              {
                num: "03 / SHARE",
                desc: "Invite household members to view service logs and document dates while you keep ownership.",
              },
            ].map((item, idx) => (
              <div key={item.num} className={idx > 0 ? "sm:border-l sm:border-border sm:pl-7" : ""}>
                <div className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#55692A]">
                  {item.num}
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Features — quiet hairline directory */}
        <section id="features" className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
          <div className="max-w-xl">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#55692A]">
              Designed for everyday clarity
            </p>
            <h2 className="rg-title mt-2.5 text-3xl font-medium tracking-tight text-foreground">
              Everything your vehicles quietly ask you to remember.
            </h2>
          </div>

          <div className="mt-10 divide-y divide-border border-y border-border">
            {[
              {
                icon: Wrench,
                label: "01. Maintenance",
                title: "Service history that stays tidy",
                desc: "Record every workshop visit with parts, odometer reading, and invoice total. See km and days left before the next interval.",
                tone: "honey",
              },
              {
                icon: Fuel,
                label: "02. Fuel & range",
                title: "Real efficiency trends",
                desc: "Log tank fill-ups or EV charges in seconds and track average km/L and cost per kilometer across highway and city runs.",
                tone: "sage",
              },
              {
                icon: FileText,
                label: "03. Paperwork",
                title: "Insurance & PUC ready anytime",
                desc: "Keep policy copies, pollution certificates, and renewal deadlines together with calm early reminders before anything lapses.",
                tone: "apricot",
              },
              {
                icon: Sparkles,
                label: "04. Build notes",
                title: "Track every upgrade",
                desc: "Save tyre specs, exhaust swaps, accessories, dates, and spend so your vehicle's full story lives in one clean table.",
                tone: "neutral",
              },
              {
                icon: Share2,
                label: "05. Family sharing",
                title: "Shared household access",
                desc: "Invite someone you trust to check service logs and insurance dates on shared cars or bikes while you keep ownership.",
                tone: "neutral",
              },
              {
                icon: Bell,
                label: "06. Gentle reminders",
                title: "Your alert window, 7d–90d",
                desc: "Pick how early you want heads-ups so renewals never catch you off guard before a weekend drive.",
                tone: "neutral",
              },
            ].map((item) => {
              const IconComp = item.icon;
              const badge =
                item.tone === "honey"
                  ? "bg-[#FEC868] text-[#473C33]"
                  : item.tone === "sage"
                    ? "bg-[#EDF1E1] border border-[#CFD9B5] text-[#55692A]"
                    : item.tone === "apricot"
                      ? "bg-[#FDA769] text-[#473C33]"
                      : "bg-[#F1ECE2] border border-[#E4DDD0] text-[#473C33]";
              return (
                <div
                  key={item.label}
                  className="grid gap-3 py-6 sm:grid-cols-12 sm:items-center sm:gap-6"
                >
                  <div className="flex items-center gap-3.5 sm:col-span-5">
                    <div className={`grid size-9 shrink-0 place-items-center rounded-md ${badge}`}>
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

        {/* Quiet CTA band */}
        <section className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-16">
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
            <Link href="/mobile" className="transition-colors hover:text-foreground">
              Mobile app
            </Link>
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
