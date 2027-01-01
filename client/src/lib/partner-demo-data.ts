export type ProviderCategory = "oem" | "fng" | "detailing" | "wash" | "tyre";

export type DeliverySource = "user" | "partner_portal" | "oem_api";

export type VerificationStatus = "self_logged" | "pending" | "accepted" | "declined";

export interface DemoProvider {
  id: string;
  name: string;
  category: ProviderCategory;
  city: string;
  verified: boolean;
  email: string;
  gstDemo: string;
  apiPrefix?: string;
  tagline: string;
}

export interface DemoVehicle {
  id: string;
  ownerName: string;
  ownerEmail: string;
  nickname: string;
  model: string;
  year: string;
  regNumber: string;
  passCode: string;
  vinMasked: string;
  odoKm: number;
  lastServiceKm: number;
  lastServiceDate: string;
  serviceIntervalKm: number;
  serviceIntervalMonths: number;
  nextServiceKm: number;
  fuelType: string;
  linkedProviderIds: string[];
}

export interface DemoBillAttachment {
  name: string;
  mimeType: string;
  objectUrl?: string;
  invoiceNumber: string;
  isUploadedFile: boolean;
}

export interface DemoServiceRecord {
  id: string;
  vehicleId: string;
  title: string;
  category: ProviderCategory | "general";
  date: string;
  odometerKm: number;
  amount: number; // whole INR
  workshop: string;
  providerId: string | null;
  items: string[];
  resetsInterval: boolean;
  source: DeliverySource;
  status: VerificationStatus;
  autoAdded: boolean;
  createdAt: string;
  attachment: DemoBillAttachment | null;
  notes?: string;
  nextVisitHook?: string;
}

export interface DemoNotification {
  id: string;
  vehicleId: string;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  kind: "auto_added" | "pending" | "oem_sync" | "approved" | "declined";
}

export interface DemoSharedBill {
  id: string;
  claimToken: string;
  providerId: string;
  workshop: string;
  category: ProviderCategory;
  city: string;
  vehicleModel: string;
  regNumber: string;
  regKey: string;
  title: string;
  date: string;
  odometerKm: number;
  amount: number;
  items: string[];
  resetsInterval: boolean;
  invoiceNumber: string;
  notes?: string;
  nextVisitHook?: string;
  attachmentName: string;
  attachmentMimeType: string;
  attachmentObjectUrl?: string;
  claimStatus: "unclaimed" | "claimed";
  claimedVehicleId?: string;
  claimedAt?: string;
  createdAt: string;
}

export interface DemoState {
  providers: DemoProvider[];
  vehicles: DemoVehicle[];
  records: DemoServiceRecord[];
  notifications: DemoNotification[];
  sharedBills: DemoSharedBill[];
  autoAcceptLinked: boolean;
}

export interface BillPreset {
  id: string;
  label: string;
  category: ProviderCategory;
  title: string;
  amount: number;
  odoDelta: number;
  resetsInterval: boolean;
  items: string[];
  recommendedProviderId: string;
  notes: string;
}

export const CATEGORY_META: Record<
  ProviderCategory,
  { label: string; shortLabel: string; badgeClass: string; defaultResetsInterval: boolean }
> = {
  oem: {
    label: "OEM Authorized",
    shortLabel: "OEM",
    badgeClass: "bg-[#5F7536] text-white border-[#5F7536]",
    defaultResetsInterval: true,
  },
  fng: {
    label: "FNG Mechanic",
    shortLabel: "FNG",
    badgeClass: "bg-[#EDF1E1] text-[#55692A] border-[#CFD9B5]",
    defaultResetsInterval: true,
  },
  detailing: {
    label: "Detailing Studio",
    shortLabel: "Detailing",
    badgeClass: "bg-[#F1ECE2] text-[#473C33] border-[#D2C9B8]",
    defaultResetsInterval: false,
  },
  wash: {
    label: "Wash Centre",
    shortLabel: "Wash",
    badgeClass: "bg-[#F1ECE2] text-[#473C33] border-[#D2C9B8]",
    defaultResetsInterval: false,
  },
  tyre: {
    label: "Tyre & Alignment",
    shortLabel: "Tyre",
    badgeClass: "bg-[#FAECE0] text-[#9B4E19] border-[#EFCBA9]",
    defaultResetsInterval: false,
  },
};

