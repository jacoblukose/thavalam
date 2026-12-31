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

interface SceneSpec {
  id: string;
  audioFile: string;
  durationInFrames: number;
  kicker: string;
  headline: string;
  subline: string;
  illustration: string;
  chips: string[];
  accentBg?: string;
}

export const SCENES: SceneSpec[] = [
  {
    id: "scene-01",
    audioFile: "audio/scene-01.m4a",
    durationInFrames: 330,
    kicker: "THE PROBLEM",
    headline: "Repeat customers slip away after checkout.",
    subline:
      "Faded thermal slips, ignored SMS reminders, and buried WhatsApp PDFs cost workshops half their returning bays.",
    illustration: "illustrations/hero-garage.jpg",
    chips: ["Faded thermal bills", "Forgotten follow-ups", "Lost post-warranty bays"],
  },
  {
    id: "scene-02",
    audioFile: "audio/scene-02.m4a",
    durationInFrames: 390,
    kicker: "20-SECOND BILLING",
    headline: "One branded bill card — even for walk-ins.",
    subline:
      "Enter the plate, attach the invoice, and arm a repeat-visit hook. Zero app install required before sending.",
    illustration: "illustrations/mobile-receipt.jpg",
    chips: ["KA 05 AB 7788 · ₹9,250", "Verified PNG Card", "No account needed first"],
  },
  {
    id: "scene-03",
    audioFile: "audio/scene-03.m4a",
    durationInFrames: 295,
    kicker: "WHATSAPP HANDOFF",
    headline: "Share-safe summary on WhatsApp.",
    subline:
      "Your shop name and verified badge travel on every shared bill — while phone, email, and address stay private.",
    illustration: "illustrations/partner-handoff.jpg",
    chips: ["10× cleaner than PDF slips", "Zero PII printed on card", "Free organic shop recall"],
  },
  {
    id: "scene-04",
    audioFile: "audio/scene-04.m4a",
    durationInFrames: 410,
    kicker: "OWNERSHIP VERIFICATION",
    headline: "Claim full PDF with plate + proof.",
    subline:
      "Owners sign in once and verify via private claim link or exact Invoice # — blocking screenshot hijackers.",
    illustration: "illustrations/feature-docs.jpg",
    chips: ["ka-05-ab-7788 → KA05AB7788", "One-time token or Invoice #", "Walk-in car auto-registers"],
  },
  {
    id: "scene-05",
    audioFile: "audio/scene-05.m4a",
    durationInFrames: 420,
    kicker: "REAL PARTNER ROI",
    headline: "Every claim arms future repeat visits.",
    subline:
      "Timed reminders point back to your bays, Google reviews trigger at peak trust, and your stamp survives resale.",
    illustration: "illustrations/feature-service.jpg",
    chips: ["Repeat alert armed", "1-tap Google review", "Verified resale stamp"],
  },
  {
    id: "scene-06",
    audioFile: "audio/scene-06.m4a",
    durationInFrames: 470,
    kicker: "GROWTH & OEM SCALE",
    headline: "Fill empty bays. Sync straight from DMS.",
    subline:
      "Reach matching unknown cars anonymously (0 PII) — or connect Honda & Toyota DMS with one signed webhook.",
    illustration: "illustrations/partner-reach.jpg",
    chips: ["22 cars matched · 0 PII", "Honda / Toyota DMS API", "pocketgarage.club"],
  },
];

export const TOTAL_FRAMES = SCENES.reduce((acc, s) => acc + s.durationInFrames, 0);

const FONT_STACK =
  '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const MONO_STACK = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

