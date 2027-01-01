import { buildVehiclePassMatrix } from "./partner-demo-data";

export interface DealerPosterInput {
  dealerName: string;
  refSlug: string;
  headline: string;
  subline: string;
  ctaLabel: string;
  illustrationPath?: string;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

export function slugifyDealerRef(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

/**
 * Renders a print-ready A4 (1240×1754, ~150 DPI) OEM-safe dealership counter poster
 * in the approved Sage & Honey palette. Uses neutral multi-vehicle wording with zero
 * OEM logos or implied official endorsement.
 */
export async function renderDealerPosterCanvas(
  input: DealerPosterInput,
): Promise<HTMLCanvasElement> {
  const width = 1240;
  const height = 1754;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  const ref = slugifyDealerRef(input.refSlug || input.dealerName) || "service-desk";
  const targetUrl = `pocketgarage.club/?ref=${ref}`;
  const illusSrc = input.illustrationPath || "/illustrations/mobile-receipt.jpg";

  // Full warm linen A4 canvas
  ctx.fillStyle = "#F9F6F0";
  ctx.fillRect(0, 0, width, height);

  // Subtle warm inner border frame
  roundRect(ctx, 36, 36, width - 72, height - 72, 36);
  ctx.strokeStyle = "#E4DDD0";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Deep sage top banner
  ctx.save();
  roundRect(ctx, 36, 36, width - 72, 330, 36);
  ctx.clip();
  ctx.fillStyle = "#5F7536";
  ctx.fillRect(36, 36, width - 72, 330);
  ctx.fillRect(36, 300, width - 72, 66);
  // Decorative subtle circles
  ctx.beginPath();
  ctx.arc(width - 140, 120, 180, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(130, 340, 130, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(254,200,104,0.12)";
  ctx.fill();
  ctx.restore();

  // Brand lockup centered in sage band
  const brandTotalW = 360;
  const brandStartX = (width - brandTotalW) / 2;
  roundRect(ctx, brandStartX, 92, 54, 54, 14);
  ctx.fillStyle = "#FEC868";
  ctx.fill();
  ctx.fillStyle = "#473C33";
  ctx.font = "800 32px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("P", brandStartX + 27, 130);

  ctx.textAlign = "left";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 40px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText("Pocket Garage", brandStartX + 74, 133);

  // Main headline
  ctx.textAlign = "center";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 66px 'Plus Jakarta Sans', system-ui, sans-serif";
  const headLines = wrapText(ctx, input.headline, width - 220);
  let hy = 228;
  for (const line of headLines.slice(0, 2)) {
    ctx.fillText(line, width / 2, hy);
    hy += 76;
  }

  // Subline pill below header
  ctx.fillStyle = "#695C50";
  ctx.font = "500 30px 'Plus Jakarta Sans', system-ui, sans-serif";
  const subLines = wrapText(ctx, input.subline, width - 260);
  let sy = 438;
  for (const line of subLines.slice(0, 2)) {
    ctx.fillText(line, width / 2, sy);
    sy += 44;
  }

  // Approved Sage & Honey illustration blended onto #F9F6F0
  try {
    const img = await loadImage(illusSrc);
    const boxSize = 400;
    const ix = (width - boxSize) / 2;
    const iy = 515;
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(img, ix, iy, boxSize, boxSize);
    ctx.restore();
  } catch {
    // Graceful skip if image fails to load in offline test environments.
  }

  // 3 clean zero-effort steps
  const steps = [
    { num: "1", title: "Scan the QR below", desc: "Opens free in seconds — works for cars & bikes" },
    { num: "2", title: "Snap today's service bill", desc: "Camera auto-fills km, date, parts & total" },
    { num: "3", title: "Stay ahead of renewals", desc: "Insurance, PUC, fuel & service history in one vault" },
  ];

  let cardY = 955;
  for (const step of steps) {
    roundRect(ctx, 118, cardY, width - 236, 102, 22);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#E4DDD0";
    ctx.stroke();

    // Honey number badge
    ctx.beginPath();
    ctx.arc(176, cardY + 51, 28, 0, Math.PI * 2);
    ctx.fillStyle = "#FEC868";
    ctx.fill();
    ctx.fillStyle = "#473C33";
    ctx.textAlign = "center";
    ctx.font = "800 28px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(step.num, 176, cardY + 61);

    ctx.textAlign = "left";
    ctx.fillStyle = "#473C33";
    ctx.font = "700 30px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(step.title, 228, cardY + 46);

    ctx.fillStyle = "#695C50";
    ctx.font = "400 23px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(step.desc, 228, cardY + 80);

    cardY += 120;
  }

  // Bottom QR Callout Band (warm oat/sage)
  roundRect(ctx, 118, 1345, width - 236, 250, 28);
  ctx.fillStyle = "#EDF1E1";
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "#CFD9B5";
  ctx.stroke();

  // Deterministic QR graphic (preview — replace with live QR vector before mass printing)
  const qrSize = 186;
  const qrX = 154;
  const qrY = 1377;
  roundRect(ctx, qrX, qrY, qrSize, qrSize, 16);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#D2C9B8";
  ctx.stroke();

  const matrix = buildVehiclePassMatrix(targetUrl);
  const pad = 18;
  const cell = (qrSize - pad * 2) / matrix.length;
  ctx.fillStyle = "#473C33";
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix.length; c++) {
      if (matrix[r][c]) {
        ctx.fillRect(
          qrX + pad + c * cell,
          qrY + pad + r * cell,
          cell - 1,
          cell - 1,
        );
      }
    }
  }

  // Right text beside QR
  const tx = 382;
  ctx.textAlign = "left";
  ctx.fillStyle = "#55692A";
  ctx.font = "700 20px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(input.ctaLabel.toUpperCase(), tx, 1412);

  ctx.fillStyle = "#473C33";
  ctx.font = "700 34px 'JetBrains Mono', ui-monospace, monospace";
  ctx.fillText(targetUrl, tx, 1464);

  ctx.fillStyle = "#695C50";
  ctx.font = "500 22px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText("Free for all car & bike owners · Private by default", tx, 1508);

  if (input.dealerName.trim()) {
    roundRect(ctx, tx, 1528, width - tx - 154, 40, 12);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.fillStyle = "#473C33";
    ctx.font = "600 19px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(`Shared at: ${input.dealerName.trim()}`, tx + 16, 1555);
  }

  // OEM-safe neutral footer disclaimer
  ctx.textAlign = "center";
  ctx.fillStyle = "#695C50";
  ctx.font = "500 18px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(
    "Independent multi-vehicle document & service organizer. Not affiliated with or endorsed by any vehicle manufacturer.",
    width / 2,
    1656,
  );
  ctx.fillStyle = "#8C7E71";
  ctx.font = "400 16px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(
    "Zero customer data is shared by this service desk. Bills are uploaded strictly by the vehicle owner into their private account.",
    width / 2,
    1688,
  );

  return canvas;
}

export async function downloadDealerPosterPng(input: DealerPosterInput): Promise<string> {
  const canvas = await renderDealerPosterCanvas(input);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG export failed"))), "image/png");
  });
  const url = URL.createObjectURL(blob);
  const slug = slugifyDealerRef(input.refSlug || input.dealerName) || "dealer";
  const filename = `pocket-garage-counter-poster-${slug}.png`;
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return filename;
}
