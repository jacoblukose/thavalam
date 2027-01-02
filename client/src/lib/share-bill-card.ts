import { formatInr, type ProviderCategory } from "./partner-demo-data";

export interface ShareBillCardInput {
  workshop: string;
  category: ProviderCategory | "general";
  verifiedLabel: string;
  city?: string;
  title: string;
  date: string;
  odometerKm: number;
  amount: number;
  regNumber: string;
  vehicleModel: string;
  items: string[];
  resetsInterval: boolean;
  invoiceNumber: string;
  claimToken?: string;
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

function truncateLine(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 3 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

/**
 * Renders a Sage & Honey branded shareable bill card PNG (safe for WhatsApp / social:
 * intentionally omits owner phone, email, home address, and raw private claim token).
 */
export function renderBillCardCanvas(input: ShareBillCardInput): HTMLCanvasElement {
  const width = 960;
  const height = 1140;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable");
  }

  // Linen background
  ctx.fillStyle = "#F9F6F0";
  ctx.fillRect(0, 0, width, height);

  // Outer card
  roundRect(ctx, 40, 40, width - 80, height - 80, 32);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#E4DDD0";
  ctx.stroke();

  // Deep sage header band
  ctx.save();
  roundRect(ctx, 40, 40, width - 80, 220, 32);
  ctx.clip();
  ctx.fillStyle = "#5F7536";
  ctx.fillRect(40, 40, width - 80, 220);
  // Flat bottom seam inside clip
  ctx.fillRect(40, 200, width - 80, 60);
  ctx.restore();

  // Subtle decorative sage circle
  ctx.beginPath();
  ctx.arc(width - 105, 95, 110, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
  ctx.fill();

  // Brand mark + Pocket Garage wordmark
  roundRect(ctx, 84, 78, 38, 38, 10);
  ctx.fillStyle = "#FEC868";
  ctx.fill();
  ctx.fillStyle = "#473C33";
  ctx.font = "700 21px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText("P", 96, 104);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "600 26px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText("Pocket Garage", 136, 106);

  // Verified pill (top right)
  const pillText = input.verifiedLabel;
  ctx.font = "600 18px 'Plus Jakarta Sans', system-ui, sans-serif";
  const pillWidth = ctx.measureText(pillText).width + 44;
  roundRect(ctx, width - 84 - pillWidth, 78, pillWidth, 38, 19);
  ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.stroke();
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(pillText, width - 84 - pillWidth + 22, 103);

  // Workshop name
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "600 40px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(truncateLine(ctx, input.workshop, width - 170), 84, 178);

  const subMeta = [
    input.city || "Bengaluru",
    `Invoice ${input.invoiceNumber}`,
    input.date,
  ].join("  ·  ");
  ctx.fillStyle = "#E9EEDB";
  ctx.font = "400 21px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(truncateLine(ctx, subMeta, width - 170), 84, 218);

  // Vehicle strip
  roundRect(ctx, 84, 296, width - 168, 118, 18);
  ctx.fillStyle = "#F9F6F0";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#E4DDD0";
  ctx.stroke();

  ctx.fillStyle = "#695C50";
  ctx.font = "600 16px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText("VEHICLE", 114, 332);

  ctx.fillStyle = "#473C33";
  ctx.font = "600 28px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(truncateLine(ctx, input.vehicleModel, 460), 114, 376);

  // Plate badge (right side of strip)
  ctx.font = "600 22px 'JetBrains Mono', ui-monospace, monospace";
  const plateLabel = input.regNumber.toUpperCase();
  const plateW = ctx.measureText(plateLabel).width + 36;
  roundRect(ctx, width - 114 - plateW, 334, plateW, 46, 10);
  ctx.fillStyle = "#F1ECE2";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#D2C9B8";
  ctx.stroke();
  ctx.fillStyle = "#473C33";
  ctx.fillText(plateLabel, width - 114 - plateW + 18, 365);

  // Service title & odometer
  ctx.fillStyle = "#695C50";
  ctx.font = "600 16px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText("SERVICE SUMMARY", 84, 464);

  ctx.fillStyle = "#473C33";
  ctx.font = "600 34px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(truncateLine(ctx, input.title, width - 168), 84, 510);

  // Chips: Odometer + Interval impact
  const odoChip = `${input.odometerKm.toLocaleString("en-IN")} km`;
  ctx.font = "500 19px 'JetBrains Mono', ui-monospace, monospace";
  const odoW = ctx.measureText(odoChip).width + 32;
  roundRect(ctx, 84, 532, odoW, 38, 19);
  ctx.fillStyle = "#EDF1E1";
  ctx.fill();
  ctx.fillStyle = "#55692A";
  ctx.fillText(odoChip, 100, 558);

  const intervalLabel = input.resetsInterval ? "Resets service interval" : "History record only";
  ctx.font = "500 18px 'Plus Jakarta Sans', system-ui, sans-serif";
  const intW = ctx.measureText(intervalLabel).width + 32;
  roundRect(ctx, 84 + odoW + 14, 532, intW, 38, 19);
  ctx.fillStyle = input.resetsInterval ? "#EDF1E1" : "#F1ECE2";
  ctx.fill();
  ctx.fillStyle = input.resetsInterval ? "#55692A" : "#695C50";
  ctx.fillText(intervalLabel, 84 + odoW + 30, 557);

  // Line items divider
  ctx.beginPath();
  ctx.moveTo(84, 602);
  ctx.lineTo(width - 84, 602);
  ctx.strokeStyle = "#E4DDD0";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const shownItems = input.items.slice(0, 5);
  let y = 646;
  ctx.font = "400 23px 'Plus Jakarta Sans', system-ui, sans-serif";
  for (const item of shownItems) {
    ctx.beginPath();
    ctx.arc(96, y - 7, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#5F7536";
    ctx.fill();

    ctx.fillStyle = "#473C33";
    ctx.fillText(truncateLine(ctx, item, width - 200), 116, y);
    y += 46;
  }
  if (input.items.length > 5) {
    ctx.fillStyle = "#695C50";
    ctx.font = "500 20px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(`+ ${input.items.length - 5} more item(s) inside full PDF bill`, 116, y);
  }

  // Total box (warm honey highlight)
  roundRect(ctx, 84, 870, width - 168, 110, 20);
  ctx.fillStyle = "#FEC868";
  ctx.fill();
  ctx.fillStyle = "#473C33";
  ctx.font = "500 20px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText("Total Paid (incl. GST)", 118, 932);
  ctx.font = "700 46px 'JetBrains Mono', ui-monospace, monospace";
  const amtText = formatInr(input.amount);
  const amtW = ctx.measureText(amtText).width;
  ctx.fillText(amtText, width - 118 - amtW, 940);

  // Footer CTA — drives claim & registration
  ctx.fillStyle = "#695C50";
  ctx.font = "500 18px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText("Want the full PDF, warranty & next-service alerts?", 84, 1028);

  ctx.fillStyle = "#55692A";
  ctx.font = "600 19px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(
    `Sign in on Pocket Garage & register ${plateLabel}  ·  pocketgarage.club`,
    84,
    1060,
  );

  // Privacy reassurance line (very subtle)
  ctx.fillStyle = "#8C7E71";
  ctx.font = "400 14px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText("Share-safe summary · No phone, email, or home address printed", 84, 1086);

  return canvas;
}

export async function renderBillCardBlob(input: ShareBillCardInput): Promise<Blob> {
  const canvas = renderBillCardCanvas(input);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not generate bill card PNG"));
    }, "image/png");
  });
}

