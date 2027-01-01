import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, KeyRound, ShieldCheck } from "lucide-react";
import type { Vehicle } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";

interface PendingBillHint {
  id: string;
  workshop: string;
  city: string;
  date: string;
}

interface PendingBillsResponse {
  count: number;
  bills: PendingBillHint[];
}

export function PendingBillsBanner({ vehicle }: { vehicle: Vehicle }) {
  const queryClient = useQueryClient();
  const [activeBill, setActiveBill] = useState<PendingBillHint | null>(null);
  const [invoiceInput, setInvoiceInput] = useState("");

  const hasPlate = Boolean(vehicle.registrationKey || vehicle.registrationNumber?.trim());

  const { data } = useQuery<PendingBillsResponse>({
    queryKey: ["pendingBills", vehicle.id, vehicle.registrationNumber ?? ""],
    enabled: hasPlate,
    queryFn: async () => {
      const res = await fetch(`/api/vehicles/${vehicle.id}/pending-bills`, {
        credentials: "include",
      });
      if (!res.ok) return { count: 0, bills: [] };
      return res.json();
    },
  });

  const claimMutation = useMutation({
    mutationFn: async () => {
      if (!activeBill) throw new Error("No bill selected");
      const res = await fetch(
        `/api/vehicles/${vehicle.id}/pending-bills/${activeBill.id}/claim`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ invoiceNumber: invoiceInput.trim() }),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Could not claim bill");
      return body as { workshop: string };
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["pendingBills", vehicle.id] });
      queryClient.invalidateQueries({ queryKey: ["serviceRecords", vehicle.id] });
      queryClient.invalidateQueries({ queryKey: ["services", vehicle.id] });
      queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      setActiveBill(null);
      setInvoiceInput("");
      toast({
        title: "Verified bill added!",
        description: `Saved from ${res.workshop} into ${vehicle.nickname}.`,
      });
    },
    onError: (err: Error) => {
      toast({ title: "Could not verify bill", description: err.message, variant: "destructive" });
    },
  });

  if (!data || data.count === 0) return null;

  return (
    <>
      <div className="mt-5 rounded-xl border border-[#EFCBA9] bg-[#FAECE0]/75 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#FEC868] text-[#473C33]">
            <Bell className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-[#473C33]">
              {data.count} service {data.count === 1 ? "bill" : "bills"} awaiting claim for{" "}
              <span className="font-mono">{vehicle.registrationNumber}</span>
            </p>
            <p className="text-[11px] text-[#9B4E19]">
              From {data.bills[0].workshop} ({data.bills[0].date}) · Verify with your Invoice # to unlock details &amp; PDF.
            </p>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => {
            setActiveBill(data.bills[0]);
            setInvoiceInput("");
          }}
          className="h-8 bg-[#5F7536] text-white hover:bg-[#51652d] text-[12px] shrink-0"
        >
          <KeyRound className="size-3.5" />
          Claim with Invoice #
        </Button>
      </div>

      <Dialog open={Boolean(activeBill)} onOpenChange={(open) => !open && setActiveBill(null)}>
        <DialogContent className="max-w-md bg-[#FAF7F2] border-[#E4DDD0]">
          <DialogHeader>
            <DialogTitle className="rg-title text-[17px] text-[#473C33] flex items-center gap-2">
              <ShieldCheck className="size-4 text-[#5F7536]" />
              Verify &amp; claim service bill
            </DialogTitle>
            <DialogDescription className="text-[12px] text-[#695C50]">
              {activeBill?.workshop} · {activeBill?.date} · {vehicle.registrationNumber}
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              claimMutation.mutate();
            }}
            className="space-y-4"
          >
            <p className="text-[12px] text-[#695C50]">
              For your privacy, bill items, amount, and PDF stay hidden until you confirm the exact Invoice # from your receipt.
            </p>
            <div>
              <Label htmlFor="garage-claim-invoice" className="text-[12px] text-[#473C33]">
                Invoice number *
              </Label>
              <Input
                id="garage-claim-invoice"
                required
                value={invoiceInput}
                onChange={(e) => setInvoiceInput(e.target.value.toUpperCase())}
                placeholder="e.g. TW-27-1234"
                className="mt-1 h-10 bg-white border-[#D2C9B8] font-mono text-[13px]"
              />
            </div>
            <Button
              type="submit"
              disabled={claimMutation.isPending}
              className="w-full h-10 bg-[#FEC868] text-[#473C33] hover:bg-[#f5bd58] font-medium"
            >
              {claimMutation.isPending ? "Verifying…" : `Unlock & Save to ${vehicle.nickname}`}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
