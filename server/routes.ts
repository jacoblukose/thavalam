import type { Express, Request, Response, NextFunction, RequestHandler } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import { z } from "zod";
import { storage } from "./storage";
import { isoDateSchema, insertVehicleSchema, insertServiceRecordSchema, insertVehicleDocumentSchema, insertFuelLogSchema, insertPushTokenSchema, normalizePlateKey, type ServiceRecord } from "@shared/schema";
import {
  computeSyncedVehicleFields,
  parseScheduleOverrides,
  parseToIsoDate,
  serializeScheduleOverrides,
  shouldAdvanceOdometer,
} from "@shared/service-schedule";
export { shouldAdvanceOdometer };
import { fromError } from "zod-validation-error";
import { uploadToSupabase, deleteFromSupabase, createSignedUrl, downloadFromSupabase, extractObjectPath } from "./supabase-storage";
import { isRequestAuthenticated } from "./mobile-tokens";
import { sendPushToUser } from "./push-notifications";
import { registerPartnerRoutes } from "./partner-routes";
import {
  RECEIPT_MAX_BYTES,
  SUPPORTED_PARSE_CATEGORIES,
  ReceiptParseError,
  consumeDailyScanLimit,
  isSupportedParseCategory,
  parseReceiptEntry,
} from "./receipt-parser";
import crypto from "crypto";
import path from "path";

const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
];

// Magic bytes for file type validation
const MAGIC_BYTES: Record<string, number[][]> = {
  "application/pdf": [[0x25, 0x50, 0x44, 0x46]], // %PDF
  "image/jpeg": [[0xFF, 0xD8, 0xFF]],
  "image/png": [[0x89, 0x50, 0x4E, 0x47]],
  "image/webp": [[0x52, 0x49, 0x46, 0x46]], // RIFF
};

function validateMagicBytes(buffer: Buffer, mimetype: string): boolean {
  const signatures = MAGIC_BYTES[mimetype];
  if (!signatures) return false;
  return signatures.some((sig) =>
    sig.every((byte, i) => buffer[i] === byte)
  );
}

function sanitizeDownloadFilename(filename: string | null | undefined): string {
  const cleaned = (filename || "document")
    .replace(/[\r\n"\\\/]/g, "_")
    .replace(/[^a-zA-Z0-9._ -]/g, "_")
    .trim()
    .slice(0, 120);
  return cleaned || "document";
}

function sanitizeFilename(filename: string): string {
  // Extract extension, generate random name
  const ext = path.extname(filename).toLowerCase().replace(/[^a-z0-9.]/g, "");
  const safe = crypto.randomBytes(8).toString("hex");
  return `${safe}${ext}`;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`File type ${file.mimetype} not allowed. Accepted: PDF, JPEG, PNG, WebP`));
    }
  },
});

const receiptUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: RECEIPT_MAX_BYTES },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`File type ${file.mimetype} not allowed. Accepted: PDF, JPEG, PNG, WebP`));
    }
  },
});

function isOwnedStoragePath(
  fileUrlOrPath: string,
  vehicle: { id: string; userId: string },
): boolean {
  const objectPath = extractObjectPath(fileUrlOrPath);
  if (!objectPath || !vehicle.userId || !vehicle.id) return false;
  return objectPath.startsWith(`${vehicle.userId}/${vehicle.id}/`);
}

function requireVehicleOwnerMiddleware(errorMessage: string): RequestHandler {
  return async (req, res, next) => {
    try {
      const vehicleId = String(req.params.vehicleId);
      if (!(await storage.isVehicleOwner(vehicleId, req.user!.id))) {
        return res.status(403).json({ error: errorMessage });
      }
      next();
    } catch (error) {
      console.error("Ownership check error:", error);
      res.status(500).json({ error: "Failed to verify vehicle ownership" });
    }
  };
}

function handleDocumentUpload(req: Request, res: Response, next: NextFunction) {
  (upload.single("file") as RequestHandler)(req, res, (err: any) => {
    if (err) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ error: "File exceeds maximum size of 10 MB" });
      }
      return res.status(400).json({ error: err.message || "Invalid upload" });
    }
    next();
  });
}

function clearUploadedFileBuffer(req: any): void {
  if (req.file) {
    req.file.buffer = undefined;
  }
}

const MAX_SERVICE_ITEMS = 50;
const MAX_SERVICE_ITEM_LEN = 200;

const buildNoteSchema = z.object({
  key: z.string().min(1).max(200),
  value: z.string().max(2000),
  date: isoDateSchema.nullable().optional(),
  cost: z.number().int().nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});

function normalizeRequiredDate(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  return parseToIsoDate(trimmed) ?? trimmed;
}

function normalizeOptionalDate(value: unknown): unknown {
  if (value === undefined || value === null) return value;
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return parseToIsoDate(trimmed) ?? trimmed;
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!isRequestAuthenticated(req)) {
    return res.status(401).json({ error: "Not authenticated" });
  }
  next();
}

async function advanceVehicleOdometerIfHigher(
  vehicleId: string,
  userId: string,
  incomingOdoKm: number | null | undefined,
): Promise<void> {
  if (typeof incomingOdoKm !== "number" || !Number.isFinite(incomingOdoKm) || incomingOdoKm <= 0) {
    return;
  }
  const vehicle = await storage.getVehicle(vehicleId, userId);
  if (vehicle && shouldAdvanceOdometer(vehicle.odoKm, incomingOdoKm)) {
    await storage.updateVehicle(vehicleId, userId, { odoKm: Math.round(incomingOdoKm) });
  }
}

