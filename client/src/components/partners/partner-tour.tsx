import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Play,
  Sparkles,
  Store,
  User,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export interface TourStep {
  id: string;
  title: string;
  summary: string;
  partnerView: string;
  customerView: string;
  illustration: string;
  actionLabel?: string;
}

export const PARTNER_TOUR_STEPS: TourStep[] = [
  {
    id: "intro",
    title: "Two sides, one verified vehicle loop",
    summary:
      "Every service visit becomes a permanent verified record — without forcing customers to install an app before a shop can get value.",
    partnerView:
      "Start with your existing billing workflow: enter the plate, attach the bill, and arm a repeat-visit hook in ~20 seconds.",
    customerView:
      "Builds a tamper-evident service history for higher resale value, clean reminders, and zero manual bill typing.",
    illustration: "/illustrations/partner-handoff.jpg",
  },
  {
    id: "share-card",
    title: "Walk-in customer (no Pocket Garage account yet)",
    summary:
      "Shops can generate a clean, branded bill card PNG for any vehicle plate — ready to drop straight into WhatsApp.",
    partnerView:
      "Replaces faded thermal slips and messy PDFs. Your shop name + verified badge ride along on every forwarded screenshot.",
    customerView:
      "Views the clean summary image right inside WhatsApp with zero login. Owner phone, email, and address stay off the image.",
    illustration: "/illustrations/mobile-receipt.jpg",
    actionLabel: "Open Shareable Bill Card",
  },
  {
    id: "claim",
    title: "Sign in, verify plate & claim full PDF",
    summary:
      "To download the full itemized PDF and unlock reminders, the owner signs in and proves ownership of the number plate.",
    partnerView:
      "Prevents strangers from hijacking invoices off a forwarded screenshot using a one-time claim token or exact Invoice #.",
    customerView:
      "Enters their plate (format-insensitive: ka-05-ab-7788 = KA05AB7788). Walk-in cars register automatically in 1 tap.",
    illustration: "/illustrations/feature-docs.jpg",
    actionLabel: "Demo-claim the Creta bill",
  },
  {
    id: "roi",
    title: "The partner payoff: repeat revenue & reviews",
    summary:
      "The second a customer claims a bill, the partner captures real retention value — not just a stored PDF.",
    partnerView:
      "Watches Connected Cars, Armed Follow-ups, Google Review unlock, and Repeat Pipeline jump live in the Sent tab.",
    customerView:
      "Receives timed reminders (e.g., tyre recheck at 48,000 km) with 1-tap Book again & Rate shop actions.",
    illustration: "/illustrations/feature-service.jpg",
    actionLabel: "Jump to Sent & ROI",
  },
  {
    id: "reach-new",
    title: "Reach unknown customers (zero PII shared)",
    summary:
      "Brands acquire new bay footfall using anonymous vehicle-state cohorts — never by buying names, phone numbers, or plates.",
    partnerView:
      "Runs Idle-Bay Flash Drops, Service-Due Matches, Free Inspection Camps, or Apartment Group Drops to matching local cars.",
    customerView:
      "Sees 1 calm, relevant, dismissible perk matched to their exact car. Shop sees their identity only if they opt in.",
    illustration: "/illustrations/partner-reach.jpg",
    actionLabel: "Send sample anonymous offer",
  },
  {
    id: "oem-dms",
    title: "OEM & dealer scale via DMS webhook",
    summary:
      "Authorized Honda / Toyota dealers don't need staff using a web portal — one closed repair order triggers automatic sync.",
    partnerView:
      "Single signed POST /api/partners/v1/service-records webhook keeps post-warranty owners anchored to the dealer.",
    customerView:
      "Verified OEM bill arrives silently with a push alert; wash & detailing visits never reset the engine oil interval.",
    illustration: "/illustrations/hero-garage.jpg",
    actionLabel: "Simulate OEM DMS push",
  },
  {
    id: "trust",
    title: "Consent, privacy & resale trust controls",
    summary:
      "Owners stay in full control of who can push directly to their garage — answering legal, DPDP, and spam objections upfront.",
    partnerView:
      "Trusted dealers auto-sync silently; first-time shops land cleanly in a 1-tap Approve / Always Trust prompt.",
    customerView:
      "Toggles auto-accept per shop anytime and shows a masked-VIN Vehicle Pass QR at the counter when linking in person.",
    illustration: "/illustrations/mobile-alerts.jpg",
  },
];

