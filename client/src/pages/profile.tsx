import { useState } from "react";
import { Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, Download, Loader2, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationBell } from "@/components/notification-bell";
import { UserMenu } from "@/components/user-menu";
import { useToast } from "@/hooks/use-toast";
import { fetchCurrentUser, updateProfile, downloadUserData, deleteAccount } from "@/lib/api";

const currencies = [
  { value: "INR", label: "Indian Rupee (₹)" },
  { value: "USD", label: "US Dollar ($)" },
  { value: "EUR", label: "Euro (€)" },
  { value: "GBP", label: "British Pound (£)" },
  { value: "AED", label: "UAE Dirham (د.إ)" },
  { value: "AUD", label: "Australian Dollar (A$)" },
  { value: "CAD", label: "Canadian Dollar (C$)" },
  { value: "SGD", label: "Singapore Dollar (S$)" },
  { value: "JPY", label: "Japanese Yen (¥)" },
];

const timezones = [
  { value: "Asia/Kolkata", label: "India (IST)" },
  { value: "America/New_York", label: "Eastern (ET)" },
  { value: "America/Chicago", label: "Central (CT)" },
  { value: "America/Denver", label: "Mountain (MT)" },
  { value: "America/Los_Angeles", label: "Pacific (PT)" },
  { value: "Europe/London", label: "London (GMT/BST)" },
  { value: "Europe/Berlin", label: "Central Europe (CET)" },
  { value: "Asia/Dubai", label: "Dubai (GST)" },
  { value: "Asia/Singapore", label: "Singapore (SGT)" },
  { value: "Asia/Tokyo", label: "Japan (JST)" },
  { value: "Australia/Sydney", label: "Sydney (AEST)" },
  { value: "Pacific/Auckland", label: "New Zealand (NZST)" },
];