export const INITIAL_PROVIDERS: DemoProvider[] = [
  {
    id: "prov-honda-apex",
    name: "Apex Honda Service Center",
    category: "oem",
    city: "Bengaluru",
    verified: true,
    email: "dms@apexhonda.example",
    gstDemo: "29AABCA1234F1Z5",
    apiPrefix: "pg_live_honda_",
    tagline: "Authorized Honda DMS partner · Indiranagar",
  },
  {
    id: "prov-toyota-express",
    name: "Toyota Express Care",
    category: "oem",
    city: "Bengaluru",
    verified: true,
    email: "sync@toyotaexpress.example",
    gstDemo: "29AABCT5678G1Z2",
    apiPrefix: "pg_live_toyota_",
    tagline: "Authorized Toyota dealer · Whitefield",
  },
  {
    id: "prov-torqueworks",
    name: "TorqueWorks FNG Garage",
    category: "fng",
    city: "Bengaluru",
    verified: true,
    email: "hello@torqueworks.example",
    gstDemo: "29AABFT9981K1Z8",
    tagline: "Multi-brand independent workshop · Koramangala",
  },
  {
    id: "prov-glosslab",
    name: "GlossLab Detailing Studio",
    category: "detailing",
    city: "Bengaluru",
    verified: true,
    email: "desk@glosslab.example",
    gstDemo: "29AADCG4412P1Z1",
    tagline: "PPF, ceramic coating & interior restoration · HSR",
  },
  {
    id: "prov-foamgo",
    name: "Foam & Go Wash Hub",
    category: "wash",
    city: "Bengaluru",
    verified: false,
    email: "care@foamandgo.example",
    gstDemo: "29AAECF7720M1Z4",
    tagline: "Express foam wash & underbody clean · JP Nagar",
  },
];

export const INITIAL_VEHICLES: DemoVehicle[] = [
  {
    id: "veh-city",
    ownerName: "Aarav Nair",
    ownerEmail: "aarav.nair@example.com",
    nickname: "City ZX",
    model: "Honda City ZX CVT",
    year: "2022",
    regNumber: "KA 03 MN 4829",
    passCode: "PG-4829",
    vinMasked: "MAKGM667•N4•••829",
    odoKm: 28450,
    lastServiceKm: 20100,
    lastServiceDate: "2026-06-18",
    serviceIntervalKm: 10000,
    serviceIntervalMonths: 6,
    nextServiceKm: 30100,
    fuelType: "Petrol",
    linkedProviderIds: ["prov-honda-apex"],
  },
  {
    id: "veh-hyryder",
    ownerName: "Aarav Nair",
    ownerEmail: "aarav.nair@example.com",
    nickname: "Hyryder",
    model: "Toyota Urban Cruiser Hyryder V",
    year: "2024",
    regNumber: "KA 01 HT 2024",
    passCode: "PG-2024",
    vinMasked: "MBJHYR24•R1•••024",
    odoKm: 14200,
    lastServiceKm: 10000,
    lastServiceDate: "2026-08-09",
    serviceIntervalKm: 10000,
    serviceIntervalMonths: 12,
    nextServiceKm: 20000,
    fuelType: "Hybrid",
    linkedProviderIds: ["prov-toyota-express", "prov-glosslab"],
  },
];

