import type { FuelLog, FuelType, Vehicle } from "@/api/types";

export const VALID_CURRENCIES = [
  "INR",
  "USD",
  "EUR",
  "GBP",
  "AED",
  "AUD",
  "CAD",
  "SGD",
  "JPY",
] as const;

export const VALID_TIMEZONES = [
  "Asia/Kolkata",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
  "Pacific/Auckland",
] as const;

const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  GBP: "£",
  AED: "AED ",
  AUD: "A$",
  CAD: "C$",
  SGD: "S$",
  JPY: "¥",
};

export function formatMajorMoney(amount: number, currency = "INR"): string {
  const symbol = CURRENCY_SYMBOLS[currency] ?? `${currency} `;
  return `${symbol}${Math.round(amount).toLocaleString()}`;
}

export function formatMinorMoney(minorUnits: number, currency = "INR"): string {
  const symbol = CURRENCY_SYMBOLS[currency] ?? `${currency} `;
  const value = minorUnits / 100;
  return `${symbol}${value.toLocaleString(undefined, {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatKm(km: number): string {
  return `${km.toLocaleString()} km`;
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function fuelUnit(fuelType?: FuelType | string): string {
  if (fuelType === "electric") return "kWh";
  if (fuelType === "cng") return "kg";
  return "L";
}

export function efficiencyUnit(fuelType?: FuelType | string): string {
  if (fuelType === "electric") return "km/kWh";
  if (fuelType === "cng") return "km/kg";
  return "km/L";
}

export interface FuelStats {
  totalCostMinor: number;
  totalDistKm: number;
  avgEfficiency: number | null;
  costPerKmMinor: number | null;
}

export function calculateFuelStats(logs: FuelLog[]): FuelStats {
  const sorted = [...logs].sort((a, b) => a.odoKm - b.odoKm);
  let totalCostMinor = 0;
  const efficiencies: number[] = [];

  for (let i = 0; i < sorted.length; i++) {
    totalCostMinor += sorted[i].cost;
    if (i > 0 && sorted[i].fullTank) {
      let prevIdx = -1;
      for (let j = i - 1; j >= 0; j--) {
        if (sorted[j].fullTank) {
          prevIdx = j;
          break;
        }
      }
      if (prevIdx >= 0) {
        const distKm = sorted[i].odoKm - sorted[prevIdx].odoKm;
        let segFuel = 0;
        for (let k = prevIdx + 1; k <= i; k++) {
          segFuel += parseFloat(sorted[k].amount) || 0;
        }
        if (distKm > 0 && segFuel > 0) {
          efficiencies.push(distKm / segFuel);
        }
      }
    }
  }

  const avgEfficiency =
    efficiencies.length > 0
      ? efficiencies.reduce((sum, v) => sum + v, 0) / efficiencies.length
      : null;
  const totalDistKm =
    sorted.length >= 2 ? Math.max(0, sorted[sorted.length - 1].odoKm - sorted[0].odoKm) : 0;
  const costPerKmMinor = totalDistKm > 0 ? totalCostMinor / totalDistKm : null;

  return { totalCostMinor, totalDistKm, avgEfficiency, costPerKmMinor };
}

export interface EfficiencyPoint {
  label: string;
  value: number;
}

export function getFuelEfficiencySeries(logs: FuelLog[], maxPoints = 6): EfficiencyPoint[] {
  const sorted = [...logs].sort((a, b) => a.date.localeCompare(b.date) || a.odoKm - b.odoKm);
  const points: EfficiencyPoint[] = [];

  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i].fullTank) {
      let prevIdx = -1;
      for (let j = i - 1; j >= 0; j--) {
        if (sorted[j].fullTank) {
          prevIdx = j;
          break;
        }
      }
      if (prevIdx >= 0) {
        const distKm = sorted[i].odoKm - sorted[prevIdx].odoKm;
        let segFuel = 0;
        for (let k = prevIdx + 1; k <= i; k++) {
          segFuel += parseFloat(sorted[k].amount) || 0;
        }
        if (distKm > 0 && segFuel > 0) {
          const d = sorted[i].date.slice(5); // MM-DD
          points.push({ label: d || `F${points.length + 1}`, value: distKm / segFuel });
        }
      }
    }
  }

  return points.slice(-maxPoints);
}

export type ExpiryTone = "danger" | "warning" | "success";

export interface ExpiryStatus {
  label: string;
  tone: ExpiryTone;
  urgent: boolean;
  daysLeft: number;
}

export function getDocExpiryStatus(expiryDate: string, warningDays = 30): ExpiryStatus {
  const target = new Date(`${expiryDate}T00:00:00`);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

  if (Number.isNaN(diffDays)) {
    return { label: expiryDate, tone: "warning", urgent: false, daysLeft: 999 };
  }
  if (diffDays < 0) {
    return { label: `Expired ${Math.abs(diffDays)}d ago`, tone: "danger", urgent: true, daysLeft: diffDays };
  }
  if (diffDays === 0) {
    return { label: "Expires today", tone: "danger", urgent: true, daysLeft: 0 };
  }
  if (diffDays <= warningDays) {
    return { label: `Due in ${diffDays}d`, tone: "warning", urgent: true, daysLeft: diffDays };
  }
  return { label: `Valid (${diffDays}d)`, tone: "success", urgent: false, daysLeft: diffDays };
}

export function getServiceSummary(vehicle: Vehicle): { label: string; tone: ExpiryTone } {
  const nextKm = vehicle.nextServiceKm > 0
    ? vehicle.nextServiceKm
    : vehicle.lastServiceKm + vehicle.serviceIntervalKm;
  const remainingKm = nextKm - vehicle.odoKm;
  if (remainingKm <= 0) {
    return { label: `Service overdue (${Math.abs(remainingKm).toLocaleString()} km)`, tone: "danger" };
  }
  if (remainingKm <= 1000) {
    return { label: `Due in ${remainingKm.toLocaleString()} km`, tone: "warning" };
  }
  return { label: `Next service at ${nextKm.toLocaleString()} km`, tone: "success" };
}