const BrandHeader: React.FC<{ sceneIndex: number }> = ({ sceneIndex }) => {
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
        <span style={{ color: "rgba(255,255,255,0.35)", fontSize: 24 }}>|</span>
        <span
          style={{
            color: "#E9EEDB",
            fontSize: 20,
            fontWeight: 500,
            fontFamily: FONT_STACK,
          }}
        >
          Partner &amp; OEM Verified Sync
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        {SCENES.map((s, i) => (
          <div
            key={s.id}
            style={{
              height: 10,
              width: i === sceneIndex ? 38 : 12,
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
          marginTop: 28,
          transform: `translateY(${interpolate(pop, [0, 1], [32, 0])}px)`,
          opacity: pop,
          backgroundColor: "#FFFFFF",
          border: "2px solid #E4DDD0",
          borderRadius: 22,
          padding: "22px 28px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          maxWidth: 740,
        }}
      >
        <div>
          <div style={{ fontSize: 15, color: "#55692A", fontWeight: 700, letterSpacing: "0.06em" }}>
            VERIFIED PARTNER BILL CARD
          </div>
          <div style={{ fontSize: 26, color: "#473C33", fontWeight: 600, marginTop: 4 }}>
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
            padding: "14px 24px",
            borderRadius: 16,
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
          marginTop: 28,
          transform: `translateY(${interpolate(pop, [0, 1], [28, 0])}px)`,
          opacity: pop,
          display: "inline-flex",
          alignItems: "center",
          gap: 18,
          backgroundColor: "#EDF1E1",
          border: "2px solid #CFD9B5",
          borderRadius: 18,
          padding: "18px 26px",
        }}
      >
        <span style={{ fontFamily: MONO_STACK, fontSize: 24, color: "#695C50" }}>
          ka-05-ab-7788
        </span>
        <span style={{ fontSize: 24, color: "#5F7536", fontWeight: 700 }}>→</span>
        <span style={{ fontFamily: MONO_STACK, fontSize: 26, color: "#473C33", fontWeight: 700 }}>
          KA05AB7788
        </span>
        <span
          style={{
            transform: `scale(${checkProgress})`,
            backgroundColor: "#5F7536",
            color: "#FFFFFF",
            fontSize: 17,
            fontWeight: 700,
            padding: "6px 16px",
            borderRadius: 999,
          }}
        >
          ✓ VERIFIED
        </span>
      </div>
    );
  }

  if (sceneId === "scene-05") {
    const cars = Math.round(interpolate(frame, [20, 120], [1, 24], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
    const alerts = Math.round(interpolate(frame, [25, 130], [1, 19], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
    const pipeline = Math.round(
      interpolate(frame, [30, 145], [9250, 148000], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
    );
    return (
      <div
        style={{
          marginTop: 28,
          display: "flex",
          gap: 18,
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
              padding: "16px 26px",
              minWidth: 190,
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 700, color: "#695C50", letterSpacing: "0.06em" }}>
              {card.label}
            </div>
            <div
              style={{
                fontSize: 34,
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

  if (sceneId === "scene-06") {
    return (
      <div
        style={{
          marginTop: 28,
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
      <BrandHeader sceneIndex={index} />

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
              backgroundColor: "#EDF1E1",
              border: "1.5px solid #CFD9B5",
              color: "#55692A",
              fontSize: 16,
              fontWeight: 700,
              letterSpacing: "0.09em",
            }}
          >
            {scene.kicker}
          </div>

          <h1
            style={{
              fontSize: 68,
              lineHeight: 1.08,
              fontWeight: 700,
              color: "#473C33",
              letterSpacing: "-0.03em",
              marginTop: 24,
              marginBottom: 20,
            }}
          >
            {scene.headline}
          </h1>

          <p
            style={{
              fontSize: 28,
              lineHeight: 1.45,
              color: "#695C50",
              margin: 0,
              maxWidth: 820,
            }}
          >
            {scene.subline}
          </p>

          <SceneWidget sceneId={scene.id} frame={frame} fps={fps} />

          <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 32 }}>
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
              maxWidth: 660,
              maxHeight: 640,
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
            ? "*Illustrative pilot projection · Verified partner retention loop"
            : "Zero-effort verified service history · pocketgarage.club"}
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