interface PartnerTourCardProps {
  open: boolean;
  stepIndex: number;
  onStart: () => void;
  onClose: () => void;
  onGoToStep: (index: number) => void;
  onTriggerAction?: (stepId: string) => void;
}

export function PartnerTourBanner({
  open,
  stepIndex,
  onStart,
  onClose,
  onGoToStep,
  onTriggerAction,
}: PartnerTourCardProps) {
  if (!open) {
    return (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#CFD9B5] bg-white px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#EDF1E1] text-[#5F7536]">
            <Play className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-[#473C33]">
              Pitching a shop or OEM? Take the 7-step interactive tour
            </p>
            <p className="text-[11px] text-[#695C50]">
              Walks through every scenario live with Partner &amp; Customer explanations at each click.
            </p>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={onStart}
          className="h-8 bg-[#FEC868] text-[#473C33] hover:bg-[#f5bd58] font-medium text-[12px] shrink-0"
        >
          <Play className="size-3.5" />
          Start Guided Tour
        </Button>
      </div>
    );
  }

  const total = PARTNER_TOUR_STEPS.length;
  const step = PARTNER_TOUR_STEPS[stepIndex] ?? PARTNER_TOUR_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === total - 1;

  return (
    <div className="mb-5 rounded-2xl border-2 border-[#5F7536] bg-white overflow-hidden shadow-sm">
      {/* Top progress strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#5F7536] px-4 py-2.5 text-white">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#FEC868] px-2 py-0.5 text-[10px] font-semibold text-[#473C33]">
            Step {stepIndex + 1} of {total}
          </span>
          <h2 className="rg-title text-[15px] sm:text-[16px] text-white">
            {step.title}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {/* Clickable step dots */}
          <div className="hidden sm:flex items-center gap-1" aria-label="Tour steps">
            {PARTNER_TOUR_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                title={`${idx + 1}. ${s.title}`}
                onClick={() => onGoToStep(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === stepIndex
                    ? "w-5 bg-[#FEC868]"
                    : idx < stepIndex
                      ? "w-2 bg-[#ABC270]"
                      : "w-2 bg-white/30 hover:bg-white/50"
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex size-7 items-center justify-center rounded-md text-[#E9EEDB] hover:bg-white/15 hover:text-white cursor-pointer"
            aria-label="Close tour"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      {/* Explanation body with Sage & Honey spot illustration */}
      <div className="p-4 space-y-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-3 flex items-center justify-center rounded-xl bg-[#F9F6F0] p-2">
            <img
              src={step.illustration}
              alt={step.title}
              className="h-28 w-full max-w-[200px] object-contain pg-art-light"
            />
          </div>
          <div className="lg:col-span-9 space-y-2.5">
            <p className="text-[13px] text-[#473C33] leading-relaxed">{step.summary}</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-[#CFD9B5] bg-[#EDF1E1]/65 p-3">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#55692A]">
                  <Store className="size-3.5" /> Partner Perspective
                </p>
                <p className="mt-1 text-[12px] text-[#473C33] leading-snug">
                  {step.partnerView}
                </p>
              </div>
              <div className="rounded-xl border border-[#EFCBA9] bg-[#FAECE0]/60 p-3">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#9B4E19]">
                  <User className="size-3.5" /> Customer Perspective
                </p>
                <p className="mt-1 text-[12px] text-[#473C33] leading-snug">
                  {step.customerView}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation + optional step action */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isFirst}
            onClick={() => onGoToStep(stepIndex - 1)}
            className="h-8 border-[#D2C9B8] bg-white text-[12px]"
          >
            <ArrowLeft className="size-3.5" />
            Back
          </Button>

          <div className="flex flex-wrap items-center gap-2">
            {step.actionLabel && onTriggerAction && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onTriggerAction(step.id)}
                className="h-8 border-[#5F7536] bg-[#EDF1E1] text-[#55692A] hover:bg-[#E1E8CD] text-[12px] font-medium"
              >
                <Sparkles className="size-3.5" />
                {step.actionLabel}
              </Button>
            )}

            {isLast ? (
              <Button
                type="button"
                size="sm"
                onClick={onClose}
                className="h-8 bg-[#5F7536] text-white hover:bg-[#51652d] text-[12px] font-medium"
              >
                <CheckCircle2 className="size-3.5" />
                Finish Tour
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => onGoToStep(stepIndex + 1)}
                className="h-8 bg-[#FEC868] text-[#473C33] hover:bg-[#f5bd58] text-[12px] font-medium"
              >
                Next step
                <ArrowRight className="size-3.5" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
