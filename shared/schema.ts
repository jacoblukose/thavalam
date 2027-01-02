import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, numeric, boolean, timestamp, date, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD date");

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  googleId: text("google_id").unique(),
  appleId: text("apple_id").unique(),
  email: text("email").notNull(),
  name: text("name").notNull(),
  picture: text("picture"),
  alias: text("alias"),
  avatarColor: text("avatar_color"),
  currency: text("currency").notNull().default("INR"),
  timezone: text("timezone").notNull().default("Asia/Kolkata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;

export const vehicles = pgTable("vehicles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  nickname: text("nickname").notNull(),
  model: text("model").notNull(),
  year: text("year").notNull(),
  registrationNumber: text("registration_number"),
  registrationKey: text("registration_key"),
  vin: text("vin"),
  purchaseDate: date("purchase_date", { mode: "string" }), // YYYY-MM-DD ownership start date
  odoKm: integer("odo_km").notNull().default(0),
  lastServiceKm: integer("last_service_km").notNull().default(0),
  lastServiceDate: date("last_service_date", { mode: "string" }), // YYYY-MM-DD date string
  serviceIntervalKm: integer("service_interval_km").notNull().default(10000),
  serviceIntervalMonths: integer("service_interval_months").notNull().default(6),
  nextServiceKm: integer("next_service_km").notNull().default(0),
  serviceScheduleOverrides: text("service_schedule_overrides"), // JSON array of ServiceScheduleOverride
  health: integer("health").notNull().default(100),
  location: text("location").notNull().default(""),
  tags: text("tags").array().notNull().default(sql`ARRAY[]::text[]`),
  status: text("status").notNull().default("owned"),
  fuelType: text("fuel_type").notNull().default("petrol"), // petrol | diesel | electric | cng
  tankCapacity: numeric("tank_capacity"), // liters or kWh depending on fuelType
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertVehicleSchema = createInsertSchema(vehicles, {
  nickname: z.string().min(1).max(100),
  model: z.string().min(1).max(100),
  year: z.string().min(1).max(10),
  registrationNumber: z.string().max(32).nullable().optional(),
  registrationKey: z.string().max(20).nullable().optional(),
  vin: z.string().max(32).nullable().optional(),
  purchaseDate: isoDateSchema.nullable().optional(),
  lastServiceDate: isoDateSchema.nullable().optional(),
  serviceScheduleOverrides: z.string().max(16000).nullable().optional(),
  location: z.string().max(200).optional().default(""),
  status: z.enum(["owned", "sold", "scrapped"]).optional().default("owned"),
  fuelType: z.enum(["petrol", "diesel", "electric", "cng", "hybrid"]).optional().default("petrol"),
}).omit({
  id: true,
  userId: true,
  createdAt: true,
});

export type InsertVehicle = z.infer<typeof insertVehicleSchema>;
export type Vehicle = typeof vehicles.$inferSelect;

export const serviceRecords = pgTable("service_records", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  vehicleId: varchar("vehicle_id").notNull().references(() => vehicles.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  date: date("date", { mode: "string" }).notNull(),
  odometerKm: integer("odometer_km").notNull(),
  amount: integer("amount").notNull().default(0),
  workshop: text("workshop").notNull(),
  items: text("items").array().notNull().default(sql`ARRAY[]::text[]`),
  resetsInterval: boolean("resets_interval").notNull().default(true),
  fileUrl: text("file_url"),
  fileName: text("file_name"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertServiceRecordSchema = createInsertSchema(serviceRecords, {
  title: z.string().min(1).max(200),
  workshop: z.string().max(200),
  date: isoDateSchema,
  resetsInterval: z.boolean().optional(),
  fileName: z.string().max(500).nullable().optional(),
  fileUrl: z.string().max(2000).nullable().optional(),
}).omit({
  id: true,
  createdAt: true,
});

export type InsertServiceRecord = z.infer<typeof insertServiceRecordSchema>;
export type ServiceRecord = typeof serviceRecords.$inferSelect;

export const buildNotes = pgTable("build_notes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  vehicleId: varchar("vehicle_id").notNull().references(() => vehicles.id, { onDelete: "cascade" }),
  key: text("key").notNull(),
  value: text("value").notNull(),
  date: date("date", { mode: "string" }),
  cost: integer("cost"), // minor currency units (paise/cents)
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertBuildNoteSchema = createInsertSchema(buildNotes).omit({
  id: true,
  createdAt: true,
});

export type InsertBuildNote = z.infer<typeof insertBuildNoteSchema>;
export type BuildNote = typeof buildNotes.$inferSelect;

export const vehicleShares = pgTable("vehicle_shares", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  vehicleId: varchar("vehicle_id").notNull().references(() => vehicles.id, { onDelete: "cascade" }),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type VehicleShare = typeof vehicleShares.$inferSelect;

export const vehicleDocuments = pgTable("vehicle_documents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  vehicleId: varchar("vehicle_id").notNull().references(() => vehicles.id, { onDelete: "cascade" }),
  type: text("type").notNull(), // "insurance" | "puc" | "warranty"
  label: text("label"),
  expiryDate: date("expiry_date", { mode: "string" }).notNull(), // YYYY-MM-DD calendar date
  fileUrl: text("file_url"),
  fileName: text("file_name"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertVehicleDocumentSchema = createInsertSchema(vehicleDocuments, {
  type: z.enum(["insurance", "puc", "warranty"]),
  label: z.string().max(200).nullable().optional(),
  expiryDate: isoDateSchema,
  notes: z.string().max(2000).nullable().optional(),
  fileName: z.string().max(500).nullable().optional(),
  fileUrl: z.string().max(2000).nullable().optional(),
}).omit({
  id: true,
  createdAt: true,
});

export type InsertVehicleDocument = z.infer<typeof insertVehicleDocumentSchema>;
export type VehicleDocument = typeof vehicleDocuments.$inferSelect;

export const fuelLogs = pgTable("fuel_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  vehicleId: varchar("vehicle_id").notNull().references(() => vehicles.id, { onDelete: "cascade" }),
  date: date("date", { mode: "string" }).notNull(), // YYYY-MM-DD calendar date
  amount: numeric("amount").notNull(), // liters or kWh
  cost: integer("cost").notNull(), // minor currency units (paise/cents)
  odoKm: integer("odo_km").notNull(),
  fullTank: boolean("full_tank").notNull().default(false),
  station: text("station"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertFuelLogSchema = createInsertSchema(fuelLogs, {
  date: isoDateSchema,
  station: z.string().max(200).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
}).omit({
  id: true,
  createdAt: true,
});

export type InsertFuelLog = z.infer<typeof insertFuelLogSchema>;
export type FuelLog = typeof fuelLogs.$inferSelect;

export const notifications = pgTable("notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull(), // "vehicle_shared" | ...
  title: text("title").notNull(),
  message: text("message").notNull(),
  read: boolean("read").notNull().default(false),
  metadata: text("metadata"), // JSON string for extra data
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type Notification = typeof notifications.$inferSelect;

export const authTokens = pgTable("auth_tokens", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  deviceName: text("device_name"),
  expiresAt: timestamp("expires_at").notNull(),
  lastUsedAt: timestamp("last_used_at").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type AuthToken = typeof authTokens.$inferSelect;

export const pushTokens = pgTable("push_tokens", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  platform: text("platform").notNull().default("ios"), // "ios" | "android"
  deviceName: text("device_name"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertPushTokenSchema = z.object({
  token: z.string().min(1).max(500),
  platform: z.enum(["ios", "android"]).optional().default("ios"),
  deviceName: z.string().max(200).nullable().optional(),
});

export type InsertPushToken = z.infer<typeof insertPushTokenSchema>;
export type PushToken = typeof pushTokens.$inferSelect;

export const PARTNER_CATEGORIES = ["oem", "fng", "detailing", "wash", "tyre"] as const;
export type PartnerCategory = (typeof PARTNER_CATEGORIES)[number];

export const PROVIDER_ROLES = ["owner", "manager", "advisor"] as const;
export type ProviderRole = (typeof PROVIDER_ROLES)[number];

/** Normalizes any vehicle registration plate into uppercase alphanumeric lookup form. */
export function normalizePlateKey(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 15);
}

export const serviceProviders = pgTable("service_providers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ownerUserId: varchar("owner_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  category: text("category").notNull().default("fng"), // oem | fng | detailing | wash | tyre
  city: text("city").notNull().default(""),
  gstin: text("gstin"),
  contactEmail: text("contact_email"),
  whatsappNumber: text("whatsapp_number"),
  verified: boolean("verified").notNull().default(false),
  status: text("status").notNull().default("active"), // active | suspended
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertServiceProviderSchema = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.enum(PARTNER_CATEGORIES).default("fng"),
  city: z.string().trim().min(2).max(80),
  gstin: z.string().trim().max(20).nullable().optional(),
  contactEmail: z.string().trim().email().max(160).nullable().optional(),
  whatsappNumber: z.string().trim().max(24).nullable().optional(),
});

export type InsertServiceProvider = z.infer<typeof insertServiceProviderSchema>;
export type ServiceProvider = typeof serviceProviders.$inferSelect;

export const sharedBills = pgTable("shared_bills", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  providerId: varchar("provider_id").notNull().references(() => serviceProviders.id, { onDelete: "cascade" }),
  claimToken: text("claim_token").notNull().unique(),
  registrationNumber: text("registration_number").notNull(),
  registrationKey: text("registration_key").notNull(),
  vehicleModel: text("vehicle_model").notNull(),
  title: text("title").notNull(),
  date: date("date", { mode: "string" }).notNull(),
  odometerKm: integer("odometer_km").notNull().default(0),
  amount: integer("amount").notNull().default(0), // whole major units (INR)
  items: text("items").array().notNull().default(sql`ARRAY[]::text[]`),
  resetsInterval: boolean("resets_interval").notNull().default(true),
  invoiceNumber: text("invoice_number").notNull(),
  nextVisitHook: text("next_visit_hook"),
  notes: text("notes"),
  fileUrl: text("file_url"),
  fileName: text("file_name"),
  claimStatus: text("claim_status").notNull().default("unclaimed"), // unclaimed | claimed
  claimedByUserId: varchar("claimed_by_user_id").references(() => users.id, { onDelete: "set null" }),
  claimedVehicleId: varchar("claimed_vehicle_id").references(() => vehicles.id, { onDelete: "set null" }),
  claimedAt: timestamp("claimed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertSharedBillSchema = z.object({
  registrationNumber: z.string().trim().min(4).max(32),
  vehicleModel: z.string().trim().min(2).max(120),
  title: z.string().trim().min(2).max(200),
  date: isoDateSchema,
  odometerKm: z.coerce.number().int().min(0).max(2000000),
  amount: z.coerce.number().int().min(0).max(50000000),
  items: z.array(z.string().trim().min(1).max(200)).max(40).optional().default([]),
  resetsInterval: z.boolean().optional().default(true),
  invoiceNumber: z.string().trim().min(1).max(80).optional(),
  nextVisitHook: z.string().trim().max(240).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export type InsertSharedBill = z.infer<typeof insertSharedBillSchema>;
export type SharedBill = typeof sharedBills.$inferSelect;

export const providerMembers = pgTable(
  "provider_members",
  {
    id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
    providerId: varchar("provider_id").notNull().references(() => serviceProviders.id, { onDelete: "cascade" }),
    userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
    email: text("email").notNull(), // stored lowercase for email-based invites
    role: text("role").notNull().default("advisor"), // owner | manager | advisor
    invitedByUserId: varchar("invited_by_user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("provider_members_provider_email_idx").on(table.providerId, table.email),
  ],
);

export const insertProviderMemberSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(160),
  role: z.enum(PROVIDER_ROLES).default("advisor"),
});

export const updateProviderMemberSchema = z.object({
  role: z.enum(PROVIDER_ROLES),
});

export type InsertProviderMember = z.infer<typeof insertProviderMemberSchema>;
export type ProviderMember = typeof providerMembers.$inferSelect;