export default function Profile() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: user, isLoading } = useQuery({
    queryKey: ["currentUser"],
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const [currency, setCurrency] = useState<string | null>(null);
  const [timezone, setTimezone] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const effectiveCurrency = currency ?? user?.currency ?? "INR";
  const effectiveTimezone = timezone ?? user?.timezone ?? "Asia/Kolkata";

  const hasChanges =
    (currency !== null && currency !== user?.currency) ||
    (timezone !== null && timezone !== user?.timezone);

  const mutation = useMutation({
    mutationFn: updateProfile,
    onSuccess: (updated) => {
      queryClient.setQueryData(["currentUser"], updated);
      setCurrency(null);
      setTimezone(null);
      toast({ title: "Settings saved", description: "Your preferences have been updated." });
    },
    onError: () => {
      toast({ title: "Could not save settings", description: "Please try again.", variant: "destructive" });
    },
  });

  const handleSave = () => {
    const updates: { currency?: string; timezone?: string } = {};
    if (currency !== null && currency !== user?.currency) updates.currency = currency;
    if (timezone !== null && timezone !== user?.timezone) updates.timezone = timezone;
    mutation.mutate(updates);
  };

  const aliasInitials = user?.alias
    ? user.alias
        .split(" ")
        .map((w) => w[0])
        .join("")
        .toUpperCase()
    : "?";

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <div className="pg-sage-band pb-10">
        <header className="sticky top-0 z-40 border-b border-white/20 bg-[#5F7536]/95 backdrop-blur-md">
          <div className="mx-auto flex h-15 max-w-6xl items-center justify-between gap-8 px-5 sm:px-8">
            <Link href="/" className="flex items-center gap-2.5 text-white whitespace-nowrap shrink-0 cursor-pointer">
              <Logo className="size-5 text-white" />
              <span className="rg-title text-[15px] font-medium tracking-tight">Pocket Garage</span>
            </Link>

            <nav className="hidden md:flex items-center gap-7 text-[13px] font-normal text-[#E9EEDB]">
              <Link href="/" className="whitespace-nowrap shrink-0 transition-colors hover:text-white">
                Home
              </Link>
              <Link href="/garage" className="whitespace-nowrap shrink-0 transition-colors hover:text-white">
                Garage
              </Link>
              <Link href="/mobile" className="whitespace-nowrap shrink-0 transition-colors hover:text-white">
                Mobile app
              </Link>
              <Link href="/profile" className="relative py-4 text-white font-medium whitespace-nowrap shrink-0">
                Profile
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#FEC868]" />
              </Link>
            </nav>

            <div className="flex items-center gap-2.5 shrink-0">
              <div className="text-white [&_button]:text-white [&_button:hover]:bg-white/15">
                <NotificationBell />
              </div>
              <div className="text-white [&_button]:text-white">
                <UserMenu />
              </div>
            </div>
          </div>
        </header>

        <div className="mx-auto w-full max-w-2xl px-5 pt-7 pb-3 sm:px-8">
          <h1 className="rg-title text-3xl font-medium tracking-tight text-white">
            Profile &amp; settings
          </h1>
          <p className="mt-1.5 text-[13px] text-[#E9EEDB]">
            Manage your driver identity, display preferences, and personal data.
          </p>
        </div>
      </div>

      <main className="pg-top-sheet relative -mt-6 w-full flex-1 px-5 py-8 sm:px-8">
        <div className="mx-auto w-full max-w-2xl">
        <Link href="/garage">
          <Button variant="ghost" className="mb-5 -ml-2 gap-1.5 rounded-md text-[13px] text-muted-foreground hover:text-foreground cursor-pointer">
            <ChevronLeft className="size-4" strokeWidth={1.5} />
            Back to garage
          </Button>
        </Link>

        {isLoading ? (
          <div className="mt-12 flex items-center justify-center gap-2.5 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading profile...
          </div>
        ) : !user ? (
          <div className="mt-10 rounded-xl border border-border bg-background p-10 text-center">
            <p className="text-sm text-muted-foreground">Please sign in to view your profile.</p>
            <a href="/api/auth/google" className="mt-5 inline-block">
              <Button className="rounded-full bg-primary px-6 text-primary-foreground cursor-pointer">
                Sign in
              </Button>
            </a>
          </div>
        ) : (
          <div className="mt-8 space-y-6">
            {/* Identity */}
            <section className="rounded-xl border border-border bg-background p-6 sm:p-8">
              <div className="text-xs font-medium text-muted-foreground">Driver identity</div>

              <div className="mt-5 flex items-center gap-4">
                {user.picture ? (
                  <img
                    src={user.picture}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                    className="size-14 rounded-full border border-border object-cover"
                  />
                ) : (
                  <div className="grid size-14 place-items-center rounded-full bg-secondary text-lg font-semibold text-foreground">
                    {user.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="rg-title text-xl font-semibold text-foreground">{user.name}</div>
                  <div className="text-sm text-muted-foreground">{user.email}</div>
                </div>
              </div>

              <div className="mt-6 flex items-center gap-4 border-t border-border/70 pt-5">
                <div
                  className="grid size-11 shrink-0 place-items-center rounded-full text-sm font-semibold text-white"
                  style={{ backgroundColor: user.avatarColor ?? "#2A9D8F" }}
                >
                  {aliasInitials}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-foreground">
                    {user.alias ?? "Alias pending"}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Public alias shown instead of your real name.
                  </div>
                </div>
              </div>
            </section>

            {/* Preferences */}
            <section className="rounded-xl border border-border bg-background p-6 sm:p-8">
              <div className="text-xs font-medium text-muted-foreground">Preferences</div>

              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="currency">Currency</Label>
                  <Select value={effectiveCurrency} onValueChange={setCurrency}>
                    <SelectTrigger id="currency" className="h-11 rounded-xl border-border bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {currencies.map((c) => (
                        <SelectItem key={c.value} value={c.value}>
                          {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="timezone">Timezone</Label>
                  <Select value={effectiveTimezone} onValueChange={setTimezone}>
                    <SelectTrigger id="timezone" className="h-11 rounded-xl border-border bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {timezones.map((tz) => (
                        <SelectItem key={tz.value} value={tz.value}>
                          {tz.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {hasChanges && (
                <Button
                  className="mt-6 rounded-full bg-primary px-6 text-primary-foreground cursor-pointer"
                  onClick={handleSave}
                  disabled={mutation.isPending}
                >
                  {mutation.isPending ? (
                    <Loader2 className="mr-2 size-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 size-4" strokeWidth={1.75} />
                  )}
                  Save preferences
                </Button>
              )}
            </section>

            {/* Data & Privacy */}
            <section className="rounded-xl border border-border bg-background p-6 sm:p-8">
              <div className="text-xs font-medium text-muted-foreground">Data &amp; privacy</div>

              <div className="mt-5 divide-y divide-border/70">
                <div className="flex flex-col gap-3 pb-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="text-sm font-semibold text-foreground">Export your data</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      Download all vehicles, service logs, fuel entries, and notes as JSON.
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 shrink-0 rounded-full px-4 cursor-pointer"
                    onClick={async () => {
                      try {
                        await downloadUserData();
                        toast({ title: "Export ready", description: "Your data download has started." });
                      } catch {
                        toast({ title: "Export failed", description: "Please try again.", variant: "destructive" });
                      }
                    }}
                  >
                    <Download className="mr-2 size-3.5" strokeWidth={1.75} />
                    Download JSON
                  </Button>
                </div>

                <div className="flex flex-col gap-3 pt-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="text-sm font-semibold text-destructive">Delete account</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      Permanently remove your profile and every vehicle record.
                    </div>
                  </div>
                  {confirmDelete ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-9 rounded-full cursor-pointer"
                        onClick={() => setConfirmDelete(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        className="h-9 rounded-full px-4 cursor-pointer"
                        onClick={async () => {
                          try {
                            await deleteAccount();
                            window.location.href = "/";
                          } catch {
                            toast({ title: "Could not delete account", description: "Please try again.", variant: "destructive" });
                          }
                        }}
                      >
                        Confirm delete
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-9 shrink-0 rounded-full border-destructive/40 px-4 text-destructive hover:bg-destructive/10 hover:text-destructive cursor-pointer"
                      onClick={() => setConfirmDelete(true)}
                    >
                      <Trash2 className="mr-2 size-3.5" strokeWidth={1.75} />
                      Delete
                    </Button>
                  )}
                </div>
              </div>
            </section>
          </div>
        )}
        </div>
      </main>
    </div>
  );
}