export const INITIAL_RECORDS: DemoServiceRecord[] = [
  {
    id: "rec-101",
    vehicleId: "veh-city",
    title: "20,000 km Periodic Maintenance",
    category: "oem",
    date: "2026-06-18",
    odometerKm: 20100,
    amount: 7420,
    workshop: "Apex Honda Service Center",
    providerId: "prov-honda-apex",
    items: [
      "Synthetic engine oil (0W-20, 3.7L)",
      "Oil filter & drain washer",
      "AC cabin pollen filter",
      "Wheel rotation & balancing",
    ],
    resetsInterval: true,
    source: "oem_api",
    status: "accepted",
    autoAdded: true,
    createdAt: "2026-06-18T11:30:00.000Z",
    attachment: {
      name: "Honda-INV-2026-0618.pdf",
      mimeType: "application/pdf",
      invoiceNumber: "AH-BLR-26-4418",
      isUploadedFile: false,
    },
    notes: "Synced automatically via Apex Honda DMS integration.",
    nextVisitHook: "30,000 km Periodic Service due Dec 2026 · Book at Apex Honda",
  },
  {
    id: "rec-102",
    vehicleId: "veh-city",
    title: "Front Wiper Blades & Top-up",
    category: "general",
    date: "2026-09-12",
    odometerKm: 24300,
    amount: 1450,
    workshop: "Self-logged (Bosch Store)",
    providerId: null,
    items: ["Bosch Aerotwin wiper pair", "Windshield washer concentrate"],
    resetsInterval: false,
    source: "user",
    status: "self_logged",
    autoAdded: true,
    createdAt: "2026-09-12T08:15:00.000Z",
    attachment: null,
  },
  {
    id: "rec-201",
    vehicleId: "veh-hyryder",
    title: "10,000 km First Paid Service",
    category: "oem",
    date: "2026-08-09",
    odometerKm: 10000,
    amount: 5180,
    workshop: "Toyota Express Care",
    providerId: "prov-toyota-express",
    items: [
      "Toyota genuine oil & filter",
      "Hybrid battery cooling intake check",
      "Brake inspection & caliper grease",
    ],
    resetsInterval: true,
    source: "oem_api",
    status: "accepted",
    autoAdded: true,
    createdAt: "2026-08-09T14:20:00.000Z",
    attachment: {
      name: "Toyota-RO-2026-0809.pdf",
      mimeType: "application/pdf",
      invoiceNumber: "TEC-BLR-26-9082",
      isUploadedFile: false,
    },
  },
];

export const INITIAL_NOTIFICATIONS: DemoNotification[] = [
  {
    id: "notif-1",
    vehicleId: "veh-city",
    title: "Verified bill added by Apex Honda",
    message: "20,000 km Periodic Maintenance (₹7,420) synced directly to City ZX.",
    createdAt: "2026-06-18T11:30:00.000Z",
    read: true,
    kind: "oem_sync",
  },
];

export const BILL_PRESETS: BillPreset[] = [
  {
    id: "preset-honda-30k",
    label: "30k OEM Service",
    category: "oem",
    title: "30,000 km Periodic Service",
    amount: 6850,
    odoDelta: 1550,
    resetsInterval: true,
    items: [
      "Honda 0W-20 synthetic oil",
      "Oil filter & air filter element",
      "Brake fluid bleed & top-up",
      "25-point multipoint inspection",
    ],
    recommendedProviderId: "prov-honda-apex",
    notes: "Next recommended service at 40,000 km or 6 months.",
  },
  {
    id: "preset-fng-brakes",
    label: "FNG Brake Job",
    category: "fng",
    title: "Front Brake Pads & Rotor Skimming",
    amount: 4950,
    odoDelta: 220,
    resetsInterval: false,
    items: [
      "Brembo ceramic front brake pads",
      "Both front disc rotor skimming",
      "Caliper pin lubrication",
    ],
    recommendedProviderId: "prov-torqueworks",
    notes: "Replaced at 2mm remaining pad thickness. Break-in gently for 200 km.",
  },
  {
    id: "preset-detailing",
    label: "Ceramic Coat",
    category: "detailing",
    title: "1-Step Paint Correction & Ceramic Coat",
    amount: 18500,
    odoDelta: 40,
    resetsInterval: false,
    items: [
      "Decontamination clay bar wash",
      "Single-stage swirl removal polish",
      "9H ceramic coating (2 layers)",
      "Interior leather conditioning",
    ],
    recommendedProviderId: "prov-glosslab",
    notes: "Avoid automated brush washes for 7 days curing window.",
  },
  {
    id: "preset-wash",
    label: "Express Wash",
    category: "wash",
    title: "Foam Wash & Interior Vacuum",
    amount: 650,
    odoDelta: 15,
    resetsInterval: false,
    items: [
      "pH-neutral snow foam wash",
      "Underbody high-pressure rinse",
      "Interior vacuum & dashboard wipe",
    ],
    recommendedProviderId: "prov-foamgo",
    notes: "Quick maintenance wash — does not reset engine oil interval.",
  },
];

