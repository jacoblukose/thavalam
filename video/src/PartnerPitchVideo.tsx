import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export const VIDEO_FPS = 30;

export interface SceneSpec {
  id: string;
  chapter: string;
  audioFile: string;
  durationInFrames: number;
  kicker: string;
  headline: string;
  subline: string;
  illustration: string;
  chips: string[];
}

// Durations auto-tuned to the 9-scene script; update cleanly after neural audio generation.
export const SCENES: SceneSpec[] = [
  {
    id: "scene-01",
    chapter: "PART 1 · REPEAT CUSTOMERS",
    audioFile: "audio/scene-01.mp3",
    durationInFrames: 790,
    kicker: "SATURDAY MORNING · TORQUEWORKS",
    headline: "Meet Arjun & his customer Rohan.",
    subline:
      "Arjun owns TorqueWorks Garage. Rohan brings his Creta for a 40k service — normally ending with a faded slip lost by Monday.",
    illustration: "illustrations/hero-garage.jpg",
    chips: ["Arjun · Garage Owner", "Rohan · Creta Owner", "40,000 km Service"],
  },
  {
    id: "scene-02",
    chapter: "PART 1 · REPEAT CUSTOMERS",
    audioFile: "audio/scene-02.mp3",
    durationInFrames: 695,
    kicker: "20 SECONDS AT CHECKOUT",
    headline: "Bill + next-visit note in one go.",
    subline:
      "Oil & brakes done. Arjun enters KA 05 AB 7788, attaches the invoice, and adds: “Check rear tyres at 48k!”",
    illustration: "illustrations/mobile-receipt.jpg",
    chips: ["KA 05 AB 7788 · ₹9,250", "Tyre hook armed", "No app needed yet"],
  },
  {
    id: "scene-03",
    chapter: "PART 1 · REPEAT CUSTOMERS",
    audioFile: "audio/scene-03.mp3",
    durationInFrames: 535,
    kicker: "WHATSAPP HANDOFF",
    headline: "Crisp branded card on WhatsApp.",
    subline:
      "TorqueWorks sits proudly at the top. Zero login to view — and zero private contact details on the image.",
    illustration: "illustrations/partner-handoff.jpg",
    chips: ["Share-safe PNG", "Zero PII exposed", "Shop name travels"],
  },
  {
    id: "scene-04",
    chapter: "PART 1 · REPEAT CUSTOMERS",
    audioFile: "audio/scene-04.mp3",
    durationInFrames: 660,
    kicker: "SAFE OWNERSHIP CLAIM",
    headline: "Rohan claims his full PDF.",
    subline:
      "Signs in once, enters his plate, and verifies with his Invoice # — stopping forwarded-screenshot hijackers.",
    illustration: "illustrations/feature-docs.jpg",
    chips: ["ka-05-ab-7788 → KA05AB7788", "Invoice # proof", "Creta auto-registered"],
  },
  {
    id: "scene-05",
    chapter: "PART 1 · REPEAT CUSTOMERS",
    audioFile: "audio/scene-05.mp3",
    durationInFrames: 775,
    kicker: "SIX MONTHS LATER · 48,000 KM",
    headline: "The reminder brings Rohan right back!",
    subline:
      "He taps Book Again, leaves a 5★ Google review, and TorqueWorks stays stamped on the car even at resale.",
    illustration: "illustrations/feature-service.jpg",
    chips: ["Book Again tapped", "5★ Google review", "₹0 ad spend"],
  },
  {
    id: "scene-06",
    chapter: "PART 2 · REACH UNKNOWN CUSTOMERS",
    audioFile: "audio/scene-06.mp3",
    durationInFrames: 790,
    kicker: "IDLE-BAY FLASH DROP",
    headline: "Fill empty Thursday bays anonymously.",
    subline:
      "Two empty bays burning rent? Send 25% off strictly to nearby cars due this week — zero PII shared.",
    illustration: "illustrations/partner-reach.jpg",
    chips: ["2 empty bays filled", "Matched by car state", "0 names / phones shared"],
  },
  {
    id: "scene-07",
    chapter: "PART 2 · REACH UNKNOWN CUSTOMERS",
    audioFile: "audio/scene-07.mp3",
    durationInFrames: 615,
    kicker: "SERVICE-DUE & FREE CAMPS",
    headline: "Show up right when cars need you.",
    subline:
      "Reach unknown Honda Citys hitting 30k km — or invite nearby owners to a free monsoon brake & AC camp.",
    illustration: "illustrations/mobile-receipt.jpg",
    chips: ["Service-Due Match", "Free Inspection Camp", "High-intent bookings"],
  },
  {
    id: "scene-08",
    chapter: "PART 2 · REACH UNKNOWN CUSTOMERS",
    audioFile: "audio/scene-08.mp3",
    durationInFrames: 635,
    kicker: "APARTMENT & CLUB GROUP DROPS",
    headline: "10–20 cars in a single weekend.",
    subline:
      "Residents share one pop-up link inside their society WhatsApp group to unlock ₹499 wash & sealant pricing.",
    illustration: "illustrations/hero-garage.jpg",
    chips: ["Unlocks at 10 cars", "Society WhatsApp virality", "Zero ad waste"],
  },
  {
    id: "scene-09",
    chapter: "OEM SCALE & OUTRO",
    audioFile: "audio/scene-09.mp3",
    durationInFrames: 690,
    kicker: "HONDA / TOYOTA DMS + OUTRO",
    headline: "Every service story brings cars back.",
    subline:
      "Authorized dealers sync closed repair orders via one signed webhook — zero portal training needed.",
    illustration: "illustrations/partner-handoff.jpg",
    chips: ["POST /api/partners/v1", "Verified OEM Sync", "pocketgarage.club"],
  },
];