export async function downloadBillCardPng(input: ShareBillCardInput): Promise<string> {
  const blob = await renderBillCardBlob(input);
  const url = URL.createObjectURL(blob);
  const safePlate = input.regNumber.replace(/[^A-Za-z0-9]+/g, "-").toUpperCase();
  const filename = `pocket-garage-bill-${safePlate}-${input.date}.png`;
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return filename;
}

export async function copyBillCardPng(input: ShareBillCardInput): Promise<boolean> {
  if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
    return false;
  }
  const blob = await renderBillCardBlob(input);
  await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
  return true;
}

export function buildWhatsAppShareText(
  input: ShareBillCardInput,
  claimUrlOverride?: string,
): string {
  const claimUrl =
    claimUrlOverride ||
    (input.claimToken
      ? `https://pocketgarage.club/claim/${input.claimToken}`
      : "https://pocketgarage.club/garage");
  const lines = [
    `*${input.workshop}* (${input.verifiedLabel})`,
    `Vehicle: ${input.vehicleModel} (${input.regNumber.toUpperCase()})`,
    `Service: ${input.title}`,
    `Odometer: ${input.odometerKm.toLocaleString("en-IN")} km · Total: ${formatInr(input.amount)}`,
    `Invoice: ${input.invoiceNumber} · ${input.date}`,
    "",
    `View full PDF & save to your garage (sign in + register ${input.regNumber.toUpperCase()}):`,
    claimUrl,
  ];
  return lines.join("\n");
}

export function buildWhatsAppShareUrl(
  input: ShareBillCardInput,
  claimUrlOverride?: string,
): string {
  return `https://wa.me/?text=${encodeURIComponent(buildWhatsAppShareText(input, claimUrlOverride))}`;
}

export async function billCardToPngFile(input: ShareBillCardInput): Promise<File> {
  const canvas = renderBillCardCanvas(input);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not render PNG"))), "image/png");
  });
  const slug = input.regNumber.toUpperCase().replace(/[^A-Z0-9]/g, "") || "bill";
  return new File([blob], `pocket-garage-${slug}.png`, { type: "image/png" });
}
