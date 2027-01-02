import crypto from "crypto";
import path from "path";
import multer from "multer";
import type { Express, RequestHandler } from "express";
import { z } from "zod";
import { fromError } from "zod-validation-error";
import {
  insertProviderMemberSchema,
  insertServiceProviderSchema,
  insertSharedBillSchema,
  normalizePlateKey,
  updateProviderMemberSchema,
} from "@shared/schema";
import { storage } from "./storage";
import { isRequestAuthenticated } from "./mobile-tokens";
import { deleteFromSupabase, downloadFromSupabase, uploadToSupabase } from "./supabase-storage";
import { sendPushToUser } from "./push-notifications";
import { parseToIsoDate } from "@shared/service-schedule";

const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
];

const MAGIC_BYTES: Record<string, number[][]> = {
  "application/pdf": [[0x25, 0x50, 0x44, 0x46]],
  "image/jpeg": [[0xff, 0xd8, 0xff]],
  "image/png": [[0x89, 0x50, 0x4e, 0x47]],
  "image/webp": [[0x52, 0x49, 0x46, 0x46]],
};

function hasValidMagicBytes(buffer: Buffer, mimetype: string): boolean {
  const signatures = MAGIC_BYTES[mimetype];
  if (!signatures) return false;
  return signatures.some((sig) => sig.every((byte, idx) => buffer[idx] === byte));
}

function generateSafeFilename(original: string): string {
  const ext = path.extname(original).toLowerCase().replace(/[^a-z0-9.]/g, "");
  return `${crypto.randomBytes(8).toString("hex")}${ext}`;
}

function generateClaimToken(regKey: string): string {
  const suffix = crypto.randomBytes(5).toString("base64url").replace(/[^A-Za-z0-9]/g, "").slice(0, 6).toUpperCase();
  const tail = regKey.slice(-4) || "CAR";
  return `PG${tail}-${suffix}`;
}

function generateInvoiceRef(providerName: string): string {
  const prefix = providerName
    .split(/\s+/)
    .map((w) => w[0] || "")
    .join("")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 3) || "INV";
  const year = String(new Date().getFullYear()).slice(-2);
  const num = crypto.randomInt(1000, 9999);
  return `${prefix}-${year}-${num}`;
}

function sha256(value: string): Buffer {
  return crypto.createHash("sha256").update(value).digest();
}

export function verifyPartnerInviteCode(submitted: unknown): {
  configured: boolean;
  valid: boolean;
} {
  const expected = process.env.PARTNER_INVITE_CODE?.trim();
  if (!expected) {
    return { configured: false, valid: false };
  }
  if (typeof submitted !== "string" || !submitted.trim()) {
    return { configured: true, valid: false };
  }
  const matches = crypto.timingSafeEqual(sha256(submitted.trim()), sha256(expected));
  return { configured: true, valid: matches };
}

const billUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Accepted bill formats: PDF, JPEG, PNG, WebP"));
    }
  },
});

const requireUser: RequestHandler = (req, res, next) => {
  if (!isRequestAuthenticated(req) || !req.user) {
    return res.status(401).json({ error: "Not authenticated" });
  }
  next();
};

const claimBodySchema = z.object({
  registrationNumber: z.string().trim().min(4).max(32),
  invoiceNumber: z.string().trim().max(80).optional(),
  vehicleId: z.string().trim().max(120).optional(),
});

