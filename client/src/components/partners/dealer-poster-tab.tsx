import { useEffect, useState } from "react";
import { Download, Printer, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import {
  downloadDealerPosterPng,
  renderDealerPosterCanvas,
  slugifyDealerRef,
  type DealerPosterInput,
} from "@/lib/dealer-poster";

const POSTER_PRESETS: { id: string; label: string; input: DealerPosterInput }[] = [
  {
    id: "service-desk",
    label: "Multi-Brand / Service Desk",
    input: {
      dealerName: "Service Billing Counter",
      refSlug: "service-desk",
      headline: "Keep every bill & renewal in one place",
      subline: "Snap today's receipt in 5 seconds — no paper clutter, no missed renewals.",
      ctaLabel: "Scan to save your bill",
      illustrationPath: "/illustrations/mobile-receipt.jpg",
    },
  },
  {
    id: "bike-showroom",
    label: "Bike Dealership Lounge",
    input: {
      dealerName: "XYZ Motors Service Lounge",
      refSlug: "xyz-motors",
      headline: "Never lose a bike service bill again",
      subline: "Track service logs, insurance, PUC & rides in your private pocket glovebox.",
      ctaLabel: "Scan at pickup",
      illustrationPath: "/illustrations/partner-handoff.jpg",
    },
  },
  {
    id: "detailing-studio",
    label: "Detailing / PPF Studio",
    input: {
      dealerName: "GlossLab Detailing Studio",
      refSlug: "glosslab",
      headline: "Protect your car's care history",
      subline: "Save coating bills, warranty dates & maintenance reminders in one clean vault.",
      ctaLabel: "Scan to save warranty",
      illustrationPath: "/illustrations/feature-docs.jpg",
    },
  },
];

export function DealerPosterPanel() {
  const [posterInput, setPosterInput] = useState<DealerPosterInput>(POSTER_PRESETS[0].input);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setRendering(true);
    const t = window.setTimeout(async () => {
      try {
        const canvas = await renderDealerPosterCanvas(posterInput);
        if (!cancelled) {
          setPreviewUrl(canvas.toDataURL("image/png"));
        }
      } catch {
        if (!cancelled) setPreviewUrl(null);
      } finally {
        if (!cancelled) setRendering(false);
      }
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [posterInput]);

  async function handleDownload() {
    try {
      const filename = await downloadDealerPosterPng(posterInput);
      toast({
        title: "Printable A4 poster downloaded",
        description: `${filename} (1240×1754 PNG, ready to print or share).`,
      });
    } catch {
      toast({ title: "Could not export poster PNG", variant: "destructive" });
    }
  }

  function handlePrint() {
    if (!previewUrl) return;
    const win = window.open("", "_blank", "noopener,noreferrer");
    if (!win) {
      toast({
        title: "Popup blocked",
        description: "Use Download PNG and print directly from Preview.",
      });
      return;
    }
    win.document.write(
      `<!doctype html><html><head><title>Pocket Garage Counter Poster</title><style>body{margin:0;display:flex;justify-content:center;align-items:center;background:#fff;}img{max-width:100vw;max-height:100vh;height:auto;}@media print{img{width:100%;height:auto;}}</style></head><body><img src="${previewUrl}" onload="window.print()" /></body></html>`,
    );
    win.document.close();
  }

  const ref = slugifyDealerRef(posterInput.refSlug || posterInput.dealerName) || "service-desk";

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#CFD9B5] bg-[#EDF1E1]/70 p-3 text-[12px] text-[#55692A] flex items-start gap-2">
        <ShieldCheck className="size-4 shrink-0 mt-0.5" />
        <div>
          <strong>100% OEM-safe signage:</strong> Zero Royal Enfield / Honda / Toyota logos, zero DMS access, and clear <em>&ldquo;Independent app&rdquo;</em> wording. Customers snap their own bill copy directly into their private account.
        </div>
      </div>

      {/* Preset buttons */}
      <div className="flex flex-wrap gap-1.5">
        {POSTER_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPosterInput(p.input)}
            className={`rounded-full border px-3 py-1 text-[11px] transition-colors cursor-pointer ${
              posterInput.refSlug === p.input.refSlug &&
              posterInput.headline === p.input.headline
                ? "border-[#5F7536] bg-[#5F7536] text-white font-medium"
                : "border-[#D2C9B8] bg-[#F9F6F0] text-[#473C33] hover:bg-[#EDF1E1]"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Quick customization fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-[#E4DDD0] bg-[#F9F6F0] p-3.5">
        <div>
          <Label htmlFor="poster-dealer" className="text-[11px] text-[#695C50]">
            Dealership / counter name
          </Label>
          <Input
            id="poster-dealer"
            value={posterInput.dealerName}
            onChange={(e) =>
              setPosterInput((prev) => ({
                ...prev,
                dealerName: e.target.value,
                refSlug: slugifyDealerRef(e.target.value),
              }))
            }
            placeholder="e.g., XYZ Motors Indiranagar"
            className="mt-1 h-8 bg-white border-[#D2C9B8] text-[12px]"
          />
        </div>
        <div>
          <Label htmlFor="poster-ref" className="text-[11px] text-[#695C50]">
            Tracking ref slug
          </Label>
          <Input
            id="poster-ref"
            value={posterInput.refSlug}
            onChange={(e) =>
              setPosterInput((prev) => ({ ...prev, refSlug: e.target.value }))
            }
            placeholder="xyz-motors"
            className="mt-1 h-8 bg-white border-[#D2C9B8] font-mono text-[12px]"
          />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="poster-headline" className="text-[11px] text-[#695C50]">
            Poster headline
          </Label>
          <Input
            id="poster-headline"
            value={posterInput.headline}
            onChange={(e) =>
              setPosterInput((prev) => ({ ...prev, headline: e.target.value }))
            }
            className="mt-1 h-8 bg-white border-[#D2C9B8] text-[12px]"
          />
        </div>
        <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#695C50]">
          <span>
            QR destination:{" "}
            <span className="font-mono text-[#473C33]">pocketgarage.club/?ref={ref}</span>
          </span>
          <span className="text-[10px] text-[#9B4E19]">
            Preview QR pattern — swap in live QR SVG before mass printing
          </span>
        </div>
      </div>

      {/* Live A4 poster preview */}
      <div className="rounded-2xl border border-[#E4DDD0] bg-[#E4DDD0]/40 p-3 sm:p-5">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={`Printable A4 dealership poster for ${posterInput.dealerName}`}
            className="mx-auto max-h-[640px] w-auto rounded-lg shadow-sm border border-[#D2C9B8]"
          />
        ) : (
          <div className="flex h-80 items-center justify-center text-[13px] text-[#695C50]">
            {rendering ? "Rendering A4 poster…" : "Poster preview unavailable"}
          </div>
        )}
      </div>

      {/* Export actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <Button
          type="button"
          onClick={handleDownload}
          className="h-10 bg-[#FEC868] text-[#473C33] hover:bg-[#f5bd58] font-medium text-[13px]"
        >
          <Download className="size-4" />
          Download Printable A4 PNG
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={handlePrint}
          className="h-10 border-[#5F7536] bg-white text-[#55692A] hover:bg-[#EDF1E1] font-medium text-[13px]"
        >
          <Printer className="size-4" />
          Print Counter Poster
        </Button>
      </div>
    </div>
  );
}
