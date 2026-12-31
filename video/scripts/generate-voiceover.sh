#!/usr/bin/env bash
set -euo pipefail

# Generates draft voiceover audio per scene using macOS `say` (Indian-English Rishi).
# Override voice with: VOICE="Samantha" RATE=172 bash scripts/generate-voiceover.sh
VOICE="${VOICE:-Rishi}"
RATE="${RATE:-170}"
OUT_DIR="$(cd "$(dirname "$0")/.." && pwd)/public/audio"
mkdir -p "$OUT_DIR"

make_line() {
  local id="$1"
  local text="$2"
  local aiff="$OUT_DIR/${id}.aiff"
  local m4a="$OUT_DIR/${id}.m4a"
  say -v "$VOICE" -r "$RATE" -o "$aiff" "$text"
  afconvert -f m4af -d aac "$aiff" "$m4a"
  rm -f "$aiff"
  echo "Generated $m4a"
}

make_line "scene-01" "Most workshops lose half their repeat customers the moment a car drives out the gate. Thermal bills fade, reminders get ignored, and WhatsApp chats get buried."
make_line "scene-02" "With Pocket Garage, your desk enters the number plate, attaches the invoice, and generates a clean, branded bill card in twenty seconds, even for walk-in customers with no app account."
make_line "scene-03" "Send the share-safe summary straight on WhatsApp. Your shop name stays front and center, while private contact details stay off the image."
make_line "scene-04" "To unlock the full PDF, warranty, and service alerts, the owner signs in and verifies their plate with a one-time link or invoice number, stopping strangers from hijacking forwarded screenshots."
make_line "scene-05" "The instant they claim it, your shop wins repeat revenue. Next-visit reminders point back to your bays, a Google review triggers at peak trust, and your verified stamp lives on the car even when it is sold."
make_line "scene-06" "And to fill empty bays, reach matching unknown cars anonymously with zero personal data shared, or sync closed repair orders straight from your Honda or Toyota DMS. Pocket Garage. Verified service history that brings cars back."

echo "All draft voiceover scenes ready in $OUT_DIR"
