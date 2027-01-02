import type {
  Vehicle,
  ServiceRecord,
  BuildNote,
  VehicleDocument,
  VehicleShare,
  FuelLog,
  Notification,
} from "@shared/schema";

// Type-only re-exports avoid bundling drizzle-orm/pg-core into React Native.
export type {
  Vehicle,
  ServiceRecord,
  BuildNote,
  VehicleDocument,
  VehicleShare,
  FuelLog,
  Notification,
};

export type VehicleStatus = "owned" | "sold" | "scrapped";
export type FuelType = "petrol" | "diesel" | "electric" | "cng" | "hybrid";
export type DocumentType = "insurance" | "puc" | "warranty";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  picture: string | null;
  alias: string | null;
  avatarColor: string | null;
  currency: string;
  timezone: string;
}

export interface MobileAuthResponse {
  token: string;
  expiresAt: string;
  user: AuthUser;
}

export interface InsertVehicleInput {
  nickname: string;
  model: string;
  year: string;
  registrationNumber?: string | null;
  vin?: string | null;
  purchaseDate?: string | null;
  odoKm?: number;
  lastServiceKm?: number;
  lastServiceDate?: string | null;
  serviceIntervalKm?: number;
  serviceIntervalMonths?: number;
  nextServiceKm?: number;
  serviceScheduleOverrides?: string | null;
  health?: number;
  location?: string;
  tags?: string[];
  status?: VehicleStatus;
  fuelType?: FuelType;
  tankCapacity?: string | null;
}

export interface InsertServiceRecordInput {
  title: string;
  date: string;
  odometerKm: number;
  amount?: number;
  workshop: string;
  items?: string[];
  resetsInterval?: boolean;
  file?: UploadFileAsset;
  removeFile?: boolean;
}

export interface BuildNoteInput {
  key: string;
  value: string;
  date?: string | null;
  cost?: number | null;
  notes?: string | null;
}

export interface InsertFuelLogInput {
  date: string;
  amount: string;
  cost: number;
  odoKm: number;
  fullTank?: boolean;
  station?: string | null;
  notes?: string | null;
}

export interface UploadFileAsset {
  uri: string;
  name: string;
  mimeType: string;
}

export interface SignedDocumentUrl {
  url: string;
  expiresIn: number;
  fileName: string | null;
}

export type ShareInfo = VehicleShare & {
  email: string;
  name: string;
  picture: string | null;
};

export interface PushTokenInput {
  token: string;
  platform?: "ios" | "android";
  deviceName?: string | null;
}

export type ParseCategory =
  | "fuel"
  | "service"
  | "insurance"
  | "pollution"
  | "warranty"
  | "odometer";

export interface ParsedFuelFields {
  date: string | null;
  amount: string | null;
  cost: number | null; // minor currency units (paise/cents)
  odoKm: number | null;
  fullTank: boolean | null;
  station: string | null;
  notes: string | null;
}

export interface ParsedServiceFields {
  title: string | null;
  date: string | null;
  odometerKm: number | null;
  amount: number | null; // whole major currency units (matches serviceRecords.amount)
  workshop: string | null;
  items: string[];
  isPeriodicService?: boolean | null;
}

export interface ParsedDocumentFields {
  label: string | null;
  expiryDate: string | null;
  notes: string | null;
}

export interface ParsedOdometerFields {
  odoKm: number | null;
  notes: string | null;
}

export interface ParseFieldsByCategory {
  fuel: ParsedFuelFields;
  service: ParsedServiceFields;
  insurance: ParsedDocumentFields;
  pollution: ParsedDocumentFields;
  warranty: ParsedDocumentFields;
  odometer: ParsedOdometerFields;
}

export interface ParseEntryResult<C extends ParseCategory = ParseCategory> {
  category: C;
  provider: string;
  model: string;
  fields: ParseFieldsByCategory[C];
  warnings: string[];
}
