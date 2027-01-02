import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  Lock,
  MessageCircle,
  ShieldCheck,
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
  billCardToPngFile,
  buildWhatsAppShareText,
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
  const [copiedMsg, setCopiedMsg] = useState(false);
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

  function handleCopyMessage() {
    if (!cardInput) return;
    navigator.clipboard?.writeText(buildWhatsAppShareText(cardInput, claimUrl));
    setCopiedMsg(true);
    toast({ title: "WhatsApp message copied" });
    window.setTimeout(() => setCopiedMsg(false), 2000);
  }

  async function handleWhatsAppShare() {
    if (!cardInput) return;
    const text = buildWhatsAppShareText(cardInput, claimUrl);
    const isTouchMobile =
      typeof navigator !== "undefined" &&
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    // 1. Mobile devices: open native share sheet WITH the PNG card image attached.
    if (
      isTouchMobile &&
      typeof navigator.canShare === "function" &&
      typeof navigator.share === "function"
    ) {
      try {
        const pngFile = await billCardToPngFile(cardInput);
        if (navigator.canShare({ files: [pngFile] })) {
          await navigator.share({ files: [pngFile], text });
          return;
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
      }
    }

    // 2. Desktop web: open wa.me SYNCHRONOUSLY inside the click gesture so browsers
    //    never block it as a popup, while copying the PNG card to clipboard alongside.
    window.open(buildWhatsAppShareUrl(cardInput, claimUrl), "_blank", "noopener,noreferrer");

    let imageCopied = false;
    try {
      imageCopied = await copyBillCardPng(cardInput);
    } catch {
      imageCopied = false;
    }

    toast({
      title: imageCopied ? "WhatsApp opened — card image copied!" : "WhatsApp opened (text only)",
      description: imageCopied
        ? "Press Cmd+V / Ctrl+V in the WhatsApp chat to paste the bill card image."
        : "WhatsApp links can't auto-attach images. Click Download PNG and attach the card in chat.",
    });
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
            <Button
              type="button"
              onClick={handleWhatsAppShare}
              className="h-9 bg-[#5F7536] px-3 text-[12px] font-medium text-white hover:bg-[#51652d] cursor-pointer"
            >
              <MessageCircle className="size-3.5" />
              WhatsApp Share
            </Button>
          </div>
          <div className="rounded-xl border border-[#E4DDD0] bg-white p-3.5 space-y-3">
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#55692A]">
                How to send on WhatsApp
              </p>
              <ol className="space-y-1 text-[12px] leading-relaxed text-[#695C50]">
                <li>
                  <strong className="text-[#473C33]">1.</strong> Click{" "}
                  <strong className="text-[#473C33]">Copy Image</strong> (or{" "}
                  <strong className="text-[#473C33]">Download PNG</strong>) to grab the bill card.
                </li>
                <li>
                  <strong className="text-[#473C33]">2.</strong> Copy the message below, or click{" "}
                  <strong className="text-[#473C33]">WhatsApp Share</strong> to open the chat with the text pre-filled.
                </li>
                <li>
                  <strong className="text-[#473C33]">3.</strong> Paste or attach the bill card image alongside the message and hit Send.{" "}
                  <span className="text-[11px]">(WhatsApp links can&apos;t attach images automatically on web.)</span>
                </li>
              </ol>
            </div>

            <div className="rounded-lg border border-[#E4DDD0] bg-[#F9F6F0] p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[#473C33]">
                  WhatsApp message preview
                </span>
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="inline-flex items-center gap-1 rounded border border-[#D2C9B8] bg-white px-2 py-0.5 text-[10px] font-medium text-[#473C33] hover:bg-[#EDF1E1] cursor-pointer"
                >
                  {copiedMsg ? <Check className="size-3 text-[#5F7536]" /> : <Copy className="size-3" />}
                  {copiedMsg ? "Copied!" : "Copy Message"}
                </button>
              </div>
              <pre className="whitespace-pre-wrap break-words font-sans text-[11px] leading-relaxed text-[#473C33] bg-white rounded-md border border-[#E4DDD0] px-2.5 py-2">
                {buildWhatsAppShareText(cardInput, claimUrl)}
              </pre>
            </div>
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
            <div className="flex items-start gap-2 pt-0.5 text-[11px] leading-relaxed text-[#695C50]">
              <ShieldCheck className="size-3.5 shrink-0 mt-0.5 text-[#5F7536]" />
              <div className="space-y-2 min-w-0">
                <p>
                  To view the full PDF and save it forever, the customer signs in and verifies either the vehicle plate or invoice number below.
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[#CFD9B5] bg-white px-2 py-0.5 text-[11px] text-[#695C50]">
                    Plate:
                    <span className="font-mono font-medium text-[#473C33]">
                      {cardInput.regNumber.toUpperCase()}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[#CFD9B5] bg-white px-2 py-0.5 text-[11px] text-[#695C50]">
                    Invoice:
                    <span className="font-mono font-medium text-[#473C33]">
                      {cardInput.invoiceNumber}
                    </span>
                  </span>
                </div>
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