async function syncVehicleServiceSchedule(
  vehicleId: string,
  userId: string,
  options?: { recomputeLastService?: boolean },
): Promise<void> {
  const vehicle = await storage.getVehicle(vehicleId, userId);
  if (!vehicle) return;
  const records = (await storage.getServiceRecords(vehicleId)) ?? [];
  const synced = computeSyncedVehicleFields(vehicle, records, new Date(), options);
  await storage.updateVehicle(vehicleId, userId, synced);
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Public anonymous aggregate stats (cached 60s, no PII)
  let publicStatsCache: { data: { users: number; vehicles: number; entries: number }; expiresAt: number } | null = null;
  app.get("/api/stats", async (_req, res) => {
    try {
      const now = Date.now();
      if (!publicStatsCache || publicStatsCache.expiresAt <= now) {
        const data = await storage.getPublicStats();
        publicStatsCache = { data, expiresAt: now + 60_000 };
      }
      res.set("Cache-Control", "public, max-age=60");
      res.json(publicStatsCache.data);
    } catch (err) {
      console.error("Error fetching public stats:", err instanceof Error ? err.message : "unknown error");
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  // All vehicle routes require auth
  app.use("/api/vehicles", requireAuth as RequestHandler);

  // Non-vehicle API routes that also need auth
  app.use("/api/documents", requireAuth as RequestHandler);
  app.use("/api/notifications", requireAuth as RequestHandler);
  app.use("/api/parse-entry", requireAuth as RequestHandler);

  // Ephemeral receipt parsing (never stores uploaded image)
  app.post("/api/parse-entry", (req, res, next) => {
    (receiptUpload.single("file") as RequestHandler)(req, res, (err: any) => {
      if (err) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(413).json({
            error: `Receipt file exceeds maximum size of ${RECEIPT_MAX_BYTES / (1024 * 1024)} MB`,
          });
        }
        return res.status(400).json({ error: err.message || "Invalid upload" });
      }
      next();
    });
  }, async (req: any, res) => {
    try {
      const category = req.body?.category;
      if (!isSupportedParseCategory(category)) {
        return res.status(400).json({
          error: `Unsupported category. Supported: ${SUPPORTED_PARSE_CATEGORIES.join(", ")}`,
        });
      }
      if (!req.file) {
        return res.status(400).json({ error: "file is required" });
      }
      if (!validateMagicBytes(req.file.buffer, req.file.mimetype)) {
        return res.status(400).json({ error: "File content does not match declared type" });
      }

      const daily = consumeDailyScanLimit(req.user!.id, { email: req.user?.email });
      if (!daily.allowed) {
        return res.status(429).json({
          error: `Daily scan limit reached (${daily.limit} scans/day). You can still upload and enter details manually.`,
        });
      }

      const result = await parseReceiptEntry(
        {
          buffer: req.file.buffer,
          mimeType: req.file.mimetype,
          fileName: req.file.originalname,
        },
        category,
      );
      res.json(result);
    } catch (err) {
      if (err instanceof ReceiptParseError) {
        return res.status(err.status).json({ error: err.message });
      }
      console.error("Receipt parse error:", err instanceof Error ? err.message : "unknown error");
      res.status(500).json({ error: "Failed to parse receipt" });
    } finally {
      // Release ephemeral file buffer promptly after parsing.
      if (req.file) {
        req.file.buffer = undefined;
      }
    }
  });

  // Vehicles
  app.get("/api/vehicles", async (req, res) => {
    try {
      const vehicles = await storage.getVehicles(req.user!.id);
      res.json(vehicles);
    } catch (error) {
      console.error("Error fetching vehicles:", error);
      res.status(500).json({ error: "Failed to fetch vehicles" });
    }
  });

  app.get("/api/vehicles/:id", async (req, res) => {
    try {
      const vehicle = await storage.getVehicle(req.params.id, req.user!.id);
      if (!vehicle) {
        return res.status(404).json({ error: "Vehicle not found" });
      }
      res.json(vehicle);
    } catch (error) {
      console.error("Error fetching vehicle:", error);
      res.status(500).json({ error: "Failed to fetch vehicle" });
    }
  });

  app.post("/api/vehicles", async (req, res) => {
    try {
      const rawVehicleBody = req.body ?? {};
      const result = insertVehicleSchema.safeParse({
        ...rawVehicleBody,
        ...(rawVehicleBody.purchaseDate !== undefined
          ? { purchaseDate: normalizeOptionalDate(rawVehicleBody.purchaseDate) }
          : {}),
        ...(rawVehicleBody.lastServiceDate !== undefined
          ? { lastServiceDate: normalizeOptionalDate(rawVehicleBody.lastServiceDate) }
          : {}),
      });
      if (!result.success) {
        return res.status(400).json({ error: fromError(result.error).toString() });
      }
      const cleanData = {
        ...result.data,
        ...(result.data.registrationNumber !== undefined
          ? {
              registrationNumber: result.data.registrationNumber?.trim()
                ? result.data.registrationNumber.trim().toUpperCase()
                : null,
              registrationKey: result.data.registrationNumber?.trim()
                ? normalizePlateKey(result.data.registrationNumber)
                : null,
            }
          : {}),
        ...(result.data.vin !== undefined
          ? {
              vin: result.data.vin?.trim()
                ? result.data.vin.trim().toUpperCase()
                : null,
            }
          : {}),
        ...(result.data.serviceScheduleOverrides !== undefined
          ? {
              serviceScheduleOverrides: serializeScheduleOverrides(
                parseScheduleOverrides(result.data.serviceScheduleOverrides),
              ),
            }
          : {}),
      };
      const synced = computeSyncedVehicleFields(
        {
          year: cleanData.year,
          purchaseDate: cleanData.purchaseDate ?? null,
          odoKm: cleanData.odoKm ?? 0,
          lastServiceKm: cleanData.lastServiceKm ?? 0,
          lastServiceDate: cleanData.lastServiceDate ?? null,
          serviceIntervalKm: cleanData.serviceIntervalKm ?? 10000,
          serviceIntervalMonths: cleanData.serviceIntervalMonths ?? 6,
          nextServiceKm: cleanData.nextServiceKm ?? 0,
          serviceScheduleOverrides: cleanData.serviceScheduleOverrides ?? null,
        },
        [],
      );
      const vehicle = await storage.createVehicle(req.user!.id, {
        ...cleanData,
        nextServiceKm: synced.nextServiceKm,
      });
      res.status(201).json(vehicle);
    } catch (error) {
      console.error("Error creating vehicle:", error);
      res.status(500).json({ error: "Failed to create vehicle" });
    }
  });

  app.patch("/api/vehicles/:id", async (req, res) => {
    try {
      const isOwner = await storage.isVehicleOwner(req.params.id, req.user!.id);
      if (!isOwner) {
        return res.status(403).json({ error: "Only the owner can update a vehicle" });
      }
      const rawVehicleUpdates = req.body ?? {};
      const result = insertVehicleSchema.partial().safeParse({
        ...rawVehicleUpdates,
        ...(rawVehicleUpdates.purchaseDate !== undefined
          ? { purchaseDate: normalizeOptionalDate(rawVehicleUpdates.purchaseDate) }
          : {}),
        ...(rawVehicleUpdates.lastServiceDate !== undefined
          ? { lastServiceDate: normalizeOptionalDate(rawVehicleUpdates.lastServiceDate) }
          : {}),
      });
      if (!result.success) {
        return res.status(400).json({ error: fromError(result.error).toString() });
      }
      const cleanUpdates = {
        ...result.data,
        ...(result.data.registrationNumber !== undefined
          ? {
              registrationNumber: result.data.registrationNumber?.trim()
                ? result.data.registrationNumber.trim().toUpperCase()
                : null,
              registrationKey: result.data.registrationNumber?.trim()
                ? normalizePlateKey(result.data.registrationNumber)
                : null,
            }
          : {}),
        ...(result.data.vin !== undefined
          ? {
              vin: result.data.vin?.trim()
                ? result.data.vin.trim().toUpperCase()
                : null,
            }
          : {}),
        ...(result.data.serviceScheduleOverrides !== undefined
          ? {
              serviceScheduleOverrides: serializeScheduleOverrides(
                parseScheduleOverrides(result.data.serviceScheduleOverrides),
              ),
            }
          : {}),
      };
      const touchesSchedule =
        cleanUpdates.year !== undefined ||
        cleanUpdates.purchaseDate !== undefined ||
        cleanUpdates.odoKm !== undefined ||
        cleanUpdates.lastServiceKm !== undefined ||
        cleanUpdates.lastServiceDate !== undefined ||
        cleanUpdates.serviceIntervalKm !== undefined ||
        cleanUpdates.serviceIntervalMonths !== undefined ||
        cleanUpdates.serviceScheduleOverrides !== undefined;

      const vehicle = await storage.updateVehicle(req.params.id, req.user!.id, cleanUpdates);
      if (!vehicle) {
        return res.status(404).json({ error: "Vehicle not found" });
      }
      if (touchesSchedule) {
        const records = (await storage.getServiceRecords(req.params.id)) ?? [];
        const synced = computeSyncedVehicleFields(vehicle, records);
        if (
          synced.nextServiceKm !== vehicle.nextServiceKm ||
          synced.lastServiceKm !== vehicle.lastServiceKm ||
          synced.lastServiceDate !== vehicle.lastServiceDate
        ) {
          const updated = await storage.updateVehicle(req.params.id, req.user!.id, {
            nextServiceKm: synced.nextServiceKm,
            lastServiceKm: synced.lastServiceKm,
            lastServiceDate: synced.lastServiceDate,
          });
          return res.json(updated ?? vehicle);
        }
      }
      res.json(vehicle);
    } catch (error) {
      console.error("Error updating vehicle:", error);
      res.status(500).json({ error: "Failed to update vehicle" });
    }
  });

  app.delete("/api/vehicles/:id", async (req, res) => {
    try {
      const isOwner = await storage.isVehicleOwner(req.params.id, req.user!.id);
      if (!isOwner) {
        return res.status(403).json({ error: "Only the owner can delete a vehicle" });
      }
      const [docs, services] = await Promise.all([
        storage.getDocuments(req.params.id),
        storage.getServiceRecords(req.params.id),
      ]);
      const fileUrls = [...(docs ?? []), ...(services ?? [])]
        .map((entry) => entry.fileUrl)
        .filter((url): url is string => typeof url === "string" && url.length > 0);
      if (fileUrls.length > 0) {
        const results = await Promise.allSettled(fileUrls.map((url) => deleteFromSupabase(url)));
        for (const result of results) {
          if (result.status === "rejected") {
            console.error("Failed to delete file during vehicle deletion:", result.reason);
          }
        }
      }
      await storage.deleteVehicle(req.params.id, req.user!.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting vehicle:", error);
      res.status(500).json({ error: "Failed to delete vehicle" });
    }
  });

  // Service Records — verify vehicle belongs to user
  app.get("/api/vehicles/:vehicleId/services", async (req, res) => {
    try {
      const vehicle = await storage.getVehicle(req.params.vehicleId, req.user!.id);
      if (!vehicle) {
        return res.status(404).json({ error: "Vehicle not found" });
      }
      const records = await storage.getServiceRecords(req.params.vehicleId);
      res.json(records);
    } catch (error) {
      console.error("Error fetching service records:", error);
      res.status(500).json({ error: "Failed to fetch service records" });
    }
  });

  function parseServiceItemsInput(rawItems: unknown): { items: string[] } | { error: string } {
    const sanitize = (arr: unknown[]): string[] =>
      arr
        .filter((item): item is string => typeof item === "string")
        .map((s) => s.trim().slice(0, MAX_SERVICE_ITEM_LEN))
        .filter(Boolean)
        .slice(0, MAX_SERVICE_ITEMS);

    if (Array.isArray(rawItems)) return { items: sanitize(rawItems) };
    if (typeof rawItems === "string" && rawItems.trim()) {
      const trimmed = rawItems.trim();
      if (trimmed.startsWith("[")) {
        try {
          const parsed = JSON.parse(trimmed);
          return { items: sanitize(parsed) };
        } catch {
          return { error: "items must be valid JSON" };
        }
      }
      return { items: sanitize(trimmed.split(",")) };
    }
    return { items: [] };
  }

  function coerceServiceNumber(val: unknown): unknown {
    return typeof val === "string" ? parseInt(val, 10) || 0 : val;
  }

  async function uploadServiceBill(
    file: any,
    userId: string,
    vehicleId: string,
  ): Promise<{ fileUrl: string; fileName: string } | { error: string }> {
    if (!validateMagicBytes(file.buffer, file.mimetype)) {
      return { error: "File content does not match declared type" };
    }
    const fileName: string = file.originalname;
    const fileUrl = await uploadToSupabase(
      file.buffer,
      `${userId}/${vehicleId}/services/${Date.now()}-${sanitizeFilename(fileName)}`,
      file.mimetype,
    );
    return { fileUrl, fileName };
  }

  app.post(
    "/api/vehicles/:vehicleId/services",
    requireVehicleOwnerMiddleware("Only the owner can add service records"),
    handleDocumentUpload,
    async (req: any, res) => {
      let uploadedFileUrl: string | null = null;
      try {
        const raw = req.body ?? {};
        const parsedItems = parseServiceItemsInput(raw.items);
        if ("error" in parsedItems) {
          return res.status(400).json({ error: parsedItems.error });
        }

        // Validate non-file fields explicitly BEFORE uploading so clients can never
        // inject fileUrl/fileName or orphan files in storage on invalid payloads.
        const baseResult = insertServiceRecordSchema
          .omit({ fileUrl: true, fileName: true })
          .safeParse({
            vehicleId: req.params.vehicleId,
            title: raw.title,
            date: typeof raw.date === "string" ? (parseToIsoDate(raw.date) ?? raw.date) : raw.date,
            workshop: raw.workshop,
            odometerKm: coerceServiceNumber(raw.odometerKm),
            amount: raw.amount !== undefined && raw.amount !== "" ? coerceServiceNumber(raw.amount) : 0,
            items: parsedItems.items,
            ...(raw.resetsInterval !== undefined
              ? { resetsInterval: raw.resetsInterval === true || raw.resetsInterval === "true" }
              : {}),
          });
        if (!baseResult.success) {
          return res.status(400).json({ error: fromError(baseResult.error).toString() });
        }

        let fileFields: { fileUrl: string; fileName: string } | Record<string, never> = {};
        if (req.file) {
          const uploaded = await uploadServiceBill(req.file, req.user!.id, req.params.vehicleId);
          if ("error" in uploaded) return res.status(400).json(uploaded);
          uploadedFileUrl = uploaded.fileUrl;
          fileFields = uploaded;
        }

        const record = await storage.createServiceRecord({
          ...baseResult.data,
          fileUrl: fileFields.fileUrl ?? null,
          fileName: fileFields.fileName ?? null,
        });
        uploadedFileUrl = null;
        await syncVehicleServiceSchedule(req.params.vehicleId, req.user!.id);
        res.status(201).json(record);
      } catch (error) {
        if (uploadedFileUrl) {
          deleteFromSupabase(uploadedFileUrl).catch((err) =>
            console.error("Failed to clean up orphaned service bill file:", err),
          );
        }
        console.error("Error creating service record:", error);
        res.status(500).json({ error: "Failed to create service record" });
      } finally {
        clearUploadedFileBuffer(req);
      }
    },
  );

  app.get("/api/vehicles/:vehicleId/services/:serviceId/file", async (req, res) => {
    try {
      const vehicle = await storage.getVehicle(req.params.vehicleId, req.user!.id);
      if (!vehicle) {
        return res.status(404).json({ error: "Vehicle not found" });
      }
      const records = await storage.getServiceRecords(req.params.vehicleId);
      const record = records.find((r) => r.id === req.params.serviceId);
      if (!record || !record.fileUrl || !isOwnedStoragePath(record.fileUrl, vehicle)) {
        return res.status(404).json({ error: "Service bill file not found" });
      }
      const { buffer, contentType } = await downloadFromSupabase(record.fileUrl);
      const safeContentType = ALLOWED_MIME_TYPES.includes(contentType)
        ? contentType
        : "application/octet-stream";
      const safeFileName = sanitizeDownloadFilename(record.fileName);

      res.setHeader("Content-Type", safeContentType);
      res.setHeader("Content-Length", String(buffer.length));
      res.setHeader("Content-Disposition", `inline; filename="${safeFileName}"`);
      res.setHeader("Cache-Control", "private, no-store");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.send(buffer);
    } catch (error) {
      console.error("Error proxying service bill file:", error instanceof Error ? error.message : "unknown error");
      res.status(500).json({ error: "Failed to load service bill file" });
    }
  });

  app.get("/api/vehicles/:vehicleId/services/:serviceId/url", async (req, res) => {
    try {
      const vehicle = await storage.getVehicle(req.params.vehicleId, req.user!.id);
      if (!vehicle) {
        return res.status(404).json({ error: "Vehicle not found" });
      }
      const records = await storage.getServiceRecords(req.params.vehicleId);
      const record = records.find((r) => r.id === req.params.serviceId);
      if (!record || !record.fileUrl || !isOwnedStoragePath(record.fileUrl, vehicle)) {
        return res.status(404).json({ error: "Service bill file not found" });
      }
      const expiresIn = 300;
      const url = await createSignedUrl(record.fileUrl, expiresIn);
      res.json({ url, expiresIn, fileName: record.fileName });
    } catch (error) {
      console.error("Error generating signed service bill URL:", error);
      res.status(500).json({ error: "Failed to generate service bill URL" });
    }
  });

  app.patch(
    "/api/vehicles/:vehicleId/services/:serviceId",
    requireVehicleOwnerMiddleware("Only the owner can update service records"),
    handleDocumentUpload,
    async (req: any, res) => {
      let uploadedFileUrl: string | null = null;
      try {
        const raw = req.body ?? {};
        const touchesFile = Boolean(req.file || raw.removeFile === "true" || raw.removeFile === true);
        let existing: ServiceRecord | undefined;
        if (touchesFile) {
          const existingList = (await storage.getServiceRecords(req.params.vehicleId)) ?? [];
          existing = existingList.find((r) => r.id === req.params.serviceId);
          if (!existing) {
            return res.status(404).json({ error: "Service record not found" });
          }
        }
        const updates: Record<string, unknown> = {};
        if (raw.title !== undefined) updates.title = raw.title;
        if (raw.date !== undefined) {
          updates.date = typeof raw.date === "string" ? (parseToIsoDate(raw.date) ?? raw.date) : raw.date;
        }
        if (raw.workshop !== undefined) updates.workshop = raw.workshop;
        if (raw.odometerKm !== undefined) updates.odometerKm = coerceServiceNumber(raw.odometerKm);
        if (raw.amount !== undefined && raw.amount !== "") updates.amount = coerceServiceNumber(raw.amount);
        if (raw.items !== undefined) {
          const parsedItems = parseServiceItemsInput(raw.items);
          if ("error" in parsedItems) {
            return res.status(400).json({ error: parsedItems.error });
          }
          updates.items = parsedItems.items;
        }
        if (raw.resetsInterval !== undefined) {
          updates.resetsInterval = raw.resetsInterval === true || raw.resetsInterval === "true";
        }

        // Validate non-file fields before uploading replacement file.
        const baseResult = insertServiceRecordSchema
          .omit({ vehicleId: true, fileUrl: true, fileName: true })
          .partial()
          .safeParse(updates);
        if (!baseResult.success) {
          return res.status(400).json({ error: fromError(baseResult.error).toString() });
        }

        const dbUpdates: Record<string, unknown> = { ...baseResult.data };
        let oldFileToDelete: string | null = null;
        if (req.file) {
          const uploaded = await uploadServiceBill(req.file, req.user!.id, req.params.vehicleId);
          if ("error" in uploaded) return res.status(400).json(uploaded);
          uploadedFileUrl = uploaded.fileUrl;
          dbUpdates.fileUrl = uploaded.fileUrl;
          dbUpdates.fileName = uploaded.fileName;
          if (existing?.fileUrl) oldFileToDelete = existing.fileUrl;
        } else if (touchesFile) {
          dbUpdates.fileUrl = null;
          dbUpdates.fileName = null;
          if (existing?.fileUrl) oldFileToDelete = existing.fileUrl;
        }

        const record = await storage.updateServiceRecord(req.params.serviceId, req.params.vehicleId, dbUpdates);
        if (!record) {
          if (uploadedFileUrl) {
            deleteFromSupabase(uploadedFileUrl).catch((err) =>
              console.error("Failed to clean up orphaned service bill file:", err),
            );
          }
          return res.status(404).json({ error: "Service record not found" });
        }
        uploadedFileUrl = null;
        if (oldFileToDelete) {
          deleteFromSupabase(oldFileToDelete).catch((err) =>
            console.error("Failed to delete old service bill file:", err),
          );
        }
        await syncVehicleServiceSchedule(req.params.vehicleId, req.user!.id, {
          recomputeLastService: true,
        });
        res.json(record);
      } catch (error) {
        if (uploadedFileUrl) {
          deleteFromSupabase(uploadedFileUrl).catch((err) =>
            console.error("Failed to clean up orphaned service bill file:", err),
          );
        }
        console.error("Error updating service record:", error);
        res.status(500).json({ error: "Failed to update service record" });
      } finally {
        clearUploadedFileBuffer(req);
      }
    },
  );

  app.delete("/api/vehicles/:vehicleId/services/:serviceId", async (req, res) => {
    try {
      if (!(await storage.isVehicleOwner(req.params.vehicleId, req.user!.id))) {
        return res.status(403).json({ error: "Only the owner can delete service records" });
      }
      const existingList = (await storage.getServiceRecords(req.params.vehicleId)) ?? [];
      const existing = existingList.find((r) => r.id === req.params.serviceId);
      const deleted = await storage.deleteServiceRecord(req.params.serviceId, req.params.vehicleId);
      if (!deleted) {
        return res.status(404).json({ error: "Service record not found" });
      }
      if (existing?.fileUrl) {
        deleteFromSupabase(existing.fileUrl).catch((err) =>
          console.error("Failed to delete service bill file:", err),
        );
      }
      await syncVehicleServiceSchedule(req.params.vehicleId, req.user!.id, {
        recomputeLastService: true,
      });
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting service record:", error);
      res.status(500).json({ error: "Failed to delete service record" });
    }
  });

  // Build Notes — verify vehicle belongs to user
  app.get("/api/vehicles/:vehicleId/notes", async (req, res) => {
    try {
      const vehicle = await storage.getVehicle(req.params.vehicleId, req.user!.id);
      if (!vehicle) {
        return res.status(404).json({ error: "Vehicle not found" });
      }
      const notes = await storage.getBuildNotes(req.params.vehicleId);
      res.json(notes);
    } catch (error) {
      console.error("Error fetching build notes:", error);
      res.status(500).json({ error: "Failed to fetch build notes" });
    }
  });

  app.put("/api/vehicles/:vehicleId/notes", async (req, res) => {
    try {
      if (!(await storage.isVehicleOwner(req.params.vehicleId, req.user!.id))) {
        return res.status(403).json({ error: "Only the owner can update build notes" });
      }
      if (!Array.isArray(req.body)) {
        return res.status(400).json({ error: "Expected array of notes" });
      }
      const normalizedNotes = req.body.map((n: unknown) =>
        n && typeof n === "object" && "date" in n
          ? { ...(n as Record<string, unknown>), date: normalizeOptionalDate((n as Record<string, unknown>).date) }
          : n,
      );
      const parsed = z.array(buildNoteSchema).safeParse(normalizedNotes);
      if (!parsed.success) {
        return res.status(400).json({ error: fromError(parsed.error).toString() });
      }
      const notes = await storage.upsertBuildNotes(req.params.vehicleId, parsed.data);
      res.json(notes);
    } catch (error) {
      console.error("Error upserting build notes:", error);
      res.status(500).json({ error: "Failed to upsert build notes" });
    }
  });

  // Sharing — owner only
  app.get("/api/vehicles/:vehicleId/shares", async (req, res) => {
    try {
      const isOwner = await storage.isVehicleOwner(req.params.vehicleId, req.user!.id);
      if (!isOwner) {
        return res.status(403).json({ error: "Only the owner can manage sharing" });
      }
      const shares = await storage.getShares(req.params.vehicleId);
      res.json(shares);
    } catch (error) {
      console.error("Error fetching shares:", error);
      res.status(500).json({ error: "Failed to fetch shares" });
    }
  });

  app.post("/api/vehicles/:vehicleId/shares", async (req, res) => {
    try {
      const isOwner = await storage.isVehicleOwner(req.params.vehicleId, req.user!.id);
      if (!isOwner) {
        return res.status(403).json({ error: "Only the owner can manage sharing" });
      }
      const { email } = req.body;
      if (!email || typeof email !== "string") {
        return res.status(400).json({ error: "Email is required" });
      }
      const targetUser = await storage.findUserByEmail(email.trim().toLowerCase());
      if (!targetUser) {
        return res.status(404).json({ error: "No user found with that email. They need to sign in at least once first." });
      }
      if (targetUser.id === req.user!.id) {
        return res.status(400).json({ error: "You can't share with yourself" });
      }
      const share = await storage.shareVehicle(req.params.vehicleId, targetUser.id);
      // Notify the target user
      const vehicle = await storage.getVehicle(req.params.vehicleId, req.user!.id);
      const vehicleLabel = vehicle?.nickname || vehicle?.model || "a vehicle";
      const shareMessage = `${req.user!.name} shared "${vehicleLabel}" with you.`;
      await storage.createNotification(
        targetUser.id,
        "vehicle_shared",
        "Vehicle shared with you",
        shareMessage,
      );
      // Best-effort Expo Push notification (never fail share request on push errors)
      sendPushToUser(storage, targetUser.id, {
        title: "Vehicle shared with you",
        body: shareMessage,
        data: { type: "vehicle_shared", vehicleId: req.params.vehicleId },
      }).catch((pushErr) => {
        console.error("Push notification send failed:", pushErr);
      });
      res.status(201).json({ ...share, email: targetUser.email, name: targetUser.name, picture: targetUser.picture });
    } catch (error) {
      console.error("Error sharing vehicle:", error);
      res.status(500).json({ error: "Failed to share vehicle" });
    }
  });

  app.delete("/api/vehicles/:vehicleId/shares/:userId", async (req, res) => {
    try {
      const isOwner = await storage.isVehicleOwner(req.params.vehicleId, req.user!.id);
      if (!isOwner) {
        return res.status(403).json({ error: "Only the owner can manage sharing" });
      }
      await storage.unshareVehicle(req.params.vehicleId, req.params.userId);
      res.status(204).send();
    } catch (error) {
      console.error("Error unsharing vehicle:", error);
      res.status(500).json({ error: "Failed to unshare vehicle" });
    }
  });

  // Documents — verify vehicle belongs to user
  app.get("/api/vehicles/:vehicleId/documents", async (req, res) => {
    try {
      const vehicle = await storage.getVehicle(req.params.vehicleId, req.user!.id);
      if (!vehicle) {
        return res.status(404).json({ error: "Vehicle not found" });
      }
      const docs = await storage.getDocuments(req.params.vehicleId);
      res.json(docs);
    } catch (error) {
      console.error("Error fetching documents:", error);
      res.status(500).json({ error: "Failed to fetch documents" });
    }
  });

  // All documents for user (for landing page alerts)
  app.get("/api/documents", async (req, res) => {
    try {
      const docs = await storage.getDocumentsByUser(req.user!.id);
      res.json(docs);
    } catch (error) {
      console.error("Error fetching all documents:", error);
      res.status(500).json({ error: "Failed to fetch documents" });
    }
  });

  app.post(
    "/api/vehicles/:vehicleId/documents",
    requireVehicleOwnerMiddleware("Only the owner can add documents"),
    handleDocumentUpload,
    async (req: any, res) => {
      let uploadedFileUrl: string | null = null;
      try {
        // Validate non-file fields before uploading to prevent orphaned PII files in storage.
        const baseResult = insertVehicleDocumentSchema
          .omit({ fileUrl: true, fileName: true })
          .safeParse({
            vehicleId: req.params.vehicleId,
            type: req.body?.type,
            label: req.body?.label || null,
            expiryDate: normalizeRequiredDate(req.body?.expiryDate),
            notes: req.body?.notes || null,
          });
        if (!baseResult.success) {
          return res.status(400).json({ error: fromError(baseResult.error).toString() });
        }

        let fileUrl: string | null = null;
        let fileName: string | null = null;

        if (req.file) {
          if (!validateMagicBytes(req.file.buffer, req.file.mimetype)) {
            return res.status(400).json({ error: "File content does not match declared type" });
          }
          const originalName: string = req.file.originalname;
          const safeName = sanitizeFilename(originalName);
          fileUrl = await uploadToSupabase(
            req.file.buffer,
            `${req.user!.id}/${req.params.vehicleId}/${Date.now()}-${safeName}`,
            req.file.mimetype,
          );
          uploadedFileUrl = fileUrl;
          fileName = originalName;
        }

        const doc = await storage.createDocument({
          ...baseResult.data,
          fileUrl,
          fileName,
        });
        uploadedFileUrl = null;
        res.status(201).json(doc);
      } catch (error: any) {
        if (uploadedFileUrl) {
          deleteFromSupabase(uploadedFileUrl).catch((err) =>
            console.error("Failed to clean up orphaned document file:", err),
          );
        }
        if (error?.message?.includes("File type")) {
          return res.status(400).json({ error: error.message });
        }
        console.error("Error creating document:", error);
        res.status(500).json({ error: "Failed to create document" });
      } finally {
        clearUploadedFileBuffer(req);
      }
    },
  );

  app.get("/api/vehicles/:vehicleId/documents/:docId/file", async (req, res) => {
    try {
      const vehicle = await storage.getVehicle(req.params.vehicleId, req.user!.id);
      if (!vehicle) {
        return res.status(404).json({ error: "Vehicle not found" });
      }
      const docs = await storage.getDocuments(req.params.vehicleId);
      const doc = docs.find((d) => d.id === req.params.docId);
      if (!doc || !doc.fileUrl || !isOwnedStoragePath(doc.fileUrl, vehicle)) {
        return res.status(404).json({ error: "Document file not found" });
      }

      const { buffer, contentType } = await downloadFromSupabase(doc.fileUrl);
      const safeContentType = ALLOWED_MIME_TYPES.includes(contentType)
        ? contentType
        : "application/octet-stream";
      const safeFileName = sanitizeDownloadFilename(doc.fileName);

      res.setHeader("Content-Type", safeContentType);
      res.setHeader("Content-Length", String(buffer.length));
      res.setHeader("Content-Disposition", `inline; filename="${safeFileName}"`);
      res.setHeader("Cache-Control", "private, no-store");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.send(buffer);
    } catch (error) {
      console.error("Error proxying document file:", error instanceof Error ? error.message : "unknown error");
      res.status(500).json({ error: "Failed to load document file" });
    }
  });

  app.get("/api/vehicles/:vehicleId/documents/:docId/url", async (req, res) => {
    try {
      const vehicle = await storage.getVehicle(req.params.vehicleId, req.user!.id);
      if (!vehicle) {
        return res.status(404).json({ error: "Vehicle not found" });
      }
      const docs = await storage.getDocuments(req.params.vehicleId);
      const doc = docs.find((d) => d.id === req.params.docId);
      if (!doc || !doc.fileUrl || !isOwnedStoragePath(doc.fileUrl, vehicle)) {
        return res.status(404).json({ error: "Document file not found" });
      }
      const expiresIn = 300;
      const url = await createSignedUrl(doc.fileUrl, expiresIn);
      res.json({ url, expiresIn, fileName: doc.fileName });
    } catch (error) {
      console.error("Error generating signed document URL:", error);
      res.status(500).json({ error: "Failed to generate document URL" });
    }
  });

  app.patch(
    "/api/vehicles/:vehicleId/documents/:docId",
    requireVehicleOwnerMiddleware("Only the owner can update documents"),
    handleDocumentUpload,
    async (req: any, res) => {
      let uploadedFileUrl: string | null = null;
      try {
        const docs = await storage.getDocuments(req.params.vehicleId);
        const existing = docs.find((d) => d.id === req.params.docId);
        if (!existing) {
          return res.status(404).json({ error: "Document not found" });
        }

        const body = req.body ?? {};
        const updates: Record<string, unknown> = {};
        if (body.type !== undefined) updates.type = body.type;
        if (body.label !== undefined) updates.label = body.label || null;
        if (body.expiryDate !== undefined) updates.expiryDate = normalizeRequiredDate(body.expiryDate);
        if (body.notes !== undefined) updates.notes = body.notes || null;

        // Validate non-file fields before uploading replacement file.
        const baseResult = insertVehicleDocumentSchema
          .omit({ vehicleId: true, fileUrl: true, fileName: true })
          .partial()
          .safeParse(updates);
        if (!baseResult.success) {
          return res.status(400).json({ error: fromError(baseResult.error).toString() });
        }

        const dbUpdates: Record<string, unknown> = { ...baseResult.data };
        let oldFileToDelete: string | null = null;
        if (req.file) {
          if (!validateMagicBytes(req.file.buffer, req.file.mimetype)) {
            return res.status(400).json({ error: "File content does not match declared type" });
          }
          const nextFileName: string = req.file.originalname;
          const safeName = sanitizeFilename(nextFileName);
          uploadedFileUrl = await uploadToSupabase(
            req.file.buffer,
            `${req.user!.id}/${req.params.vehicleId}/${Date.now()}-${safeName}`,
            req.file.mimetype,
          );
          dbUpdates.fileUrl = uploadedFileUrl;
          dbUpdates.fileName = nextFileName;
          if (existing.fileUrl) oldFileToDelete = existing.fileUrl;
        } else if (body.removeFile === "true" || body.removeFile === true) {
          dbUpdates.fileUrl = null;
          dbUpdates.fileName = null;
          if (existing.fileUrl) oldFileToDelete = existing.fileUrl;
        }

        const updated = await storage.updateDocument(req.params.docId, req.params.vehicleId, dbUpdates);
        if (!updated) {
          if (uploadedFileUrl) {
            deleteFromSupabase(uploadedFileUrl).catch((err) =>
              console.error("Failed to clean up orphaned document file:", err),
            );
          }
          return res.status(404).json({ error: "Document not found" });
        }
        uploadedFileUrl = null;

        if (oldFileToDelete) {
          deleteFromSupabase(oldFileToDelete).catch((err) => {
            console.error("Failed to remove replaced document file:", err);
          });
        }

        res.json(updated);
      } catch (error: any) {
        if (uploadedFileUrl) {
          deleteFromSupabase(uploadedFileUrl).catch((err) =>
            console.error("Failed to clean up orphaned document file:", err),
          );
        }
        if (error?.message?.includes("File type")) {
          return res.status(400).json({ error: error.message });
        }
        console.error("Error updating document:", error);
        res.status(500).json({ error: "Failed to update document" });
      } finally {
        clearUploadedFileBuffer(req);
      }
    },
  );

  app.delete("/api/vehicles/:vehicleId/documents/:docId", async (req, res) => {
    try {
      if (!(await storage.isVehicleOwner(req.params.vehicleId, req.user!.id))) {
        return res.status(403).json({ error: "Only the owner can delete documents" });
      }
      const docs = await storage.getDocuments(req.params.vehicleId);
      const doc = docs.find(d => d.id === req.params.docId);
      if (!doc) {
        return res.status(404).json({ error: "Document not found" });
      }
      if (doc.fileUrl) {
        await deleteFromSupabase(doc.fileUrl);
      }
      await storage.deleteDocument(req.params.docId);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting document:", error);
      res.status(500).json({ error: "Failed to delete document" });
    }
  });

  // Fuel Logs — verify vehicle belongs to user
  app.get("/api/vehicles/:vehicleId/fuel-logs", async (req, res) => {
    try {
      const vehicle = await storage.getVehicle(req.params.vehicleId, req.user!.id);
      if (!vehicle) {
        return res.status(404).json({ error: "Vehicle not found" });
      }
      const logs = await storage.getFuelLogs(req.params.vehicleId);
      res.json(logs);
    } catch (error) {
      console.error("Error fetching fuel logs:", error);
      res.status(500).json({ error: "Failed to fetch fuel logs" });
    }
  });

  app.post("/api/vehicles/:vehicleId/fuel-logs", async (req, res) => {
    try {
      if (!(await storage.isVehicleOwner(req.params.vehicleId, req.user!.id))) {
        return res.status(403).json({ error: "Only the owner can add fuel logs" });
      }
      const result = insertFuelLogSchema.safeParse({
        ...req.body,
        date: normalizeRequiredDate(req.body?.date),
        vehicleId: req.params.vehicleId,
      });
      if (!result.success) {
        return res.status(400).json({ error: fromError(result.error).toString() });
      }
      const log = await storage.createFuelLog(result.data);
      await advanceVehicleOdometerIfHigher(req.params.vehicleId, req.user!.id, log.odoKm);
      res.status(201).json(log);
    } catch (error) {
      console.error("Error creating fuel log:", error);
      res.status(500).json({ error: "Failed to create fuel log" });
    }
  });

  app.patch("/api/vehicles/:vehicleId/fuel-logs/:logId", async (req, res) => {
    try {
      if (!(await storage.isVehicleOwner(req.params.vehicleId, req.user!.id))) {
        return res.status(403).json({ error: "Only the owner can update fuel logs" });
      }
      const result = insertFuelLogSchema.omit({ vehicleId: true }).partial().safeParse({
        ...req.body,
        ...(req.body?.date !== undefined ? { date: normalizeRequiredDate(req.body.date) } : {}),
      });
      if (!result.success) {
        return res.status(400).json({ error: fromError(result.error).toString() });
      }
      const log = await storage.updateFuelLog(req.params.logId, req.params.vehicleId, result.data);
      if (!log) {
        return res.status(404).json({ error: "Fuel log not found" });
      }
      await advanceVehicleOdometerIfHigher(req.params.vehicleId, req.user!.id, result.data.odoKm);
      res.json(log);
    } catch (error) {
      console.error("Error updating fuel log:", error);
      res.status(500).json({ error: "Failed to update fuel log" });
    }
  });

  app.delete("/api/vehicles/:vehicleId/fuel-logs/:logId", async (req, res) => {
    try {
      if (!(await storage.isVehicleOwner(req.params.vehicleId, req.user!.id))) {
        return res.status(403).json({ error: "Only the owner can delete fuel logs" });
      }
      const deleted = await storage.deleteFuelLog(req.params.logId, req.params.vehicleId);
      if (!deleted) {
        return res.status(404).json({ error: "Fuel log not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting fuel log:", error);
      res.status(500).json({ error: "Failed to delete fuel log" });
    }
  });

  // Notifications
  app.get("/api/notifications", async (req, res) => {
    try {
      const notifs = await storage.getNotifications(req.user!.id);
      res.json(notifs);
    } catch (error) {
      console.error("Error fetching notifications:", error);
      res.status(500).json({ error: "Failed to fetch notifications" });
    }
  });

  app.patch("/api/notifications/:id/read", async (req, res) => {
    try {
      await storage.markNotificationRead(req.params.id, req.user!.id);
      res.json({ ok: true });
    } catch (error) {
      console.error("Error marking notification read:", error);
      res.status(500).json({ error: "Failed to mark notification read" });
    }
  });

  app.post("/api/notifications/read-all", async (req, res) => {
    try {
      await storage.markAllNotificationsRead(req.user!.id);
      res.json({ ok: true });
    } catch (error) {
      console.error("Error marking all notifications read:", error);
      res.status(500).json({ error: "Failed to mark all read" });
    }
  });

  app.delete("/api/notifications", async (req, res) => {
    try {
      await storage.clearNotifications(req.user!.id);
      res.json({ ok: true });
    } catch (error) {
      console.error("Error clearing notifications:", error);
      res.status(500).json({ error: "Failed to clear notifications" });
    }
  });

  // Push notification tokens (Expo Push)
  app.post("/api/notifications/push-token", async (req, res) => {
    try {
      const result = insertPushTokenSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ error: fromError(result.error).toString() });
      }
      const saved = await storage.upsertPushToken(
        req.user!.id,
        result.data.token,
        result.data.platform,
        result.data.deviceName ?? null,
      );
      res.status(201).json({
        id: saved.id,
        platform: saved.platform,
        deviceName: saved.deviceName,
        createdAt: saved.createdAt,
      });
    } catch (error) {
      console.error("Error saving push token:", error);
      res.status(500).json({ error: "Failed to save push token" });
    }
  });

  app.delete("/api/notifications/push-token", async (req, res) => {
    try {
      const { token } = req.body ?? {};
      if (!token || typeof token !== "string") {
        return res.status(400).json({ error: "token is required" });
      }
      await storage.deletePushToken(req.user!.id, token);
      res.json({ ok: true });
    } catch (error) {
      console.error("Error deleting push token:", error);
      res.status(500).json({ error: "Failed to delete push token" });
    }
  });

  registerPartnerRoutes(app);

  return httpServer;
}
