import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Bell,
  Bike,
  Car,
  FileText,
  Fuel,
  ScanLine,
  ShieldCheck,
  Smartphone,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { NotificationBell } from "@/components/notification-bell";
import { UserMenu } from "@/components/user-menu";
import { fetchAllDocuments, fetchCurrentUser, fetchVehicles } from "@/lib/api";

function km(n: number) {
  return `${n.toLocaleString("en-IN")} km`;
}

export default function MobileAppPage() {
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

  const urgentCount = allDocuments.filter((doc) => {
    const days = Math.ceil((new Date(doc.expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return days <= 30;
  }).length;

  const features = [
    {
      num: "01",
      icon: Car,
      tone: "sage" as const,
      title: "Your garage at a glance",
      desc: "Odometer readings, thin service progress bars, and vehicle icons built for quick one-handed checks.",
    },
    {
      num: "02",
      icon: Wrench,
      tone: "honey" as const,
      title: "Full vehicle logbook",
      desc: "Open any ride to manage service records, fuel or charge efficiency charts, build notes, and saved documents.",
    },
    {
      num: "03",
      icon: ScanLine,
      tone: "honey" as const,
      title: "Receipt & invoice scanning",
      desc: "Snap a workshop bill, fuel slip, insurance policy, or PUC certificate to auto-fill details directly into your log.",
    },
    {
      num: "04",
      icon: Bell,
      tone: "apricot" as const,
      title: "Renewal alerts (7d–90d)",
      desc: "Set your own reminder window in Profile and receive push notifications before renewals lapse.",
    },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      {/* Full-bleed Sage Header Band */}
      <div className="pg-sage-band pb-12">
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

        <section className="mx-auto max-w-6xl px-5 pt-10 pb-2 sm:px-8">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#FEC868]">
            iOS &amp; Android Companion
          </p>
          <h1
            className="rg-title mt-3 font-medium tracking-tight text-white"
            style={{ fontSize: "clamp(2rem, 3.8vw, 3rem)", lineHeight: 1.08 }}
          >
            Your garage, tuned for one thumb.
          </h1>
          <p className="mt-3 max-w-xl text-[14.5px] leading-relaxed text-[#E9EEDB]">
            Same live account, vehicles, documents, and reminder preferences synced automatically
            between the web app and your phone.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link href="/garage">
              <Button className="h-9.5 rounded-md bg-[#FEC868] px-5 text-[13px] font-medium text-[#473C33] shadow-none hover:bg-[#fbd180] cursor-pointer">
                Open web garage
                <ArrowRight className="ml-1.5 size-3.5" strokeWidth={1.5} />
              </Button>
            </Link>
            <span className="inline-flex items-center gap-2 rounded-md border border-white/35 bg-white/10 px-3.5 py-2 text-[12px] text-[#E9EEDB]">
              <Smartphone className="size-3.5" strokeWidth={1.5} />
              iOS &amp; Android synced with pocketgarage.club
            </span>
          </div>
        </section>
      </div>

      {/* Rising Warm Linen Beige Sheet */}
      <main className="pg-top-sheet relative -mt-6 flex-1">
        <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-12">
          <div className="grid gap-12 lg:grid-cols-12">
            {/* Left: Feature workflow */}
            <div className="lg:col-span-7">
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#55692A]">
                How the app works
              </p>
              <div className="mt-5 divide-y divide-border border-y border-border">
                {features.map((f) => {
                  const IconComp = f.icon;
                  const tileBg =
                    f.tone === "honey"
                      ? "bg-[#FEC868] text-[#473C33]"
                      : f.tone === "apricot"
                        ? "bg-[#FDA769] text-[#473C33]"
                        : "bg-[#EDF1E1] border border-[#CFD9B5] text-[#55692A]";
                  return (
                    <div key={f.num} className="flex items-start gap-4 py-5">
                      <div className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-md ${tileBg}`}>
                        <IconComp className="size-4" strokeWidth={1.4} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2.5">
                          <span className="pg-num text-[10.5px] text-[#8B7E6F]">{f.num}</span>
                          <h2 className="text-[15px] font-medium text-foreground">{f.title}</h2>
                        </div>
                        <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                          {f.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Live synced account summary */}
            <div className="lg:col-span-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#55692A]">
                {user ? "Synced with your phone" : "Included on mobile"}
              </p>

              {user ? (
                <div className="mt-5 rounded-xl border border-border bg-[#F1ECE2]/45 p-5">
                  <div className="flex items-center justify-between border-b border-border pb-4">
                    <div>
                      <div className="text-[14px] font-medium text-foreground">{user.name}</div>
                      <div className="font-mono text-[11px] text-muted-foreground">{user.email}</div>
                    </div>
                    <span className="rounded bg-[#EDF1E1] border border-[#CFD9B5] px-2 py-0.5 font-mono text-[10px] text-[#55692A]">
                      Synced
                    </span>
                  </div>

                  <div className="grid grid-cols-2 divide-x divide-border border-b border-border py-4">
                    <div>
                      <div className="font-mono text-[9px] uppercase tracking-[0.08em] text-[#8B7E6F]">
                        Vehicles
                      </div>
                      <div className="pg-num mt-0.5 text-xl font-medium text-foreground">
                        {vehicles.length}
                      </div>
                    </div>
                    <div className="pl-5">
                      <div className="font-mono text-[9px] uppercase tracking-[0.08em] text-[#8B7E6F]">
                        Due ≤30d
                      </div>
                      <div
                        className={`pg-num mt-0.5 text-xl font-medium ${
                          urgentCount > 0 ? "text-[#9B4E19]" : "text-[#55692A]"
                        }`}
                      >
                        {urgentCount}
                      </div>
                    </div>
                  </div>

                  {vehicles.length > 0 ? (
                    <div className="divide-y divide-border">
                      {vehicles.slice(0, 4).map((v) => {
                        const isBike = /(bike|enfield|gt\s*650|duke|ktm|scooter|activa|ather|indie|river)/.test(
                          `${v.model} ${v.nickname}`.toLowerCase(),
                        );
                        return (
                          <Link
                            key={v.id}
                            href={`/garage?vehicle=${v.id}`}
                            className="flex items-center justify-between py-3 transition-opacity hover:opacity-75"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="grid size-8 shrink-0 place-items-center rounded-md bg-[#EDF1E1] border border-[#CFD9B5] text-[#55692A]">
                                {isBike ? (
                                  <Bike className="size-4" strokeWidth={1.35} />
                                ) : (
                                  <Car className="size-4" strokeWidth={1.35} />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="truncate text-[13px] font-medium text-foreground">
                                  {v.nickname}
                                </div>
                                <div className="pg-num text-[10.5px] text-muted-foreground">
                                  {km(v.odoKm)}
                                </div>
                              </div>
                            </div>
                            <span className="text-[11.5px] text-[#55692A]">View →</span>
                          </Link>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="pt-4 text-[13px] text-muted-foreground">
                      Add your first vehicle in the web garage and it appears on your phone immediately.
                    </p>
                  )}
                </div>
              ) : (
                <div className="mt-5 rounded-xl border border-border bg-[#F1ECE2]/45 p-6">
                  <div className="space-y-3.5 text-[13px] text-muted-foreground">
                    <div className="flex items-center gap-3 text-foreground">
                      <ShieldCheck className="size-4 shrink-0 text-[#55692A]" strokeWidth={1.5} />
                      <span>Sign in with Apple or Google</span>
                    </div>
                    <div className="flex items-center gap-3 text-foreground">
                      <Fuel className="size-4 shrink-0 text-[#55692A]" strokeWidth={1.5} />
                      <span>Fuel &amp; EV efficiency charts</span>
                    </div>
                    <div className="flex items-center gap-3 text-foreground">
                      <FileText className="size-4 shrink-0 text-[#55692A]" strokeWidth={1.5} />
                      <span>Offline-ready policy &amp; PUC archive</span>
                    </div>
                    <div className="flex items-center gap-3 text-foreground">
                      <ScanLine className="size-4 shrink-0 text-[#55692A]" strokeWidth={1.5} />
                      <span>Camera receipt scanning</span>
                    </div>
                  </div>
                  <a href="/api/auth/google" className="mt-6 block">
                    <Button className="h-9.5 w-full rounded-md bg-[#FEC868] text-[13px] font-medium text-[#473C33] shadow-none hover:bg-[#fbd180] cursor-pointer">
                      Sign in to sync your garage
                    </Button>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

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
            <Link href="/privacy" className="transition-colors hover:text-foreground">
              Privacy
            </Link>
            <Link href="/terms" className="transition-colors hover:text-foreground">
              Terms
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
