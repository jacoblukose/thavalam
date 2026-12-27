import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  FileText,
  Fuel,
  Share2,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationBell } from "@/components/notification-bell";
import { UserMenu } from "@/components/user-menu";
import { AuthModal } from "@/components/auth-modal";
import { ThemedIllustration } from "@/components/themed-illustration";
import { fetchCurrentUser, fetchVehicles, fetchAllDocuments } from "@/lib/api";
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
      {/* Top Bar — clean 3-zone contract */}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-5 sm:px-8">
          {/* Zone 1: Brand wordmark */}
          <Link
            href="/"
            className="flex items-center gap-2.5 text-foreground whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Logo className="size-6 text-primary" />
            <span className="rg-title text-lg font-semibold tracking-tight">
              Pocket Garage
            </span>
          </Link>

          {/* Zone 2: Clean single-line navigation links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-muted-foreground">
            <a
              href="#features"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-foreground hover:underline underline-offset-4"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-foreground hover:underline underline-offset-4"
            >
              How it works
            </a>
            <Link
              href="/garage"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-foreground hover:underline underline-offset-4"
            >
              Garage
            </Link>
            <Link
              href="/mobile"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-foreground hover:underline underline-offset-4"
            >
              Mobile app
            </Link>
          </nav>

          {/* Zone 3: Primary action + subtle utility controls */}
          <div className="flex items-center gap-2.5 shrink-0">
            {user && <NotificationBell />}
            <ThemeToggle />
            {user ? (
              <>
                <Link href="/garage">
                  <Button className="h-9 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-none transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer">
                    Open garage
                  </Button>
                </Link>
                <UserMenu />
              </>
            ) : (
              <Button
                className="h-9 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-none transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
                onClick={() => setAuthModal({ open: true, mode: "signin" })}
              >
                Sign in
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Split */}
        <section className="relative overflow-hidden border-b border-border/60 pg-warm-wash">
          <div className="pointer-events-none absolute inset-0 pg-dots opacity-45" />
          <div className="relative mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20 lg:py-24">
            <div className="grid items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: EASE_OUT }}
                className="flex flex-col justify-center lg:col-span-5"
              >
                <p className="text-sm font-medium text-primary">
                  For motorcycles, cars, and weekend projects
                </p>
                <h1
                  className="rg-title mt-4 font-semibold tracking-tight text-foreground"
                  style={{ fontSize: "clamp(2.5rem, 4.4vw, 3.9rem)", lineHeight: 1.04 }}
                >
                  Every ride, cared for gracefully.
                </h1>
                <p className="mt-5 max-w-md text-base leading-relaxed text-muted-foreground">
                  A calm, neatly organized home for your garage. Log workshop visits,
                  watch fuel economy, keep documents handy, and remember every upgrade.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  {user ? (
                    <Link href="/garage">
                      <Button
                        size="lg"
                        className="h-12 rounded-full bg-primary px-7 text-sm font-semibold text-primary-foreground shadow-none transition-transform duration-150 hover:opacity-90 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Open your garage
                        <ArrowRight className="ml-2 size-4" strokeWidth={2} />
                      </Button>
                    </Link>
                  ) : (
                    <Button
                      size="lg"
                      className="h-12 rounded-full bg-primary px-7 text-sm font-semibold text-primary-foreground shadow-none transition-transform duration-150 hover:opacity-90 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
                      onClick={() => setAuthModal({ open: true, mode: "signup" })}
                    >
                      Start your garage
                      <ArrowRight className="ml-2 size-4" strokeWidth={2} />
                    </Button>
                  )}
                  <a
                    href="#features"
                    className="inline-flex h-12 items-center px-2 text-sm font-medium text-foreground underline-offset-4 transition-colors hover:text-primary hover:underline whitespace-nowrap shrink-0"
                  >
                    Explore features
                  </a>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 18, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.55, delay: 0.08, ease: EASE_OUT }}
                className="group flex items-center lg:col-span-7 lg:-mr-10 xl:-mr-16"
              >
                <ThemedIllustration
                  lightSrc="/illustrations/hero-garage.jpg"
                  darkSrc="/illustrations/hero-garage-dark.jpg"
                  alt="Editorial illustration of a home garage with a classic hatchback and a café racer motorcycle"
                  className="aspect-[16/9] w-full"
                  variant="hero"
                  fallbackIcon={<Logo className="size-20" />}
                />
              </motion.div>
            </div>

            {/* Signed-in quiet garage snapshot */}
            {user && vehicles.length > 0 && (
              <div className="mt-14 border-t border-border/70 pt-8">
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <div className="text-xs font-medium text-muted-foreground">Vehicles</div>
                    <div className="pg-num mt-1 text-2xl font-semibold text-foreground">
                      {vehicles.length}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-muted-foreground">Nearest service</div>
                    <div className="pg-num mt-1 text-2xl font-semibold text-foreground">
                      {km(nearestService)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-muted-foreground">Total distance</div>
                    <div className="pg-num mt-1 text-2xl font-semibold text-foreground">
                      {km(totalDistance)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-muted-foreground">Documents saved</div>
                    <div className="pg-num mt-1 text-2xl font-semibold text-foreground">
                      {allDocuments.length}
                    </div>
                  </div>
                </div>

                {urgentDocs.length > 0 && (
                  <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border/60 pt-4 text-sm">
                    <span className="inline-flex items-center gap-1.5 font-medium text-primary">
                      <AlertTriangle className="size-4" strokeWidth={1.8} />
                      Upcoming renewals:
                    </span>
                    {urgentDocs.map((doc) => {
                      const v = vehicles.find((item) => item.id === doc.vehicleId);
                      const { text, expired } = docUrgencyText(doc);
                      return (
                        <Link
                          key={doc.id}
                          href={`/garage?vehicle=${doc.vehicleId}&tab=documents`}
                          className={`inline-flex items-center gap-1.5 underline-offset-4 hover:underline ${
                            expired ? "text-destructive font-medium" : "text-foreground"
                          }`}
                        >
                          <span>{v?.nickname ?? "Vehicle"}</span>
                          <span aria-hidden="true" className="text-muted-foreground">·</span>
                          <span>{docLabel(doc.type)}</span>
                          <span aria-hidden="true" className="text-muted-foreground">·</span>
                          <span className="pg-num text-xs">{text}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Asymmetric Feature Storyboard */}
        <section id="features" className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
          <div className="max-w-xl">
            <p className="text-sm font-medium text-primary">Designed for everyday clarity</p>
            <h2 className="rg-title mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Everything your vehicles quietly ask you to remember.
            </h2>
          </div>

          <div className="mt-12 grid gap-6 lg:grid-cols-12">
            {/* 01 — Service History (Wide) */}
            <article className="group flex flex-col justify-between overflow-hidden rounded-3xl border border-border bg-card p-6 sm:p-8 lg:col-span-7">
              <div>
                <p className="text-xs font-medium text-muted-foreground">01. Maintenance</p>
                <h3 className="rg-title mt-2 text-2xl font-semibold text-foreground">
                  Service history that actually stays tidy
                </h3>
                <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
                  Record every workshop visit with parts, odometer reading, and invoice total.
                  See exactly how many kilometers or days remain before the next interval.
                </p>
              </div>
              <div className="mt-4">
                <ThemedIllustration
                  lightSrc="/illustrations/feature-service.jpg"
                  darkSrc="/illustrations/feature-service-dark.jpg"
                  alt="Illustration of an open service logbook, wrench, oil vessel, and dial gauge"
                  className="aspect-[16/10]"
                  variant="soft"
                  fallbackIcon={<Wrench className="size-12" strokeWidth={1.4} />}
                />
              </div>
            </article>

            {/* 02 — Fuel Economy */}
            <article className="group flex flex-col justify-between overflow-hidden rounded-3xl border border-border bg-card p-6 sm:p-8 lg:col-span-5">
              <div>
                <p className="text-xs font-medium text-muted-foreground">02. Fuel &amp; range</p>
                <h3 className="rg-title mt-2 text-2xl font-semibold text-foreground">
                  Spot real efficiency trends
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                  Log tank fill-ups or EV charges in seconds and track average km/L and cost per
                  kilometer across highway trips and city runs.
                </p>
              </div>
              <div className="mt-4">
                <ThemedIllustration
                  lightSrc="/illustrations/feature-fuel.jpg"
                  darkSrc="/illustrations/feature-fuel-dark.jpg"
                  alt="Illustration of an analog dial blending into a winding coastal road"
                  className="aspect-[4/3]"
                  variant="soft"
                  fallbackIcon={<Fuel className="size-12" strokeWidth={1.4} />}
                />
              </div>
            </article>

            {/* 03 — Documents */}
            <article className="group flex flex-col justify-between overflow-hidden rounded-3xl border border-border bg-card p-6 sm:p-8 lg:col-span-5">
              <div>
                <p className="text-xs font-medium text-muted-foreground">03. Paperwork</p>
                <h3 className="rg-title mt-2 text-2xl font-semibold text-foreground">
                  Insurance &amp; PUC ready anytime
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                  Keep policy copies, pollution certificates, and renewal deadlines together with
                  calm early reminders before anything lapses.
                </p>
              </div>
              <div className="mt-4">
                <ThemedIllustration
                  lightSrc="/illustrations/feature-docs.jpg"
                  darkSrc="/illustrations/feature-docs-dark.jpg"
                  alt="Illustration of a protective folio folder, shield emblem, and brass car key"
                  className="aspect-[4/3]"
                  variant="soft"
                  fallbackIcon={<FileText className="size-12" strokeWidth={1.4} />}
                />
              </div>
            </article>

            {/* 04, 05, 06 — Refined typographic companion list */}
            <div className="flex flex-col justify-between rounded-3xl border border-border bg-card p-6 sm:p-8 lg:col-span-7">
              <div>
                <p className="text-xs font-medium text-muted-foreground">And the thoughtful extras</p>
                <h3 className="rg-title mt-2 text-2xl font-semibold text-foreground">
                  Built for enthusiasts and shared households alike.
                </h3>
              </div>

              <div className="mt-8 divide-y divide-border/70">
                <div className="flex items-start gap-4 py-5 first:pt-0">
                  <div className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-2xl bg-secondary text-primary">
                    <Sparkles className="size-4.5" strokeWidth={1.7} />
                  </div>
                  <div>
                    <h4 className="text-base font-semibold text-foreground">04. Build notes</h4>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      Save tyre specs, exhaust swaps, accessories, dates, and spend so your
                      vehicle's full story lives in one clean table.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4 py-5">
                  <div className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-2xl bg-secondary text-primary">
                    <Share2 className="size-4.5" strokeWidth={1.7} />
                  </div>
                  <div>
                    <h4 className="text-base font-semibold text-foreground">05. Family sharing</h4>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      Invite someone you trust to view service logs and check insurance dates on
                      shared cars or bikes while you retain ownership.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4 py-5 last:pb-0">
                  <div className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-2xl bg-secondary text-primary">
                    <Bell className="size-4.5" strokeWidth={1.7} />
                  </div>
                  <div>
                    <h4 className="text-base font-semibold text-foreground">06. Gentle reminders</h4>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      Pick your own alert window — 7, 14, 30, 60, or 90 days — so renewals never
                      catch you off guard before a weekend drive.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works — open editorial cadence */}
        <section id="how-it-works" className="border-y border-border/70 bg-secondary/55">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
            <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-5">
                <p className="text-sm font-medium text-primary">Three simple steps</p>
                <h2 className="rg-title mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                  Ready in less than a minute.
                </h2>
                <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground sm:text-base">
                  No sprawling spreadsheets or cryptic dashboard clutter. Just open the bay and park
                  your rides.
                </p>
              </div>

              <div className="grid gap-8 sm:grid-cols-3 lg:col-span-7">
                {[
                  {
                    num: "01",
                    title: "Sign in",
                    desc: "Enter your garage with one click — no extra passwords to remember.",
                  },
                  {
                    num: "02",
                    title: "Add a ride",
                    desc: "Enter the model, odometer, service interval, and fuel type.",
                  },
                  {
                    num: "03",
                    title: "Keep it rolling",
                    desc: "Log fills and services as you go; Pocket Garage handles the math.",
                  },
                ].map((step) => (
                  <div key={step.num} className="border-t border-border pt-5">
                    <div className="pg-num text-sm font-medium text-primary">{step.num}</div>
                    <h3 className="rg-title mt-2 text-lg font-semibold text-foreground">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {step.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Closing Playful Invitation */}
        <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
          <div className="group grid items-center gap-10 overflow-hidden rounded-[32px] border border-border bg-card pg-warm-wash p-8 sm:p-12 md:grid-cols-12">
            <div className="md:col-span-7">
              <p className="text-sm font-medium text-primary">Your bay is open</p>
              <h2 className="rg-title mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                Give your vehicles a nicer place to live.
              </h2>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
                Keep your service logs, fuel trends, build notes, and renewals together in one calm place.
              </p>
              <div className="mt-7">
                {user ? (
                  <Link href="/garage">
                    <Button
                      size="lg"
                      className="h-12 rounded-full bg-primary px-7 text-sm font-semibold text-primary-foreground shadow-none hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Open your garage
                      <ArrowRight className="ml-2 size-4" strokeWidth={2} />
                    </Button>
                  </Link>
                ) : (
                  <Button
                    size="lg"
                    className="h-12 rounded-full bg-primary px-7 text-sm font-semibold text-primary-foreground shadow-none hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
                    onClick={() => setAuthModal({ open: true, mode: "signup" })}
                  >
                    Enter Pocket Garage
                    <ArrowRight className="ml-2 size-4" strokeWidth={2} />
                  </Button>
                )}
              </div>
            </div>
            <div className="mx-auto w-full max-w-[300px] md:col-span-5">
              <ThemedIllustration
                lightSrc="/illustrations/empty-garage.jpg"
                darkSrc="/illustrations/empty-garage-dark.jpg"
                alt="Charming illustration of an open garage bay with a warm pendant light and keys on a hook"
                className="aspect-square"
                variant="soft"
                fallbackIcon={<ShieldCheck className="size-12" strokeWidth={1.4} />}
              />
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-border/70">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-xs text-muted-foreground sm:flex-row sm:px-8">
          <div className="flex items-center gap-2 text-foreground">
            <Logo className="size-4.5 text-primary" />
            <span className="rg-title text-sm font-semibold">Pocket Garage</span>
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