export const TOTAL_FRAMES = SCENES.reduce((acc, s) => acc + s.durationInFrames, 0);

const FONT_STACK =
  '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const MONO_STACK = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

const BrandHeader: React.FC<{ sceneIndex: number; chapter: string }> = ({
  sceneIndex,
  chapter,
}) => {
  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height: 92,
        backgroundColor: "#5F7536",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        paddingLeft: 88,
        paddingRight: 88,
        zIndex: 10,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            backgroundColor: "#FEC868",
            color: "#473C33",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: 800,
            fontSize: 24,
            fontFamily: FONT_STACK,
          }}
        >
          P
        </div>
        <span
          style={{
            color: "#FFFFFF",
            fontSize: 28,
            fontWeight: 600,
            letterSpacing: "-0.02em",
            fontFamily: FONT_STACK,
          }}
        >
          Pocket Garage
        </span>
        <span style={{ color: "rgba(255,255,255,0.35)", fontSize: 22 }}>|</span>
        <span
          style={{
            color: "#FEC868",
            fontSize: 17,
            fontWeight: 700,
            letterSpacing: "0.08em",
            fontFamily: FONT_STACK,
          }}
        >
          {chapter}
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        {SCENES.map((s, i) => (
          <div
            key={s.id}
            style={{
              height: 9,
              width: i === sceneIndex ? 32 : 10,
              borderRadius: 999,
              backgroundColor:
                i === sceneIndex
                  ? "#FEC868"
                  : i < sceneIndex
                    ? "#ABC270"
                    : "rgba(255,255,255,0.28)",
            }}
          />
        ))}
      </div>
    </div>
  );
};

