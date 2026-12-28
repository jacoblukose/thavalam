---
name: pocket-garage-illustrations
description: >-
  Create, update, and wire Pocket Garage spot and hero illustrations in the
  approved Sage & Honey light-only hand-drawn caricature style. Use whenever
  adding or regenerating illustrations for mobile or web empty states, scan,
  alerts, hero banners, or feature pages.
---

# Pocket Garage Illustrations

Keep every illustration across mobile and web looking like it came from the same sketchbook: warm, slightly playful hand-drawn editorial/caricature art resting seamlessly on the Sage & Honey linen canvas.

## Visual Theme (Strict Light-Only)

- **Canvas / Background:** Flat uniform warm linen beige `#F9F6F0` edge-to-edge. No white boxes, no borders, no outer drop-shadow frames.
- **Linework:** Warm espresso brown ink `#473C33` — crisp, confident, medium-thin organic strokes (slightly rounded and cozy, never rigid corporate vectors).
- **Approved Fills:**
  - Deep sage green `#5F7536`
  - Soft sage green `#ABC270`
  - Honey marigold `#FEC868`
  - Warm oat `#F1ECE2` (plus subtle warm kraft/tan wood accents only when depicting doors/tables)
  - Subtle warm beige ground shadow directly beneath resting objects
- **Forbidden:** Red, blue, purple, neon, harsh black `#000000` outlines, stark `#FFFFFF` backgrounds, photorealism, and **any readable text, words, letters, or numbers** (tiny abstract receipt squiggles are fine).

## Style Direction

Approved reference style: `mobile/assets/illustrations/feature-fuel.jpg` (retro sage & honey fuel pump with gauge dial, receipt slip, and leafy sprouts) and `mobile/assets/illustrations/feature-docs.jpg` (stitched sage glovebox folio with oat papers, honey-rimmed checkmark shield, and brass key).

Aim for:
- Slightly caricatured, rounded, approachable proportions (similar to Monzo / Airbnb / cozy storybook spot art).
- Small botanical flourishes (a couple of tiny sage leaf sprouts) to tie the scene into the warm organic mood.
- Generous breathing room around square spot illustrations so they render cleanly at `140–220pt` without crowding text.

## Canonical Prompt Template

Use the `image-generator` subagent with this structure:

```text
Generate a single charming, playful, slightly caricatured hand-drawn spot illustration for the [SCREEN/STATE] of Pocket Garage (a warm vehicle logbook app).
Style MUST match our approved Fuel & Docs set: warm, slightly whimsical editorial cartoon / caricature line-art (like Monzo / Airbnb / cozy storybook spot illustration — expressive, rounded, organic, NOT rigid corporate vector and NOT photorealistic).
Subject: [CONCRETE OBJECTS, rounded friendly proportions, 1-2 tiny leafy sprouts].
Color palette (STRICT):
- Background: flat uniform warm linen beige #F9F6F0 filling the entire square edge-to-edge (NO border, NO shadow frame, NO white box).
- Linework: warm espresso brown ink #473C33, crisp confident medium-thin organic strokes.
- Fills: deep sage green #5F7536, soft sage #ABC270, honey marigold yellow #FEC868, warm oat #F1ECE2.
- Subtle warm beige ground shadow directly beneath the objects.
- ABSOLUTELY NO red, NO blue, NO purple, NO neon, NO text/words/letters/numbers.
Center the illustration cleanly with generous breathing room around it.
Save the generated image and reply with ONLY the saved file path.
```

For wide hero banners, replace "entire square" with "wide landscape (16:9)".

## Asset Storage & Sync

Always keep both copies identical when adding or replacing an illustration:

| Slot | Mobile asset | Web public asset |
| --- | --- | --- |
| Empty garage | `mobile/assets/illustrations/empty-garage.jpg` | `client/public/illustrations/empty-garage.jpg` |
| Service log | `mobile/assets/illustrations/feature-service.jpg` | `client/public/illustrations/feature-service.jpg` |
| Fuel log | `mobile/assets/illustrations/feature-fuel.jpg` | `client/public/illustrations/feature-fuel.jpg` |
| Documents | `mobile/assets/illustrations/feature-docs.jpg` | `client/public/illustrations/feature-docs.jpg` |
| Build & mods notes | `mobile/assets/illustrations/feature-build.jpg` | `client/public/illustrations/feature-build.jpg` |
| Receipt scan | `mobile/assets/illustrations/mobile-receipt.jpg` | `client/public/illustrations/mobile-receipt.jpg` |
| Renewal alerts | `mobile/assets/illustrations/mobile-alerts.jpg` | `client/public/illustrations/mobile-alerts.jpg` |
| Hero garage | `mobile/assets/illustrations/hero-garage.jpg` | `client/public/illustrations/hero-garage.jpg` |

## Wiring Rules

- **Mobile:** Register and serve from `mobile/src/components/ThemedIllustration.tsx` using `backgroundColor: colors.background` (`#F9F6F0`) so edges blend seamlessly. Since Sage & Honey is light-only, point both light and dark registry entries at the light Sage & Honey asset so legacy dark-red images can never render.
- **Web:** Serve from `/illustrations/<name>.jpg` (`client/public/illustrations/<name>.jpg`) on a matching `#F9F6F0` surface (`bg-background` / `#F9F6F0`).

## Verification Checklist

1. Inspect **every** generated image with `read_file` before copying it in (confirm zero text, zero red/blue/purple, warm `#F9F6F0` background, matching playful caricature line weight).
2. Copy approved file to both `mobile/assets/illustrations/` and `client/public/illustrations/`.
3. Run `npm --prefix mobile run typecheck` and `npm run build`.
4. Spot-check the interactive phone demo at `/mobile` alongside the real mobile app so both stay in sync.
