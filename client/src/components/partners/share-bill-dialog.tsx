import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  Lock,
  MessageCircle,
  Repeat,
  ShieldCheck,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import {
  buildWhatsAppShareUrl,
  copyBillCardPng,
  downloadBillCardPng,
  renderBillCardCanvas,
  type ShareBillCardInput,
} from "@/lib/share-bill-card";

interface ShareBillDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cardInput: ShareBillCardInput | null;
  alreadyClaimed?: boolean;
  nextVisitHook?: string;
  claimUrlOverride?: string;
  onTryClaimFlow?: () => void;
}

export function ShareBillDialog({
  open,
  onOpenChange,
  cardInput,
  alreadyClaimed = false,
  nextVisitHook,
  claimUrlOverride,
  onTryClaimFlow,
}: ShareBillDialogProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [copiedImg, setCopiedImg] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!open || !cardInput) {
      setPreviewUrl(null);
      return;
    }
    try {
      const canvas = renderBillCardCanvas(cardInput);
      setPreviewUrl(canvas.toDataURL("image/png"));
    } catch {
      setPreviewUrl(null);
    }
  }, [open, cardInput]);

  if (!cardInput) return null;

  const claimUrl =
    claimUrlOverride ||
    (cardInput.claimToken
      ? `https://pocketgarage.club/claim/${cardInput.claimToken}`
      : "https://pocketgarage.club/garage");

  async function handleDownload() {
    if (!cardInput) return;
    try {
      const filename = await downloadBillCardPng(cardInput);
      toast({ title: "Bill card PNG downloaded", description: filename });
    } catch {
      toast({ title: "Could not export PNG", variant: "destructive" });
    }
  }

  async function handleCopyImage() {
    if (!cardInput) return;
    try {
      const ok = await copyBillCardPng(cardInput);
      if (!ok) {
        toast({
          title: "Clipboard image copy not supported here",
          description: "Use Download PNG instead to paste into WhatsApp.",
        });
        return;
      }
      setCopiedImg(true);
      toast({ title: "Image copied", description: "Paste directly into WhatsApp or chat." });
      window.setTimeout(() => setCopiedImg(false), 2000);
    } catch {
      toast({
        title: "Copy blocked by browser",
        description: "Click Download PNG to save the image instead.",
      });
    }
  }

  function handleCopyLink() {
    navigator.clipboard?.writeText(claimUrl);
    setCopiedLink(true);
    toast({ title: "Private claim link copied" });
    window.setTimeout(() => setCopiedLink(false), 2000);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[92vh] overflow-y-auto bg-[#FAF7F2] border-[#E4DDD0]">
        <DialogHeader>
          <DialogTitle className="rg-title text-[17px] text-[#473C33]">
            Shareable Bill Card (WhatsApp / Screenshot)
          </DialogTitle>
          <DialogDescription className="text-[12px] text-[#695C50]">
            Clean PNG summary safe to send to any customer — even before they have a Pocket Garage account.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Actual canvas PNG preview */}
          <div className="overflow-hidden rounded-xl border border-[#E4DDD0] bg-[#F9F6F0] p-2">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={`Shareable bill card for ${cardInput.regNumber}`}
                className="mx-auto max-h-[420px] w-auto rounded-lg"
              />
            ) : (
              <div className="flex h-64 items-center justify-center text-[12px] text-[#695C50]">
                Rendering card preview…
              </div>
            )}
          </div>

          {/* Primary share actions */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <Button
              type="button"
              onClick={handleDownload}
              className="h-9 bg-[#FEC868] text-[#473C33] hover:bg-[#f5bd58] text-[12px] font-medium"
            >
              <Download className="size-3.5" />
              Download PNG
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleCopyImage}
              className="h-9 bg-white border-[#D2C9B8] text-[12px]"
            >
              {copiedImg ? <Check className="size-3.5 text-[#5F7536]" /> : <Copy className="size-3.5" />}
              {copiedImg ? "Copied!" : "Copy Image"}
            </Button>
            <a
              href={buildWhatsAppShareUrl(cardInput)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-[#5F7536] px-3 text-[12px] font-medium text-white hover:bg-[#51652d] transition-colors"
            >
              <MessageCircle className="size-3.5" />
              WhatsApp Share
            </a>
          </div>

          {/* Separate private claim link box */}
          <div className="rounded-xl border border-[#CFD9B5] bg-[#EDF1E1]/70 p-3 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#55692A]">
                <Lock className="size-3.5 shrink-0" />
                Private Claim Link (sent separately, never printed on image)
              </div>
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1 rounded border border-[#CFD9B5] bg-white px-2 py-0.5 text-[10px] font-medium text-[#55692A] hover:bg-[#F9F6F0] cursor-pointer"
              >
                {copiedLink ? <Check className="size-3" /> : <Copy className="size-3" />}
                {copiedLink ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="font-mono text-[11px] text-[#473C33] break-all bg-white/80 rounded-md px-2.5 py-1.5 border border-[#CFD9B5]">
              {claimUrl}
            </p>
            <p className="flex items-start gap-1.5 text-[11px] text-[#695C50]">
              <ShieldCheck className="size-3.5 shrink-0 mt-0.5 text-[#5F7536]" />
              To view the full PDF and save it forever, the customer signs in and verifies their vehicle plate (<span className="font-mono text-[#473C33]">{cardInput.regNumber.toUpperCase()}</span>) using this one-time link or the invoice number (<span className="font-mono text-[#473C33]">{cardInput.invoiceNumber}</span>).
            </p>
          </div>

          {/* Explicit Partner Payoff */}
          <div className="rounded-xl border border-[#E4DDD0] bg-white p-3 space-y-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#55692A]">
              Why {cardInput.workshop} wants the customer to claim this
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
              <div className="rounded-lg bg-[#F9F6F0] border border-[#E4DDD0] p-2">
                <p className="flex items-center gap-1 font-medium text-[#473C33]">
                  <Repeat className="size-3 text-[#5F7536]" /> Repeat alert
                </p>
                <p className="mt-0.5 text-[#695C50] leading-snug">
                  {nextVisitHook || "Next service reminder points straight back to your shop."}
                </p>
              </div>
              <div className="rounded-lg bg-[#F9F6F0] border border-[#E4DDD0] p-2">
                <p className="flex items-center gap-1 font-medium text-[#473C33]">
                  <Star className="size-3 text-[#9B4E19]" /> Google review
                </p>
                <p className="mt-0.5 text-[#695C50] leading-snug">
                  1-tap review prompt right after they claim &amp; love the card.
                </p>
              </div>
              <div className="rounded-lg bg-[#F9F6F0] border border-[#E4DDD0] p-2">
                <p className="flex items-center gap-1 font-medium text-[#473C33]">
                  <ShieldCheck className="size-3 text-[#5F7536]" /> Resale brand
                </p>
                <p className="mt-0.5 text-[#695C50] leading-snug">
                  Your shop stays stamped on the car — even for the next buyer.
                </p>
              </div>
            </div>
          </div>

          {onTryClaimFlow && !alreadyClaimed && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                onOpenChange(false);
                onTryClaimFlow();
              }}
              className="w-full h-10 border-[#5F7536] bg-white text-[#55692A] hover:bg-[#EDF1E1] font-medium text-[13px]"
            >
              Simulate customer tapping WhatsApp link
              <ArrowRight className="size-4" />
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
