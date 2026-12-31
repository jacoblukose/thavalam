#!/usr/bin/env bash
set -euo pipefail

# Synthesizes studio-grade Indian-English female neural narration using Azure AI Speech.
# Required env vars (never commit keys!):
#   AZURE_SPEECH_KEY=...
#   AZURE_SPEECH_REGION=centralindia
# Optional:
#   AZURE_SPEECH_VOICE=en-IN-NeerjaExpressiveNeural (or en-IN-NeerjaNeural)

if [[ -z "${AZURE_SPEECH_KEY:-}" || -z "${AZURE_SPEECH_REGION:-}" ]]; then
  echo "Set AZURE_SPEECH_KEY and AZURE_SPEECH_REGION first." >&2
  exit 1
fi

VOICE="${AZURE_SPEECH_VOICE:-en-IN-NeerjaExpressiveNeural}"
ENDPOINT="https://${AZURE_SPEECH_REGION}.tts.speech.microsoft.com/cognitiveservices/v1"
OUT_DIR="$(cd "$(dirname "$0")/.." && pwd)/public/audio"
mkdir -p "$OUT_DIR"

synth() {
  local id="$1"
  local text="$2"
  local style="${3:-cheerful}"
  local out="$OUT_DIR/${id}.mp3"

  local ssml
  ssml=$(cat <<EOF
<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="en-IN">
  <voice name="${VOICE}">
    <mstts:express-as style="${style}" styledegree="1.25">
      <prosody rate="+6%">${text}</prosody>
    </mstts:express-as>
  </voice>
</speak>
EOF
)

  local http_code
  http_code=$(curl -sS -o "$out" -w "%{http_code}" -X POST "$ENDPOINT" \
    -H "Ocp-Apim-Subscription-Key: ${AZURE_SPEECH_KEY}" \
    -H "Content-Type: application/ssml+xml" \
    -H "X-Microsoft-OutputFormat: audio-24khz-96kbitrate-mono-mp3" \
    -H "User-Agent: pocket-garage-video" \
    --data-binary "$ssml")

  if [[ "$http_code" != "200" ]]; then
    echo "Azure Speech failed for ${id} (HTTP ${http_code})" >&2
    head -c 300 "$out" >&2 || true
    rm -f "$out"
    exit 1
  fi
  echo "Generated $out ($VOICE · $style)"
}

synth "scene-01" "Picture a busy Saturday morning! Meet Arjun — he owns TorqueWorks, a neighborhood multi-brand garage. Today, his customer Rohan rolls in with his Hyundai Creta for its forty thousand kilometre service. Normally? Arjun hands over a faded paper slip, waves goodbye, and by Monday, Rohan has already lost the bill — and forgotten when to come back!" "excited"
synth "scene-02" "Now watch how Arjun runs that exact same checkout with Pocket Garage! He finishes the oil change and front brakes, types Rohan's plate — K A zero five, A B seven seven eight eight — attaches the invoice, and adds one smart note: rear tyres at forty percent, recheck at forty eight thousand K! Twenty seconds flat!" "cheerful"
synth "scene-03" "One tap, and Rohan gets a crisp, gorgeous Pocket Garage bill card right on WhatsApp — with TorqueWorks stamped proudly at the top! Rohan doesn't even need an app account to view it, and zero private phone numbers or addresses appear if he forwards it to friends!" "cheerful"
synth "scene-04" "That evening, Rohan taps the private link to grab his full itemized PDF and warranty notes. He signs in, types his plate, and confirms with his invoice number — so nobody else can ever hijack a forwarded screenshot! Boom! His Creta is registered, verified, and tracked forever!" "excited"
synth "scene-05" "Fast forward six months! Rohan's Creta hits forty eight thousand kilometres. Pocket Garage pops up a friendly reminder: time to recheck those rear tyres at TorqueWorks! Rohan taps Book Again, drops a five star Google review, and Arjun just won a repeat customer at zero ad spend — while his shop stamp stays on that car even when Rohan sells it!" "excited"
synth "scene-06" "Now here's the really exciting part — how do you bring in brand new customers you have never met? Say it's a quiet Thursday morning with two empty bays costing you rent and staff. Arjun taps Idle-Bay Flash Drop: twenty five percent off for cars actually due this week! Pocket Garage sends it anonymously to matching nearby owners — zero names, phones, or plates ever leave the app!" "cheerful"
synth "scene-07" "Or run a Service-Due Match — so the moment an unknown Honda City nears thirty thousand kilometres, your offer appears right when the owner actually needs a shop! Hosting a free monsoon brake and A C checkup camp? Only cars in your neighbourhood get invited, turning free inspections into honest repair bookings!" "cheerful"
synth "scene-08" "And want ten to twenty cars in a single weekend? Drop an Apartment or Club Group Unlock — like a four ninety nine foam wash and sealant pop-up that unlocks once ten neighbours join! Residents share one link inside their own society WhatsApp group, and your team walks into a packed driveway with zero ad waste!" "excited"
synth "scene-09" "And for authorized Honda and Toyota dealers, you don't even need staff touching a web portal — one signed webhook from your D M S syncs every closed repair order straight into the owner's garage! Every customer stays connected. Every empty bay gets filled. Pocket Garage — where every service story brings cars back!" "cheerful"

echo "All 9 Azure Neural voiceover clips generated in $OUT_DIR"
