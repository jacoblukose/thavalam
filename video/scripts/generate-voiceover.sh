#!/usr/bin/env bash
set -euo pipefail

# Generates upbeat, energetic story voiceover per scene using macOS `say`.
# Default: Samantha (bright, energetic female voice). Try VOICE="Karen" or VOICE="Moira".
# For final studio Indian-English female voice, export via Azure AI Speech (`en-IN-NeerjaNeural`)
# or ElevenLabs and drop over scene-01.m4a .. scene-06.m4a.
VOICE="${VOICE:-Samantha}"
RATE="${RATE:-192}"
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

make_line "scene-01" "Saturday morning! Rohan pulls his Hyundai Creta into Arjun's garage for its forty thousand K service. Normally? Arjun hands over a faded paper slip, says see you next time, and honestly, Rohan loses it by Monday!"
make_line "scene-02" "Now watch what happens with Pocket Garage! Arjun finishes the oil and brakes, types Rohan's plate, attaches the invoice, and adds one quick note: check rear tyres at forty eight thousand K! Boom! Twenty seconds, done!"
make_line "scene-03" "One tap, and Rohan gets a crisp, gorgeous Pocket Garage bill card right on WhatsApp, with Arjun's garage stamped right at the top! Zero login needed to view it, and zero private details leaked if Rohan shares it!"
make_line "scene-04" "Later that evening, Rohan taps the private link to grab his full PDF. He signs in, types his plate, and verifies with his invoice number, so nobody else can claim it! Just like that, his Creta is registered, verified, and tracked!"
make_line "scene-05" "Fast forward six months! Rohan's Creta hits forty eight thousand K, and Pocket Garage reminds him: time to recheck those rear tyres at TorqueWorks! Rohan taps Book Again, drops a five star Google review, and Arjun wins a repeat customer at zero ad spend!"
make_line "scene-06" "Got empty bays on a quiet Thursday? Arjun pings matching local cars anonymously, with zero personal data shared! And Honda or Toyota dealers can sync straight from their D M S! Pocket Garage! Every service story brings cars back!"

echo "All energetic story voiceover scenes ready in $OUT_DIR"
