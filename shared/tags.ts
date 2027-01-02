export const VEHICLE_TAG_SUGGESTIONS = [
  "Car",
  "Motorcycle",
  "Scooter",
  "Daily",
  "Touring",
  "Weekend",
  "EV",
] as const;

export const SERVICE_ITEM_SUGGESTIONS = [
  "Engine oil",
  "Oil filter",
  "Air filter",
  "Brake pads",
  "Chain lube",
  "Wheel alignment",
  "Battery",
  "Tyres",
] as const;

/**
 * Splits comma/newline-delimited input, trims entries, and appends only
 * values not already present (case-insensitive).
 */
export function appendUniqueTags(existing: string[], raw: string): string[] {
  const seen = new Set(existing.map((t) => t.toLowerCase()));
  const next = [...existing];
  for (const part of raw.split(/[,\n]+/)) {
    const cleaned = part.trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    next.push(cleaned);
  }
  return next;
}