const SceneWidget: React.FC<{ sceneId: string; frame: number; fps: number }> = ({
  sceneId,
  frame,
  fps,
}) => {
  const pop = spring({ frame: frame - 18, fps, config: { damping: 14, stiffness: 110 } });

  if (sceneId === "scene-02") {
    return (
      <div
        style={{
          marginTop: 26,
          transform: `translateY(${interpolate(pop, [0, 1], [30, 0])}px)`,
          opacity: pop,
          backgroundColor: "#FFFFFF",
          border: "2px solid #E4DDD0",
          borderRadius: 22,
          padding: "20px 26px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          maxWidth: 760,
        }}
      >
        <div>
          <div style={{ fontSize: 14, color: "#55692A", fontWeight: 700, letterSpacing: "0.06em" }}>
            VERIFIED PARTNER BILL CARD
          </div>
          <div style={{ fontSize: 25, color: "#473C33", fontWeight: 600, marginTop: 4 }}>
            TorqueWorks FNG · Hyundai Creta SX
          </div>
          <div style={{ fontSize: 17, color: "#695C50", marginTop: 4, fontFamily: MONO_STACK }}>
            KA 05 AB 7788 · 39,840 km
          </div>
        </div>
        <div
          style={{
            backgroundColor: "#FEC868",
            color: "#473C33",
            padding: "12px 22px",
            borderRadius: 14,
            fontFamily: MONO_STACK,
            fontSize: 30,
            fontWeight: 700,
          }}
        >
          ₹9,250
        </div>
      </div>
    );
  }

  if (sceneId === "scene-04") {
    const checkProgress = spring({ frame: frame - 32, fps, config: { damping: 14 } });
    return (
      <div
        style={{
          marginTop: 26,
          transform: `translateY(${interpolate(pop, [0, 1], [28, 0])}px)`,
          opacity: pop,
          display: "inline-flex",
          alignItems: "center",
          gap: 16,
          backgroundColor: "#EDF1E1",
          border: "2px solid #CFD9B5",
          borderRadius: 18,
          padding: "16px 24px",
        }}
      >
        <span style={{ fontFamily: MONO_STACK, fontSize: 23, color: "#695C50" }}>
          ka-05-ab-7788
        </span>
        <span style={{ fontSize: 23, color: "#5F7536", fontWeight: 700 }}>→</span>
        <span style={{ fontFamily: MONO_STACK, fontSize: 25, color: "#473C33", fontWeight: 700 }}>
          KA05AB7788
        </span>
        <span
          style={{
            transform: `scale(${checkProgress})`,
            backgroundColor: "#5F7536",
            color: "#FFFFFF",
            fontSize: 16,
            fontWeight: 700,
            padding: "6px 15px",
            borderRadius: 999,
          }}
        >
          ✓ VERIFIED
        </span>
      </div>
    );
  }

  if (sceneId === "scene-05") {
    const cars = Math.round(interpolate(frame, [20, 130], [1, 24], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
    const alerts = Math.round(interpolate(frame, [25, 140], [1, 19], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
    const pipeline = Math.round(
      interpolate(frame, [30, 155], [9250, 148000], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
    );
    return (
      <div
        style={{
          marginTop: 26,
          display: "flex",
          gap: 16,
          transform: `translateY(${interpolate(pop, [0, 1], [28, 0])}px)`,
          opacity: pop,
        }}
      >
        {[
          { label: "CONNECTED CARS", value: `${cars}`, bg: "#FFFFFF", border: "#E4DDD0", fg: "#473C33" },
          { label: "ALERTS ARMED", value: `${alerts}`, bg: "#EDF1E1", border: "#CFD9B5", fg: "#55692A" },
          {
            label: "REPEAT PIPELINE*",
            value: `₹${pipeline.toLocaleString("en-IN")}`,
            bg: "#FAECE0",
            border: "#EFCBA9",
            fg: "#9B4E19",
          },
        ].map((card) => (
          <div
            key={card.label}
            style={{
              backgroundColor: card.bg,
              border: `2px solid ${card.border}`,
              borderRadius: 18,
              padding: "16px 24px",
              minWidth: 185,
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 700, color: "#695C50", letterSpacing: "0.06em" }}>
              {card.label}
            </div>
            <div
              style={{
                fontSize: 32,
                fontWeight: 700,
                color: card.fg,
                fontFamily: MONO_STACK,
                marginTop: 4,
              }}
            >
              {card.value}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (sceneId === "scene-06" || sceneId === "scene-07" || sceneId === "scene-08") {
    const label =
      sceneId === "scene-06"
        ? "14 anonymous cars due this week · 0 PII exposed"
        : sceneId === "scene-07"
          ? "22 unknown Honda Citys nearing 30k km · Opt-in only"
          : "10 neighbours unlocked ₹499 popup · 1 society link";
    return (
      <div
        style={{
          marginTop: 26,
          transform: `translateY(${interpolate(pop, [0, 1], [24, 0])}px)`,
          opacity: pop,
          backgroundColor: "#EDF1E1",
          border: "2px solid #CFD9B5",
          borderRadius: 16,
          padding: "15px 24px",
          fontSize: 21,
          fontWeight: 600,
          color: "#55692A",
          display: "inline-flex",
          alignItems: "center",
          gap: 12,
        }}
      >
        <span style={{ width: 12, height: 12, borderRadius: 999, backgroundColor: "#5F7536" }} />
        {label}
      </div>
    );
  }

  if (sceneId === "scene-09") {
    return (
      <div
        style={{
          marginTop: 26,
          transform: `translateY(${interpolate(pop, [0, 1], [28, 0])}px)`,
          opacity: pop,
          backgroundColor: "#2F2823",
          color: "#E9EEDB",
          borderRadius: 18,
          padding: "18px 26px",
          fontFamily: MONO_STACK,
          fontSize: 20,
          maxWidth: 740,
        }}
      >
        <span style={{ color: "#FEC868" }}>POST</span> /api/partners/v1/service-records{" "}
        <span style={{ color: "#ABC270" }}>→ 202 Accepted</span>
      </div>
    );
  }

  return null;
};

const SceneView: React.FC<{ scene: SceneSpec; index: number }> = ({ scene, index }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 16, stiffness: 90 } });
  const exitOpacity = interpolate(
    frame,
    [scene.durationInFrames - 14, scene.durationInFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const imgScale = interpolate(frame, [0, scene.durationInFrames], [0.96, 1.05], {
    extrapolateRight: "clamp",
  });
  const imgFloatY = Math.sin(frame / 22) * 8;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#F9F6F0",
        fontFamily: FONT_STACK,
        opacity: exitOpacity,
      }}
    >
      <Audio src={staticFile(scene.audioFile)} />
      <BrandHeader sceneIndex={index} chapter={scene.chapter} />

      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          paddingTop: 120,
          paddingBottom: 80,
          paddingLeft: 88,
          paddingRight: 88,
          gap: 64,
        }}
      >
        {/* Left copy column */}
        <div
          style={{
            flex: 1.15,
            transform: `translateY(${interpolate(enter, [0, 1], [30, 0])}px)`,
            opacity: enter,
          }}
        >
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              padding: "8px 18px",
              borderRadius: 999,
              backgroundColor: scene.chapter.includes("PART 2") ? "#FAECE0" : "#EDF1E1",
              border: scene.chapter.includes("PART 2")
                ? "1.5px solid #EFCBA9"
                : "1.5px solid #CFD9B5",
              color: scene.chapter.includes("PART 2") ? "#9B4E19" : "#55692A",
              fontSize: 16,
              fontWeight: 700,
              letterSpacing: "0.09em",
            }}
          >
            {scene.kicker}
          </div>

          <h1
            style={{
              fontSize: 64,
              lineHeight: 1.08,
              fontWeight: 700,
              color: "#473C33",
              letterSpacing: "-0.03em",
              marginTop: 22,
              marginBottom: 18,
            }}
          >
            {scene.headline}
          </h1>

          <p
            style={{
              fontSize: 27,
              lineHeight: 1.45,
              color: "#695C50",
              margin: 0,
              maxWidth: 820,
            }}
          >
            {scene.subline}
          </p>

          <SceneWidget sceneId={scene.id} frame={frame} fps={fps} />

          <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 30 }}>
            {scene.chips.map((chip, idx) => {
              const chipPop = spring({
                frame: frame - (10 + idx * 8),
                fps,
                config: { damping: 14 },
              });
              return (
                <div
                  key={chip}
                  style={{
                    transform: `translateY(${interpolate(chipPop, [0, 1], [16, 0])}px)`,
                    opacity: chipPop,
                    backgroundColor: idx === 0 ? "#FEC868" : "#F1ECE2",
                    border: idx === 0 ? "1.5px solid #E5B150" : "1.5px solid #E4DDD0",
                    color: "#473C33",
                    padding: "10px 22px",
                    borderRadius: 999,
                    fontSize: 20,
                    fontWeight: 600,
                  }}
                >
                  {chip}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right illustration column */}
        <div
          style={{
            flex: 0.85,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            height: 700,
          }}
        >
          <Img
            src={staticFile(scene.illustration)}
            style={{
              width: "100%",
              maxWidth: 650,
              maxHeight: 620,
              objectFit: "contain",
              mixBlendMode: "multiply",
              transform: `scale(${imgScale}) translateY(${imgFloatY}px)`,
            }}
          />
        </div>
      </div>

      {/* Bottom footer bar */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 58,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          paddingLeft: 88,
          paddingRight: 88,
          borderTop: "1.5px solid #E4DDD0",
          backgroundColor: "#F9F6F0",
          fontSize: 18,
          color: "#695C50",
        }}
      >
        <span>
          {scene.id === "scene-05"
            ? "*Illustrative pilot projection · Repeat customer retention loop"
            : "Pocket Garage · Repeat customers + anonymous new reach · pocketgarage.club"}
        </span>
        <span style={{ fontFamily: MONO_STACK, fontWeight: 600, color: "#55692A" }}>
          0{index + 1} / 0{SCENES.length}
        </span>
      </div>
    </AbsoluteFill>
  );
};

export const PartnerPitchVideo: React.FC = () => {
  let cursor = 0;
  return (
    <AbsoluteFill style={{ backgroundColor: "#F9F6F0" }}>
      {SCENES.map((scene, index) => {
        const from = cursor;
        cursor += scene.durationInFrames;
        return (
          <Sequence key={scene.id} from={from} durationInFrames={scene.durationInFrames}>
            <SceneView scene={scene} index={index} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
