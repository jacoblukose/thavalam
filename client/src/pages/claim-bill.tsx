import { useState } from "react";
import { Link, useRoute } from "wouter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  CheckCircle2,
  FileText,
  Lock,
  Repeat,
  ShieldCheck,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { fetchCurrentUser, fetchVehicles } from "@/lib/api";
import { formatInr, normalizePlate } from "@/lib/partner-demo-data";

interface PublicClaimPreview {
  claimToken: string;
  workshop: string;
  category: string;
  city: string;
  verified: boolean;
  vehicleModel: string;
  registrationNumber: string;
  title: string;
  date: string;
  odometerKm: number;
  amount: number;
  items: string[];
  resetsInterval: boolean;
  invoiceNumber: string;
  nextVisitHook: string | null;
  hasAttachment: boolean;
  claimStatus: "unclaimed" | "claimed";
}

export default function ClaimBillPage() {
  const [, params] = useRoute("/claim/:token");
  const token = params?.token ?? "";
  const queryClient = useQueryClient();

  const { data: user } = useQuery({
    queryKey: ["currentUser"],
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const { data: myVehicles = [] } = useQuery({
    queryKey: ["vehicles"],
    queryFn: fetchVehicles,
    enabled: Boolean(user),
    retry: false,
  });

  const { data: bill, isLoading, error } = useQuery<PublicClaimPreview>({
    queryKey: ["publicClaim", token],
    enabled: Boolean(token),
    retry: false,
    queryFn: async () => {
      const res = await fetch(`/api/claims/${encodeURIComponent(token)}`);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Bill not found");
      return body as PublicClaimPreview;
    },
  });

  const [plateInput, setPlateInput] = useState("");
  const [invoiceInput, setInvoiceInput] = useState("");
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>("auto");
  const [claimedVehicleId, setClaimedVehicleId] = useState<string | null>(null);

  const claimMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/claims/${encodeURIComponent(token)}/claim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          registrationNumber: plateInput.trim(),
          invoiceNumber: invoiceInput.trim() || undefined,
          vehicleId: selectedVehicleId !== "auto" ? selectedVehicleId : undefined,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Could not claim bill");
      return body as { vehicleId: string; vehicleCreated: boolean; workshop: string };
    },
    onSuccess: (data) => {
      setClaimedVehicleId(data.vehicleId);
      queryClient.invalidateQueries({ queryKey: ["publicClaim", token] });
      queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      toast({
        title: data.vehicleCreated ? "Vehicle registered & bill saved!" : "Verified bill added!",
        description: `Saved securely from ${data.workshop} into your Pocket Garage.`,
      });
    },
    onError: (err: Error) => {
      toast({ title: "Claim failed", description: err.message, variant: "destructive" });
    },
  });

  return (
    <div className="min-h-screen bg-[#F9F6F0] text-[#473C33]">
      <SiteHeader />

      <main className="mx-auto max-w-xl px-4 py-10 sm:px-6 space-y-5">
        {isLoading && (
          <div className="rounded-2xl border border-[#E4DDD0] bg-white p-8 text-center text-[13px] text-[#695C50]">
            Loading verified service bill…
          </div>
        )}

        {!isLoading && error && (
          <div className="rounded-2xl border border-[#EFCBA9] bg-[#FAECE0] p-6 text-center space-y-3">
            <h1 className="rg-title text-[20px] text-[#473C33]">Bill link unavailable</h1>
            <p className="text-[13px] text-[#695C50]">
              {(error as Error).message}
            </p>
            <Link href="/">
              <Button className="bg-[#5F7536] text-white hover:bg-[#51652d]">
                Back to Pocket Garage
              </Button>
            </Link>
          </div>
        )}

        {bill && (
          <>
            {/* Share-safe bill card summary */}
            <article className="overflow-hidden rounded-2xl border border-[#E4DDD0] bg-white">
              <div className="bg-[#5F7536] px-5 py-5 text-white space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/15 px-2.5 py-0.5 text-[11px] font-medium">
                    <BadgeCheck className="size-3.5" />
                    {bill.verified ? "Verified Partner" : "Partner Receipt"}
                  </span>
                  <span className="font-mono text-[11px] text-[#E9EEDB]">
                    {bill.invoiceNumber}
                  </span>
                </div>
                <h1 className="rg-title text-[22px]">{bill.workshop}</h1>
                <p className="text-[12px] text-[#E9EEDB]">
                  {bill.city ? `${bill.city} · ` : ""}
                  {bill.date}
                </p>
              </div>

              <div className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4DDD0] bg-[#F9F6F0] px-4 py-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.06em] text-[#695C50]">Vehicle</p>
                    <p className="text-[14px] font-medium text-[#473C33]">{bill.vehicleModel}</p>
                  </div>
                  <span className="pg-plate">{bill.registrationNumber}</span>
                </div>

                <div>
                  <h2 className="text-[16px] font-medium text-[#473C33]">{bill.title}</h2>
                  <p className="mt-1 text-[12px] text-[#695C50] pg-num">
                    {bill.odometerKm.toLocaleString("en-IN")} km ·{" "}
                    {bill.resetsInterval ? "Resets service interval" : "History record only"}
                  </p>
                </div>

                {bill.items.length > 0 && (
                  <ul className="space-y-1.5 border-t border-b border-[#E4DDD0] py-3 text-[13px]">
                    {bill.items.map((item, idx) => (
                      <li key={idx} className="flex items-center gap-2 text-[#473C33]">
                        <span className="size-1.5 rounded-full bg-[#5F7536] shrink-0" />
                        {item}
                      </li>
                    ))}
                  </ul>
                )}

                <div className="flex items-center justify-between rounded-xl bg-[#FEC868] px-4 py-3.5 text-[#473C33]">
                  <span className="text-[13px] font-medium">Total Paid (incl. GST)</span>
                  <span className="pg-num text-[22px] font-semibold">
                    {formatInr(bill.amount)}
                  </span>
                </div>

                {bill.nextVisitHook && (
                  <div className="flex items-center gap-2 rounded-lg border border-[#CFD9B5] bg-[#EDF1E1]/70 px-3 py-2 text-[12px] text-[#55692A]">
                    <Repeat className="size-3.5 shrink-0" />
                    <span>Next visit: {bill.nextVisitHook}</span>
                  </div>
                )}

                {bill.hasAttachment && (
                  <p className="flex items-center gap-1.5 text-[11px] text-[#695C50]">
                    <FileText className="size-3.5 text-[#5F7536]" />
                    Full invoice PDF/photo included — unlocks once claimed.
                  </p>
                )}
              </div>
            </article>

            {/* Claim section */}
            {claimedVehicleId ? (
              <div className="rounded-2xl border border-[#5F7536] bg-[#EDF1E1] p-5 text-center space-y-3">
                <CheckCircle2 className="mx-auto size-8 text-[#5F7536]" />
                <h2 className="rg-title text-[19px] text-[#473C33]">Saved to your garage!</h2>
                <p className="text-[13px] text-[#55692A]">
                  Your verified bill and reminders are now live inside Pocket Garage.
                </p>
                <Link href="/garage">
                  <Button className="bg-[#5F7536] text-white hover:bg-[#51652d]">
                    Open My Garage
                  </Button>
                </Link>
              </div>
            ) : bill.claimStatus === "claimed" ? (
              <div className="rounded-2xl border border-[#E4DDD0] bg-white p-5 text-center space-y-2">
                <p className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#55692A]">
                  <CheckCircle2 className="size-4" /> This bill has already been claimed.
                </p>
                <div>
                  <Link href="/garage">
                    <Button variant="outline" size="sm" className="mt-2 border-[#D2C9B8]">
                      Open Garage
                    </Button>
                  </Link>
                </div>
              </div>
            ) : !user ? (
              <div className="rounded-2xl border border-[#E4DDD0] bg-white p-5 space-y-3 text-center">
                <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#55692A]">
                  <Lock className="size-3.5" /> Private to the vehicle owner
                </p>
                <h2 className="rg-title text-[18px] text-[#473C33]">
                  Sign in to save this bill forever
                </h2>
                <p className="text-[12px] text-[#695C50]">
                  Sign in with Google, confirm your vehicle registration number, and unlock the full PDF &amp; service reminders.
                </p>
                <a href={`/api/auth/google?returnTo=${encodeURIComponent(`/claim/${bill.claimToken}`)}`}>
                  <Button className="w-full h-10 bg-[#FEC868] text-[#473C33] hover:bg-[#f5bd58] font-medium">
                    Sign in with Google &amp; Claim Bill
                  </Button>
                </a>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  claimMutation.mutate();
                }}
                className="rounded-2xl border border-[#E4DDD0] bg-white p-5 space-y-4"
              >
                <div>
                  <h2 className="rg-title text-[17px] text-[#473C33] flex items-center gap-1.5">
                    <ShieldCheck className="size-4 text-[#5F7536]" />
                    Confirm vehicle to claim bill
                  </h2>
                  <p className="text-[12px] text-[#695C50] mt-0.5">
                    Signed in as <span className="font-medium text-[#473C33]">{user.email}</span>.
                  </p>
                </div>

                <div>
                  <Label htmlFor="claim-plate-real" className="text-[12px] text-[#695C50]">
                    Vehicle registration number *
                  </Label>
                  <Input
                    id="claim-plate-real"
                    required
                    value={plateInput}
                    onChange={(e) => setPlateInput(e.target.value.toUpperCase())}
                    placeholder={bill.registrationNumber}
                    className="mt-1 h-10 border-[#D2C9B8] font-mono text-[13px]"
                  />
                  <p className="mt-1 text-[10px] text-[#695C50]">
                    Normalized: <span className="font-mono text-[#473C33]">{normalizePlate(plateInput) || "—"}</span>
                  </p>
                </div>

                {myVehicles.length > 0 && (
                  <div>
                    <Label className="text-[12px] text-[#695C50]">
                      Attach to vehicle (optional)
                    </Label>
                    <Select value={selectedVehicleId} onValueChange={setSelectedVehicleId}>
                      <SelectTrigger className="mt-1 h-9 border-[#D2C9B8] bg-white text-[12px]">
                        <SelectValue placeholder="Auto-match by plate or add new" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="auto">Auto-match by plate or add new</SelectItem>
                        {myVehicles.map((v) => (
                          <SelectItem key={v.id} value={v.id}>
                            {v.nickname} · {v.model}
                            {v.registrationNumber ? ` (${v.registrationNumber})` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div>
                  <Label htmlFor="claim-inv-real" className="text-[12px] text-[#695C50]">
                    Invoice # check (optional extra verification)
                  </Label>
                  <Input
                    id="claim-inv-real"
                    value={invoiceInput}
                    onChange={(e) => setInvoiceInput(e.target.value)}
                    placeholder={bill.invoiceNumber}
                    className="mt-1 h-9 border-[#D2C9B8] font-mono text-[12px]"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={claimMutation.isPending}
                  className="w-full h-10 bg-[#5F7536] text-white hover:bg-[#51652d] font-medium"
                >
                  {claimMutation.isPending ? "Saving to your garage…" : "Verify & Save to My Garage"}
                </Button>
              </form>
            )}
          </>
        )}
      </main>
    </div>
  );
}