export const INITIAL_SHARED_BILLS: DemoSharedBill[] = [
  {
    id: "sb-walkin-creta",
    claimToken: "TW-7788-K9P",
    providerId: "prov-torqueworks",
    workshop: "TorqueWorks FNG Garage",
    category: "fng",
    city: "Bengaluru",
    vehicleModel: "Hyundai Creta SX",
    regNumber: "KA 05 AB 7788",
    regKey: "KA05AB7788",
    title: "40,000 km Major Service & Brakes",
    date: "2026-12-30",
    odometerKm: 39840,
    amount: 9250,
    items: [
      "Fully synthetic 5W-30 oil & filter",
      "Front brake pads replacement",
      "Cabin AC & engine air filter",
      "Wheel alignment & balancing",
    ],
    resetsInterval: true,
    invoiceNumber: "TWF-26-7788",
    notes: "Rear tyres at ~40% tread — recheck at 48,000 km.",
    nextVisitHook: "Rear tyres at ~40% tread · Recheck at 48,000 km",
    attachmentName: "TorqueWorks-TWF-26-7788.pdf",
    attachmentMimeType: "application/pdf",
    claimStatus: "unclaimed",
    createdAt: "2026-12-30T10:15:00.000Z",
  },
];

export const DEMO_STORAGE_KEY = "pg_partner_demo_v2";

export function normalizePlate(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 15);
}

export function generateClaimToken(regKey: string): string {
  const digits = regKey.slice(-4) || "0000";
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 3; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `PG-${digits}-${suffix}`;
}

export function createInitialDemoState(): DemoState {
  return {
    providers: INITIAL_PROVIDERS,
    vehicles: INITIAL_VEHICLES,
    records: INITIAL_RECORDS,
    notifications: INITIAL_NOTIFICATIONS,
    sharedBills: INITIAL_SHARED_BILLS,
    autoAcceptLinked: true,
  };
}

export function loadDemoState(): DemoState {
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return createInitialDemoState();
    const parsed = JSON.parse(raw) as DemoState;
    if (!Array.isArray(parsed.providers) || !Array.isArray(parsed.vehicles) || !Array.isArray(parsed.records)) {
      return createInitialDemoState();
    }
    return {
      ...parsed,
      sharedBills: Array.isArray(parsed.sharedBills) ? parsed.sharedBills : INITIAL_SHARED_BILLS,
      // Object URLs do not survive reloads — clear stale references cleanly.
      records: parsed.records.map((r) =>
        r.attachment?.isUploadedFile ? { ...r, attachment: { ...r.attachment, objectUrl: undefined } } : r,
      ),
    };
  } catch {
    return createInitialDemoState();
  }
}

export function saveDemoState(state: DemoState) {
  try {
    const serializable: DemoState = {
      ...state,
      records: state.records.map((r) =>
        r.attachment?.objectUrl
          ? { ...r, attachment: { ...r.attachment, objectUrl: undefined } }
          : r,
      ),
      sharedBills: state.sharedBills.map((b) =>
        b.attachmentObjectUrl ? { ...b, attachmentObjectUrl: undefined } : b,
      ),
    };
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(serializable));
  } catch {
    // Ignore storage quota errors in demo mode.
  }
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function generateInvoiceNumber(provider: DemoProvider): string {
  const prefix = provider.name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 3);
  const rand = Math.floor(1000 + Math.random() * 8999);
  return `${prefix}-26-${rand}`;
}

export function buildVehiclePassMatrix(code: string): boolean[][] {
  const size = 11;
  let hash = 2166136261;
  for (let i = 0; i < code.length; i++) {
    hash ^= code.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const paintFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        grid[r0 + r][c0 + c] = !(r === 1 && c === 1);
      }
    }
  };
  paintFinder(0, 0);
  paintFinder(0, size - 3);
  paintFinder(size - 3, 0);
  grid[1][1] = true;
  grid[1][size - 2] = true;
  grid[size - 2][1] = true;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinder =
        (r < 4 && c < 4) ||
        (r < 4 && c >= size - 4) ||
        (r >= size - 4 && c < 4);
      if (inFinder) continue;
      hash ^= r * 31 + c * 17;
      hash = Math.imul(hash, 16777619);
      grid[r][c] = (hash >>> 0) % 2 === 0;
    }
  }
  return grid;
}