export function registerPartnerRoutes(app: Express) {
  // Signed-in partner firms, active firm role & live ROI stats (no invite code leaked!)
  app.get("/api/partners/me", requireUser, async (req, res) => {
    try {
      const providers = await storage.getServiceProvidersByUser(req.user!.id, req.user!.email);
      const onboardingConfigured = Boolean(process.env.PARTNER_INVITE_CODE?.trim());
      const requestedId = typeof req.query.providerId === "string" ? req.query.providerId.trim() : "";

      if (providers.length === 0) {
        return res.json({
          provider: null,
          role: null,
          providers: [],
          onboardingLocked: true,
          onboardingConfigured,
          stats: {
            billsSent: 0,
            billsClaimed: 0,
            armedFollowUps: 0,
            repeatPipelineInr: 0,
          },
        });
      }

      const active = requestedId
        ? providers.find((p) => p.id === requestedId) ?? providers[0]
        : providers[0];

      const bills = await storage.getSharedBillsByProvider(active.id);
      const claimed = bills.filter((b) => b.claimStatus === "claimed");
      const armed = claimed.filter((b) => Boolean(b.nextVisitHook));
      const repeatPipelineInr = armed.reduce(
        (sum, b) => sum + Math.round(b.amount * 0.85),
        0,
      );

      res.json({
        provider: active,
        role: active.role,
        providers,
        onboardingLocked: false,
        onboardingConfigured,
        stats: {
          billsSent: bills.length,
          billsClaimed: claimed.length,
          armedFollowUps: armed.length,
          repeatPipelineInr,
        },
      });
    } catch (error) {
      console.error("Error fetching partner profile:", error);
      res.status(500).json({ error: "Failed to load partner profile" });
    }
  });

  // Invite-code locked partner registration — new owners or existing firm owners only!
  app.post("/api/partners/register", requireUser, async (req, res) => {
    try {
      const existingFirms = await storage.getServiceProvidersByUser(req.user!.id, req.user!.email);
      if (existingFirms.length > 0 && !existingFirms.some((p) => p.role === "owner")) {
        return res.status(403).json({
          error: "Only firm owners can register additional partner firms.",
        });
      }

      const check = verifyPartnerInviteCode(req.body?.inviteCode);
      if (!check.configured) {
        return res.status(503).json({
          error: "Partner onboarding is currently closed (invite code not configured on server).",
        });
      }
      if (!check.valid) {
        return res.status(403).json({
          error: "Invalid invite code. Partner onboarding is invite-only during pilot.",
        });
      }

      const parsed = insertServiceProviderSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: fromError(parsed.error).toString() });
      }

      const provider = await storage.createServiceProvider(req.user!.id, parsed.data);
      res.status(201).json({ ...provider, role: "owner", isPrimaryOwner: true });
    } catch (error) {
      console.error("Error registering partner:", error);
      res.status(500).json({ error: "Failed to register partner shop" });
    }
  });

  // Delete a registered partner firm (primary owner only; already-claimed customer copies stay intact!)
  app.delete("/api/partners/:providerId", requireUser, async (req, res) => {
    try {
      const providerId = String(req.params.providerId);
      const access = await storage.getProviderAccess(providerId, req.user!.id, req.user!.email);
      if (!access) {
        return res.status(404).json({ error: "Partner shop not found" });
      }
      if (!access.isPrimaryOwner) {
        return res.status(403).json({ error: "Only the primary owner can delete this firm" });
      }

      const fileUrls = await storage.deleteServiceProvider(providerId);
      for (const fileUrl of fileUrls) {
        void deleteFromSupabase(fileUrl).catch((err) =>
          console.error("Failed to delete partner bill object from storage:", err),
        );
      }

      res.json({ deleted: true, providerId });
    } catch (error) {
      console.error("Error deleting partner firm:", error);
      res.status(500).json({ error: "Failed to delete partner shop" });
    }
  });

  // List team members for a firm (owner & manager can view; advisors cannot)
  app.get("/api/partners/:providerId/members", requireUser, async (req, res) => {
    try {
      const providerId = String(req.params.providerId);
      const access = await storage.getProviderAccess(providerId, req.user!.id, req.user!.email);
      if (!access) {
        return res.status(404).json({ error: "Partner shop not found" });
      }
      if (access.role === "advisor") {
        return res.status(403).json({ error: "Only owners and managers can view team members" });
      }

      const [primaryOwner, members] = await Promise.all([
        storage.getUserSummary(access.ownerUserId),
        storage.getProviderMembers(providerId),
      ]);

      res.json({
        primaryOwner: primaryOwner
          ? { ...primaryOwner, role: "owner" as const }
          : { id: access.ownerUserId, name: "Owner", email: "", picture: null, role: "owner" as const },
        members,
      });
    } catch (error) {
      console.error("Error listing partner members:", error);
      res.status(500).json({ error: "Failed to load team members" });
    }
  });

  // Invite a teammate by email with a role (owner: any role; manager: advisor only)
  app.post("/api/partners/:providerId/members", requireUser, async (req, res) => {
    try {
      const providerId = String(req.params.providerId);
      const access = await storage.getProviderAccess(providerId, req.user!.id, req.user!.email);
      if (!access) {
        return res.status(404).json({ error: "Partner shop not found" });
      }
      if (access.role === "advisor") {
        return res.status(403).json({ error: "Advisors cannot invite team members" });
      }

      const parsed = insertProviderMemberSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: fromError(parsed.error).toString() });
      }

      if (access.role === "manager" && parsed.data.role !== "advisor") {
        return res.status(403).json({ error: "Managers can only invite advisors" });
      }

      const normalizedEmail = parsed.data.email.toLowerCase();
      const primaryOwner = await storage.getUserSummary(access.ownerUserId);
      if (primaryOwner && primaryOwner.email.toLowerCase() === normalizedEmail) {
        return res.status(409).json({ error: "That user is already the primary owner of this firm" });
      }

      const result = await storage.addProviderMember(
        providerId,
        normalizedEmail,
        parsed.data.role,
        req.user!.id,
      );

      if (result.alreadyExists) {
        return res.status(409).json({ error: "That email already has access to this firm" });
      }

      if (result.targetUserId) {
        await storage.createNotification(
          result.targetUserId,
          "partner_team_invite",
          `Added to ${access.name}`,
          `You now have ${parsed.data.role} access to ${access.name} on Pocket Garage Partners.`,
          JSON.stringify({ providerId, role: parsed.data.role }),
        );
      }

      res.status(201).json(result.member);
    } catch (error) {
      console.error("Error adding partner member:", error);
      res.status(500).json({ error: "Failed to invite team member" });
    }
  });

  // Update a member's role (owner only)
  app.patch("/api/partners/:providerId/members/:memberId", requireUser, async (req, res) => {
    try {
      const providerId = String(req.params.providerId);
      const memberId = String(req.params.memberId);
      const access = await storage.getProviderAccess(providerId, req.user!.id, req.user!.email);
      if (!access) {
        return res.status(404).json({ error: "Partner shop not found" });
      }
      if (access.role !== "owner") {
        return res.status(403).json({ error: "Only owners can change team roles" });
      }

      const parsed = updateProviderMemberSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: fromError(parsed.error).toString() });
      }

      const existing = await storage.getProviderMemberById(providerId, memberId);
      if (!existing) {
        return res.status(404).json({ error: "Team member not found" });
      }

      const updated = await storage.updateProviderMemberRole(providerId, memberId, parsed.data.role);
      res.json(updated);
    } catch (error) {
      console.error("Error updating partner member role:", error);
      res.status(500).json({ error: "Failed to update role" });
    }
  });

  // Remove a team member (owner: anyone; manager: advisors only; self: leave firm)
  app.delete("/api/partners/:providerId/members/:memberId", requireUser, async (req, res) => {
    try {
      const providerId = String(req.params.providerId);
      const memberId = String(req.params.memberId);
      const access = await storage.getProviderAccess(providerId, req.user!.id, req.user!.email);
      if (!access) {
        return res.status(404).json({ error: "Partner shop not found" });
      }

      const existing = await storage.getProviderMemberById(providerId, memberId);
      if (!existing) {
        return res.status(404).json({ error: "Team member not found" });
      }

      const isSelf = existing.userId === req.user!.id;
      const canRemove =
        access.role === "owner" ||
        (access.role === "manager" && existing.role === "advisor") ||
        isSelf;

      if (!canRemove) {
        return res.status(403).json({ error: "You do not have permission to remove this member" });
      }

      await storage.removeProviderMember(providerId, memberId);
      res.json({ removed: true, memberId });
    } catch (error) {
      console.error("Error removing partner member:", error);
      res.status(500).json({ error: "Failed to remove team member" });
    }
  });

  // List bills issued by a specific firm (defaults to user's first accessible firm)
  app.get("/api/partners/bills", requireUser, async (req, res) => {
    try {
      const requestedId = typeof req.query.providerId === "string" ? req.query.providerId.trim() : "";
      let activeProviderId = "";
      if (requestedId) {
        const access = await storage.getProviderAccess(requestedId, req.user!.id, req.user!.email);
        if (!access) {
          return res.status(403).json({ error: "You do not have access to this partner shop" });
        }
        activeProviderId = access.id;
      } else {
        const providers = await storage.getServiceProvidersByUser(req.user!.id, req.user!.email);
        if (providers.length === 0) {
          return res.status(403).json({ error: "Register a partner shop first" });
        }
        activeProviderId = providers[0].id;
      }
      const bills = await storage.getSharedBillsByProvider(activeProviderId);
      res.json(bills);
    } catch (error) {
      console.error("Error listing partner bills:", error);
      res.status(500).json({ error: "Failed to load bills" });
    }
  });

  // Issue a real shareable bill (with optional PDF/image upload to private Supabase bucket)
  app.post(
    "/api/partners/bills",
    requireUser,
    billUpload.single("file") as unknown as RequestHandler,
    async (req, res) => {
      try {
        const requestedId =
          typeof req.body?.providerId === "string"
            ? req.body.providerId.trim()
            : typeof req.query.providerId === "string"
              ? req.query.providerId.trim()
              : "";

        let provider;
        if (requestedId) {
          provider = await storage.getProviderAccess(requestedId, req.user!.id, req.user!.email);
          if (!provider) {
            return res.status(403).json({ error: "You do not have access to this partner shop" });
          }
        } else {
          const providers = await storage.getServiceProvidersByUser(req.user!.id, req.user!.email);
          provider = providers[0];
          if (!provider) {
            return res.status(403).json({ error: "Register a partner shop first" });
          }
        }

        let items: string[] = [];
        const rawItems = req.body?.items;
        if (Array.isArray(rawItems)) {
          items = rawItems.map((x) => String(x).trim()).filter(Boolean);
        } else if (typeof rawItems === "string" && rawItems.trim()) {
          try {
            const parsedJson = JSON.parse(rawItems);
            items = Array.isArray(parsedJson)
              ? parsedJson.map((x) => String(x).trim()).filter(Boolean)
              : rawItems.split("\n").map((x) => x.trim()).filter(Boolean);
          } catch {
            items = rawItems.split("\n").map((x) => x.trim()).filter(Boolean);
          }
        }

        const parsed = insertSharedBillSchema.safeParse({
          registrationNumber: req.body?.registrationNumber,
          vehicleModel: req.body?.vehicleModel,
          title: req.body?.title,
          date:
            typeof req.body?.date === "string"
              ? (parseToIsoDate(req.body.date) ?? req.body.date)
              : req.body?.date,
          odometerKm: req.body?.odometerKm,
          amount: req.body?.amount,
          items,
          resetsInterval:
            req.body?.resetsInterval === true ||
            req.body?.resetsInterval === "true",
          invoiceNumber: req.body?.invoiceNumber || undefined,
          nextVisitHook: req.body?.nextVisitHook || null,
          notes: req.body?.notes || null,
        });

        if (!parsed.success) {
          return res.status(400).json({ error: fromError(parsed.error).toString() });
        }

        const registrationKey = normalizePlateKey(parsed.data.registrationNumber);
        if (registrationKey.length < 4) {
          return res.status(400).json({ error: "Enter a valid vehicle registration number" });
        }

        let fileUrl: string | null = null;
        let fileName: string | null = null;
        if (req.file) {
          if (!hasValidMagicBytes(req.file.buffer, req.file.mimetype)) {
            return res.status(400).json({ error: "Uploaded file content does not match its declared type" });
          }
          const safeName = generateSafeFilename(req.file.originalname);
          const objectPath = `partners/${provider.id}/${safeName}`;
          fileUrl = await uploadToSupabase(req.file.buffer, objectPath, req.file.mimetype);
          fileName = req.file.originalname.slice(0, 200);
        }

        const claimToken = generateClaimToken(registrationKey);
        const invoiceNumber = parsed.data.invoiceNumber || generateInvoiceRef(provider.name);

        const created = await storage.createSharedBill({
          providerId: provider.id,
          claimToken,
          registrationNumber: parsed.data.registrationNumber.toUpperCase(),
          registrationKey,
          vehicleModel: parsed.data.vehicleModel,
          title: parsed.data.title,
          date: parsed.data.date,
          odometerKm: parsed.data.odometerKm,
          amount: parsed.data.amount,
          items: parsed.data.items,
          resetsInterval: parsed.data.resetsInterval,
          invoiceNumber,
          nextVisitHook: parsed.data.nextVisitHook ?? null,
          notes: parsed.data.notes ?? null,
          fileUrl,
          fileName,
        });

        res.status(201).json(created);
      } catch (error) {
        console.error("Error creating shared bill:", error);
        res.status(500).json({ error: "Failed to create shareable bill" });
      }
    },
  );

  // Update an unclaimed bill issued by this firm (JSON or multipart/form-data to attach/replace/remove PDF/photo)
  app.patch(
    "/api/partners/:providerId/bills/:billId",
    requireUser,
    billUpload.single("file") as unknown as RequestHandler,
    async (req, res) => {
      try {
        const providerId = String(req.params.providerId);
        const billId = String(req.params.billId);
        const access = await storage.getProviderAccess(providerId, req.user!.id, req.user!.email);
        if (!access) {
          return res.status(404).json({ error: "Partner shop not found" });
        }

        const existing = await storage.getSharedBillByIdForProvider(billId, providerId);
        if (!existing) {
          return res.status(404).json({ error: "Bill not found" });
        }
        if (existing.claimStatus === "claimed") {
          return res.status(409).json({
            error: "Claimed bills are locked and cannot be edited.",
          });
        }

        const body = req.body ?? {};
        let items: string[] = existing.items;
        if (Array.isArray(body.items)) {
          items = body.items.map((x: unknown) => String(x).trim()).filter(Boolean);
        } else if (typeof body.items === "string") {
          const trimmedItems = body.items.trim();
          if (!trimmedItems) {
            items = [];
          } else {
            try {
              const parsedItems = JSON.parse(trimmedItems);
              items = Array.isArray(parsedItems)
                ? parsedItems.map((x: unknown) => String(x).trim()).filter(Boolean)
                : trimmedItems.split("\n").map((x: string) => x.trim()).filter(Boolean);
            } catch {
              items = trimmedItems.split("\n").map((x: string) => x.trim()).filter(Boolean);
            }
          }
        }

        const resetsInterval =
          typeof body.resetsInterval === "boolean"
            ? body.resetsInterval
            : body.resetsInterval === "true"
              ? true
              : body.resetsInterval === "false"
                ? false
                : existing.resetsInterval;

        const parsed = insertSharedBillSchema.safeParse({
          registrationNumber: body.registrationNumber ?? existing.registrationNumber,
          vehicleModel: body.vehicleModel ?? existing.vehicleModel,
          title: body.title ?? existing.title,
          date:
            typeof body.date === "string"
              ? (parseToIsoDate(body.date) ?? body.date)
              : existing.date,
          odometerKm: body.odometerKm ?? existing.odometerKm,
          amount: body.amount ?? existing.amount,
          items,
          resetsInterval,
          invoiceNumber:
            typeof body.invoiceNumber === "string" && body.invoiceNumber.trim()
              ? body.invoiceNumber.trim()
              : existing.invoiceNumber,
          nextVisitHook:
            body.nextVisitHook !== undefined ? (body.nextVisitHook || null) : existing.nextVisitHook,
          notes: body.notes !== undefined ? (body.notes || null) : existing.notes,
        });

        if (!parsed.success) {
          return res.status(400).json({ error: fromError(parsed.error).toString() });
        }

        const registrationKey = normalizePlateKey(parsed.data.registrationNumber);
        if (registrationKey.length < 4) {
          return res.status(400).json({ error: "Enter a valid vehicle registration number" });
        }

        const removeFile = body.removeFile === true || body.removeFile === "true";
        let nextFileUrl = existing.fileUrl;
        let nextFileName = existing.fileName;
        let oldFileToDelete: string | null = null;

        if (req.file) {
          if (!hasValidMagicBytes(req.file.buffer, req.file.mimetype)) {
            return res.status(400).json({ error: "Uploaded file content does not match its declared type" });
          }
          const safeName = generateSafeFilename(req.file.originalname);
          const objectPath = `partners/${providerId}/${safeName}`;
          nextFileUrl = await uploadToSupabase(req.file.buffer, objectPath, req.file.mimetype);
          nextFileName = req.file.originalname.slice(0, 200);
          if (existing.fileUrl) oldFileToDelete = existing.fileUrl;
        } else if (removeFile && existing.fileUrl) {
          oldFileToDelete = existing.fileUrl;
          nextFileUrl = null;
          nextFileName = null;
        }

        const fileFieldsChanged = nextFileUrl !== existing.fileUrl || nextFileName !== existing.fileName;
        const updated = await storage.updateUnclaimedSharedBill(billId, providerId, {
          registrationNumber: parsed.data.registrationNumber.toUpperCase(),
          registrationKey,
          vehicleModel: parsed.data.vehicleModel,
          title: parsed.data.title,
          date: parsed.data.date,
          odometerKm: parsed.data.odometerKm,
          amount: parsed.data.amount,
          items: parsed.data.items,
          resetsInterval: parsed.data.resetsInterval,
          invoiceNumber: parsed.data.invoiceNumber || existing.invoiceNumber,
          nextVisitHook: parsed.data.nextVisitHook ?? null,
          notes: parsed.data.notes ?? null,
          ...(fileFieldsChanged ? { fileUrl: nextFileUrl, fileName: nextFileName } : {}),
        });

        if (!updated) {
          if (req.file && nextFileUrl) {
            void deleteFromSupabase(nextFileUrl).catch((err) =>
              console.error("Failed to clean up newly uploaded bill after race:", err),
            );
          }
          return res.status(409).json({
            error: "This bill was just claimed and can no longer be edited.",
          });
        }

        if (oldFileToDelete) {
          void deleteFromSupabase(oldFileToDelete).catch((err) =>
            console.error("Failed to delete replaced partner bill file:", err),
          );
        }

        res.json(updated);
      } catch (error) {
        console.error("Error updating partner bill:", error);
        res.status(500).json({ error: "Failed to update bill" });
      }
    },
  );

  // Delete an unclaimed bill issued by this firm (claimed bills stay locked)
  app.delete("/api/partners/:providerId/bills/:billId", requireUser, async (req, res) => {
    try {
      const providerId = String(req.params.providerId);
      const billId = String(req.params.billId);
      const access = await storage.getProviderAccess(providerId, req.user!.id, req.user!.email);
      if (!access) {
        return res.status(404).json({ error: "Partner shop not found" });
      }

      const existing = await storage.getSharedBillByIdForProvider(billId, providerId);
      if (!existing) {
        return res.status(404).json({ error: "Bill not found" });
      }
      if (existing.claimStatus === "claimed") {
        return res.status(409).json({
          error: "Claimed bills cannot be deleted because they are already saved by the customer.",
        });
      }

      const deleted = await storage.deleteUnclaimedSharedBill(billId, providerId);
      if (!deleted) {
        return res.status(409).json({
          error: "This bill was just claimed and can no longer be deleted.",
        });
      }

      if (deleted.fileUrl) {
        void deleteFromSupabase(deleted.fileUrl).catch((err) =>
          console.error("Failed to delete partner bill file from storage:", err),
        );
      }

      res.json({ deleted: true, billId });
    } catch (error) {
      console.error("Error deleting partner bill:", error);
      res.status(500).json({ error: "Failed to delete bill" });
    }
  });

  // Public share-safe summary for /claim/:token (intentionally omits PII & internal file paths!)
  app.get("/api/claims/:token", async (req, res) => {
    try {
      const token = String(req.params.token || "").trim();
      if (!/^[A-Za-z0-9_-]{6,48}$/.test(token)) {
        return res.status(400).json({ error: "Invalid claim link" });
      }
      const bill = await storage.getSharedBillByToken(token);
      if (!bill) {
        return res.status(404).json({ error: "Bill not found or link expired" });
      }
      const provider = await storage.getServiceProviderById(bill.providerId);

      res.json({
        claimToken: bill.claimToken,
        workshop: provider?.name || "Partner Workshop",
        category: provider?.category || "fng",
        city: provider?.city || "",
        verified: Boolean(provider?.verified),
        vehicleModel: bill.vehicleModel,
        registrationNumber: bill.registrationNumber,
        title: bill.title,
        date: bill.date,
        odometerKm: bill.odometerKm,
        amount: bill.amount,
        items: bill.items,
        resetsInterval: bill.resetsInterval,
        invoiceNumber: bill.invoiceNumber,
        nextVisitHook: bill.nextVisitHook,
        hasAttachment: Boolean(bill.fileUrl),
        claimStatus: bill.claimStatus,
      });
    } catch (error) {
      console.error("Error loading public claim:", error);
      res.status(500).json({ error: "Failed to load bill" });
    }
  });

  // Claim bill into signed-in owner's garage (matches normalized plate, auto-creates vehicle if needed)
  app.post("/api/claims/:token/claim", requireUser, async (req, res) => {
    try {
      const token = String(req.params.token || "").trim();
      if (!/^[A-Za-z0-9_-]{6,48}$/.test(token)) {
        return res.status(400).json({ error: "Invalid claim link" });
      }

      const parsed = claimBodySchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        return res.status(400).json({ error: fromError(parsed.error).toString() });
      }

      const bill = await storage.getSharedBillByToken(token);
      if (!bill) {
        return res.status(404).json({ error: "Bill not found" });
      }
      if (bill.claimStatus === "claimed") {
        return res.status(409).json({ error: "This bill has already been claimed" });
      }

      const inputKey = normalizePlateKey(parsed.data.registrationNumber);
      if (inputKey !== bill.registrationKey) {
        return res.status(400).json({
          error: "Vehicle registration number does not match this bill.",
        });
      }

      if (
        parsed.data.invoiceNumber &&
        parsed.data.invoiceNumber.trim().toUpperCase() !== bill.invoiceNumber.toUpperCase()
      ) {
        return res.status(400).json({ error: "Invoice number does not match this bill." });
      }

      const provider = await storage.getServiceProviderById(bill.providerId);
      const userId = req.user!.id;

      // Resolve vehicle: explicit selection > matching normalized plate > auto-create
      let targetVehicle = parsed.data.vehicleId
        ? await storage.getVehicle(parsed.data.vehicleId, userId)
        : undefined;

      if (!targetVehicle) {
        targetVehicle = await storage.findVehicleByRegistrationKey(userId, bill.registrationKey);
      }

      let vehicleCreated = false;
      if (!targetVehicle) {
        const nickname = bill.vehicleModel.split(/\s+/).slice(-2).join(" ") || bill.registrationNumber;
        targetVehicle = await storage.createVehicle(userId, {
          nickname,
          model: bill.vehicleModel,
          year: bill.date.slice(0, 4) || String(new Date().getFullYear()),
          registrationNumber: bill.registrationNumber,
          registrationKey: bill.registrationKey,
          odoKm: bill.odometerKm,
          lastServiceKm: bill.resetsInterval ? bill.odometerKm : 0,
          lastServiceDate: bill.resetsInterval ? bill.date : null,
          serviceIntervalKm: 10000,
          serviceIntervalMonths: 12,
          nextServiceKm: bill.resetsInterval ? bill.odometerKm + 10000 : 10000,
          health: 100,
          location: provider?.city || "",
          tags: ["partner-verified"],
          status: "owned",
          fuelType: "petrol",
        });
        vehicleCreated = true;
      }

      const claimed = await storage.markSharedBillClaimed(bill.id, userId, targetVehicle.id);
      if (!claimed) {
        return res.status(409).json({ error: "This bill was just claimed by another session" });
      }

      // Copy partner attachment into owner's private vehicle path so ownership checks & account deletion work seamlessly.
      let ownerFileUrl: string | null = null;
      if (bill.fileUrl) {
        try {
          const { buffer, contentType } = await downloadFromSupabase(bill.fileUrl);
          const safeCopyName = generateSafeFilename(bill.fileName || "bill.pdf");
          ownerFileUrl = await uploadToSupabase(
            buffer,
            `${userId}/${targetVehicle.id}/${safeCopyName}`,
            contentType,
          );
        } catch (copyErr) {
          console.error("Failed to copy partner bill attachment during claim:", copyErr);
        }
      }

      const workshopLabel = provider?.name || "Partner Workshop";
      const record = await storage.createServiceRecord({
        vehicleId: targetVehicle.id,
        title: bill.title,
        date: bill.date,
        odometerKm: bill.odometerKm,
        amount: bill.amount,
        workshop: workshopLabel,
        items: bill.items,
        resetsInterval: bill.resetsInterval,
        fileUrl: ownerFileUrl,
        fileName: ownerFileUrl ? bill.fileName : null,
      });

      const notifMsg = bill.nextVisitHook
        ? `${bill.title} added to ${targetVehicle.nickname}. Next: ${bill.nextVisitHook}`
        : `${bill.title} added to ${targetVehicle.nickname}.`;

      await storage.createNotification(
        userId,
        "partner_bill_claimed",
        `Verified bill saved from ${workshopLabel}`,
        notifMsg,
        JSON.stringify({ vehicleId: targetVehicle.id, serviceRecordId: record.id }),
      );

      // Fire-and-forget push notification (never fail claim if APNs/Expo is unavailable)
      void sendPushToUser(storage, userId, {
        title: `Verified bill from ${workshopLabel}`,
        body: notifMsg,
        data: { vehicleId: targetVehicle.id },
      }).catch((err) => console.error("Push error after bill claim:", err));

      res.status(201).json({
        vehicleId: targetVehicle.id,
        vehicleCreated,
        serviceRecordId: record.id,
        workshop: workshopLabel,
      });
    } catch (error) {
      console.error("Error claiming shared bill:", error);
      res.status(500).json({ error: "Failed to claim bill" });
    }
  });

  // Safe pending-bill indicator inside /garage (NO amounts, NO line items, NO PDF, NO claimToken, NO invoiceNumber leaked!)
  app.get("/api/vehicles/:vehicleId/pending-bills", requireUser, async (req, res) => {
    try {
      const vehicle = await storage.getVehicle(String(req.params.vehicleId), req.user!.id);
      if (!vehicle) {
        return res.status(404).json({ error: "Vehicle not found" });
      }
      const regKey = vehicle.registrationKey || normalizePlateKey(vehicle.registrationNumber || "");
      if (!regKey) {
        return res.json({ count: 0, bills: [] });
      }

      const pending = await storage.getUnclaimedBillsByRegistrationKey(regKey);
      const bills = await Promise.all(
        pending.map(async (b) => {
          const prov = await storage.getServiceProviderById(b.providerId);
          return {
            id: b.id,
            workshop: prov?.name || "Partner Workshop",
            city: prov?.city || "",
            date: b.date,
          };
        }),
      );

      res.json({ count: bills.length, bills });
    } catch (error) {
      console.error("Error fetching pending vehicle bills:", error);
      res.status(500).json({ error: "Failed to load pending bills" });
    }
  });

  // Claim a pending bill directly from /garage — requires exact Invoice # (constant-time comparison!)
  app.post("/api/vehicles/:vehicleId/pending-bills/:billId/claim", requireUser, async (req, res) => {
    try {
      const userId = req.user!.id;
      const vehicle = await storage.getVehicle(String(req.params.vehicleId), userId);
      if (!vehicle) {
        return res.status(404).json({ error: "Vehicle not found" });
      }
      const regKey = vehicle.registrationKey || normalizePlateKey(vehicle.registrationNumber || "");
      if (!regKey) {
        return res.status(400).json({ error: "Add a registration number to this vehicle first" });
      }

      const invoiceInput = typeof req.body?.invoiceNumber === "string"
        ? req.body.invoiceNumber.trim().toUpperCase()
        : "";
      if (!invoiceInput) {
        return res.status(400).json({ error: "Enter the exact Invoice # from your receipt" });
      }

      const bill = await storage.getUnclaimedBillById(String(req.params.billId));
      if (!bill || bill.registrationKey !== regKey) {
        return res.status(404).json({ error: "Pending bill not found for this vehicle" });
      }

      const invoiceMatches = crypto.timingSafeEqual(
        sha256(invoiceInput),
        sha256(bill.invoiceNumber.trim().toUpperCase()),
      );
      if (!invoiceMatches) {
        return res.status(403).json({
          error: "Invoice # does not match. Check your printed or WhatsApp receipt.",
        });
      }

      const claimed = await storage.markSharedBillClaimed(bill.id, userId, vehicle.id);
      if (!claimed) {
        return res.status(409).json({ error: "This bill was already claimed" });
      }

      let ownerFileUrl: string | null = null;
      if (bill.fileUrl) {
        try {
          const { buffer, contentType } = await downloadFromSupabase(bill.fileUrl);
          const safeCopyName = generateSafeFilename(bill.fileName || "bill.pdf");
          ownerFileUrl = await uploadToSupabase(
            buffer,
            `${userId}/${vehicle.id}/${safeCopyName}`,
            contentType,
          );
        } catch (copyErr) {
          console.error("Failed to copy bill attachment during garage claim:", copyErr);
        }
      }

      const provider = await storage.getServiceProviderById(bill.providerId);
      const workshopLabel = provider?.name || "Partner Workshop";
      const record = await storage.createServiceRecord({
        vehicleId: vehicle.id,
        title: bill.title,
        date: bill.date,
        odometerKm: bill.odometerKm,
        amount: bill.amount,
        workshop: workshopLabel,
        items: bill.items,
        resetsInterval: bill.resetsInterval,
        fileUrl: ownerFileUrl,
        fileName: ownerFileUrl ? bill.fileName : null,
      });

      await storage.createNotification(
        userId,
        "partner_bill_claimed",
        `Verified bill saved from ${workshopLabel}`,
        bill.nextVisitHook
          ? `${bill.title} added to ${vehicle.nickname}. Next: ${bill.nextVisitHook}`
          : `${bill.title} added to ${vehicle.nickname}.`,
        JSON.stringify({ vehicleId: vehicle.id, serviceRecordId: record.id }),
      );

      res.status(201).json({ serviceRecordId: record.id, workshop: workshopLabel });
    } catch (error) {
      console.error("Error claiming pending vehicle bill:", error);
      res.status(500).json({ error: "Failed to claim bill" });
    }
  });
}
