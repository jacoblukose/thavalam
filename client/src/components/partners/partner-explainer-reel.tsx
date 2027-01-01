import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BadgeCheck,
  MessageCircle,
  Pause,
  Play,
  Repeat,
  ShieldCheck,
  Star,
} from "lucide-react";

interface ReelScene {
  id: string;
  label: string;
  durationMs: number;
  title: string;
  caption: string;
  illustration: string;
  badge: string;
  highlightLeft: string;
  highlightRight: string;
}

const REEL_SCENES: ReelScene[] = [
  {
    id: "bill",
    label: "1. Shop bills",
    durationMs: 3600,
    title: "Shop enters plate & uploads bill (20 sec)",
    caption:
      "Works for walk-ins with zero app account — just pick the plate, bill PDF, and next-visit reminder.",
    illustration: "/illustrations/mobile-receipt.jpg",
    badge: "Partner Desk",
    highlightLeft: "Plate: KA 05 AB 7788 · ₹9,250",
    highlightRight: "Hook: Tyre recheck at 48,000 km",
  },
  {
    id: "whatsapp",
    label: "2. WhatsApp card",
    durationMs: 3600,
    title: "Branded summary card drops into WhatsApp",
    caption:
      "10× cleaner than thermal slips. Share-safe PNG carries your shop name with zero owner phone/address leaked.",
    illustration: "/illustrations/partner-handoff.jpg",
    badge: "Zero Login View",
    highlightLeft: "Verified Partner PNG preview",
    highlightRight: "Private claim link sent separately",
  },
  {
    id: "claim",
    label: "3. Owner claims",
    durationMs: 3600,
    title: "Owner signs in & verifies plate once",
    caption:
      "One-time claim token or Invoice # stops strangers from hijacking forwarded screenshots.",
    illustration: "/illustrations/feature-docs.jpg",
    badge: "Protected Claim",
    highlightLeft: "Vehicle auto-added to garage",
    highlightRight: "Full PDF & warranty unlocked",
  },
  {
    id: "roi",
    label: "4. Partner wins",
    durationMs: 3800,
    title: "Retention & anonymous reach light up",
    caption:
      "Follow-up alert points back to your shop, Google review triggers at peak trust, and resale history keeps your stamp.",
    illustration: "/illustrations/partner-reach.jpg",
    badge: "Real ROI Loop",
    highlightLeft: "Repeat alert armed · +₹7,860 est.",
    highlightRight: "Reach matching unknown cars (0 PII)",
  },
];

export function PartnerExplainerReel() {
  const [sceneIndex, setSceneIndex] = useState(0);
  const [playing, setPlaying] = useState(true);

  const scene = REEL_SCENES[sceneIndex] ?? REEL_SCENES[0];

  useEffect(() => {
    if (!playing) return;
    const t = window.setTimeout(() => {
      setSceneIndex((idx) => (idx + 1) % REEL_SCENES.length);
    }, scene.durationMs);
    return () => window.clearTimeout(t);
  }, [playing, sceneIndex, scene.durationMs]);

  return (
    <div className="mb-4 overflow-hidden rounded-2xl border border-[#E4DDD0] bg-[#F9F6F0]">
      {/* Thin reel top bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4DDD0] bg-[#F1ECE2]/70 px-4 py-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex h-7 items-center gap-1 rounded-full bg-[#5F7536] px-2.5 text-[11px] font-medium text-white hover:bg-[#51652d] cursor-pointer"
            aria-label={playing ? "Pause walkthrough reel" : "Play walkthrough reel"}
          >
            {playing ? <Pause className="size-3" /> : <Play className="size-3" />}
            {playing ? "Pause" : "Play"}
          </button>
          <span className="text-[11px] font-medium text-[#473C33]">
            15-sec Animated Flow Reel
          </span>
        </div>

        {/* Clickable scene pills with progress fill */}
        <div className="flex flex-wrap items-center gap-1.5">
          {REEL_SCENES.map((s, idx) => {
            const active = idx === sceneIndex;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSceneIndex(idx)}
                className={`relative overflow-hidden rounded-full border px-2.5 py-0.5 text-[10px] whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? "border-[#5F7536] bg-white font-medium text-[#55692A]"
                    : "border-[#E4DDD0] bg-white/60 text-[#695C50] hover:text-[#473C33]"
                }`}
              >
                {active && playing && (
                  <motion.span
                    key={`${s.id}-${sceneIndex}`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: s.durationMs / 1000, ease: "linear" }}
                    className="absolute inset-0 origin-left bg-[#ABC270]/30"
                  />
                )}
                <span className="relative z-10">{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Fixed-height animated stage (prevents layout shift while scenes cycle) */}
      <div className="relative h-[350px] sm:h-[320px] md:h-[192px] overflow-hidden px-4 sm:px-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={scene.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.28, ease: "easeOut" }}
            className="absolute inset-0 flex items-center px-4 sm:px-6"
          >
            <div className="grid w-full grid-cols-1 md:grid-cols-12 items-center gap-4">
              {/* Illustration stage */}
              <div className="md:col-span-4 flex items-center justify-center">
                <div className="relative flex h-32 md:h-36 w-full max-w-[240px] items-center justify-center overflow-hidden rounded-xl bg-[#F9F6F0]">
                  <motion.img
                    src={scene.illustration}
                    alt={scene.title}
                    initial={{ scale: 0.95 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 0.4, ease: "easeOut" }}
                    className="h-full w-full object-contain pg-art-light"
                  />
                </div>
              </div>

              {/* Copy + motion badges */}
              <div className="md:col-span-8 space-y-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-[#CFD9B5] bg-[#EDF1E1] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#55692A]">
                  {scene.id === "whatsapp" ? (
                    <MessageCircle className="size-3" />
                  ) : scene.id === "claim" ? (
                    <ShieldCheck className="size-3" />
                  ) : scene.id === "roi" ? (
                    <Repeat className="size-3" />
                  ) : (
                    <BadgeCheck className="size-3" />
                  )}
                  {scene.badge}
                </span>

                <h3 className="rg-title text-[18px] sm:text-[20px] text-[#473C33] leading-snug line-clamp-1">
                  {scene.title}
                </h3>
                <p className="text-[13px] text-[#695C50] leading-relaxed max-w-2xl line-clamp-2">
                  {scene.caption}
                </p>

                <div className="flex flex-wrap gap-2 pt-0.5 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4DDD0] bg-white px-2.5 py-1 text-[#473C33] whitespace-nowrap">
                    <BadgeCheck className="size-3.5 text-[#5F7536]" />
                    {scene.highlightLeft}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#EFCBA9] bg-[#FAECE0]/70 px-2.5 py-1 text-[#9B4E19] whitespace-nowrap">
                    {scene.id === "roi" ? (
                      <Star className="size-3.5" />
                    ) : (
                      <ShieldCheck className="size-3.5" />
                    )}
                    {scene.highlightRight}
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
