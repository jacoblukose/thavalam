import express from "express";
import { createServer } from "http";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { normalizePlateKey } from "@shared/schema";

vi.mock("../server/db", () => ({ db: {}, pool: {} }));

vi.mock("../server/storage", () => ({
  storage: {
    getServiceProviderByOwner: vi.fn(),
    getServiceProvidersByUser: vi.fn(),
    getProviderAccess: vi.fn(),
    getServiceProviderById: vi.fn(),
    createServiceProvider: vi.fn(),
    deleteServiceProvider: vi.fn(),
    getUserSummary: vi.fn(),
    getProviderMembers: vi.fn(),
    getProviderMemberById: vi.fn(),
    addProviderMember: vi.fn(),
    updateProviderMemberRole: vi.fn(),
    removeProviderMember: vi.fn(),
    getSharedBillsByProvider: vi.fn(),
    getSharedBillByIdForProvider: vi.fn(),
    getSharedBillByToken: vi.fn(),
    getUnclaimedBillsByRegistrationKey: vi.fn(),
    getUnclaimedBillById: vi.fn(),
    createSharedBill: vi.fn(),
    markSharedBillClaimed: vi.fn(),
    updateUnclaimedSharedBill: vi.fn(),
    deleteUnclaimedSharedBill: vi.fn(),
    getVehicle: vi.fn(),
    findVehicleByRegistrationKey: vi.fn(),
    createVehicle: vi.fn(),
    createServiceRecord: vi.fn(),
    createNotification: vi.fn(),
    getPushTokensForUser: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock("../server/supabase-storage", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../server/supabase-storage")>();
  return {
    ...actual,
    uploadToSupabase: vi.fn(),
    downloadFromSupabase: vi.fn(),
    deleteFromSupabase: vi.fn(),
  };
});

import { sanitizeOAuthReturnTo } from "../server/auth";
import { registerPartnerRoutes, verifyPartnerInviteCode } from "../server/partner-routes";
import { storage } from "../server/storage";
import { deleteFromSupabase, downloadFromSupabase, uploadToSupabase } from "../server/supabase-storage";

const mockStorage = storage as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockUpload = uploadToSupabase as unknown as ReturnType<typeof vi.fn>;
const mockDownload = downloadFromSupabase as unknown as ReturnType<typeof vi.fn>;
const mockDelete = deleteFromSupabase as unknown as ReturnType<typeof vi.fn>;

const testUser = { id: "user-1", email: "owner@example.com", name: "Owner" };
const sampleProvider = {
  id: "prov-1",
  ownerUserId: "user-1",
  name: "TorqueWorks FNG",
  category: "fng",
  city: "Bengaluru",
  gstin: null,
  contactEmail: null,
  whatsappNumber: null,
  verified: false,
  status: "active",
  createdAt: new Date(),
  role: "owner" as const,
  isPrimaryOwner: true,
};

const sampleBill = {
  id: "bill-1",
  providerId: "prov-1",
  claimToken: "PG7788-AB12CD",
  registrationNumber: "KA 05 AB 7788",
  registrationKey: "KA05AB7788",
  vehicleModel: "Hyundai Creta SX",
  title: "40k Service",
  date: "2027-01-01",
  odometerKm: 39840,
  amount: 9250,
  items: ["Oil change", "Brake pads"],
  resetsInterval: true,
  invoiceNumber: "TW-27-1234",
  nextVisitHook: "Recheck tyres at 48k",
  notes: null,
  fileUrl: "partners/prov-1/abc.pdf",
  fileName: "bill.pdf",
  claimStatus: "unclaimed",
  claimedByUserId: null,
  claimedVehicleId: null,
  claimedAt: null,
  createdAt: new Date(),
};

const sampleVehicle = {
  id: "veh-1",
  userId: "user-1",
  nickname: "Creta",
  model: "Hyundai Creta SX",
  year: "2023",
  registrationNumber: "KA 05 AB 7788",
  registrationKey: "KA05AB7788",
  odoKm: 39840,
};

function makeApp(authenticated = true) {
  const app = express();
  app.use(express.json());
  app.use((req: any, _res, next) => {
    if (authenticated) {
      req.isAuthenticated = () => true;
      req.user = testUser;
    } else {
      req.isAuthenticated = () => false;
      req.user = null;
    }
    next();
  });
  registerPartnerRoutes(app);
  return app;
}

async function reqJson(
  app: express.Express,
  method: string,
  path: string,
  body?: unknown,
) {
  const server = createServer(app);
  return new Promise<{ status: number; body: any }>((resolve, reject) => {
    server.listen(0, "127.0.0.1", async () => {
      try {
        const addr = server.address();
        const port = typeof addr === "object" && addr ? addr.port : 0;
        const res = await fetch(`http://127.0.0.1:${port}${path}`, {
          method,
          headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
          body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        const data = await res.json().catch(() => null);
        server.close(() => resolve({ status: res.status, body: data }));
      } catch (err) {
        server.close(() => reject(err));
      }
    });
  });
}

async function reqForm(
  app: express.Express,
  path: string,
  formData: FormData,
  method = "POST",
) {
  const server = createServer(app);
  return new Promise<{ status: number; body: any }>((resolve, reject) => {
    server.listen(0, "127.0.0.1", async () => {
      try {
        const addr = server.address();
        const port = typeof addr === "object" && addr ? addr.port : 0;
        const res = await fetch(`http://127.0.0.1:${port}${path}`, {
          method,
          body: formData,
        });
        const data = await res.json().catch(() => null);
        server.close(() => resolve({ status: res.status, body: data }));
      } catch (err) {
        server.close(() => reject(err));
      }
    });
  });
}

describe("partner onboarding helpers & routes", () => {
  const originalCode = process.env.PARTNER_INVITE_CODE;

  beforeEach(() => {
    vi.resetAllMocks();
    mockStorage.getPushTokensForUser.mockResolvedValue([]);
    process.env.PARTNER_INVITE_CODE = "PILOT-SECRET-2027";
  });

  afterEach(() => {
    if (originalCode === undefined) {
      delete process.env.PARTNER_INVITE_CODE;
    } else {
      process.env.PARTNER_INVITE_CODE = originalCode;
    }
  });

  it("normalizes varied number plate formats into uppercase alphanumeric keys", () => {
    expect(normalizePlateKey("ka 05 ab 7788")).toBe("KA05AB7788");
    expect(normalizePlateKey("KA-03-MN-4829")).toBe("KA03MN4829");
    expect(normalizePlateKey("22 BH 1234 aa")).toBe("22BH1234AA");
  });

  it("allowlists OAuth returnTo targets and blocks open redirects", () => {
    expect(sanitizeOAuthReturnTo("/partners")).toBe("/partners");
    expect(sanitizeOAuthReturnTo("/garage")).toBe("/garage");
    expect(sanitizeOAuthReturnTo("/claim/PG7788-AB12CD")).toBe("/claim/PG7788-AB12CD");
    expect(sanitizeOAuthReturnTo("https://evil.example")).toBe("/garage");
    expect(sanitizeOAuthReturnTo("//evil.example/partners")).toBe("/garage");
    expect(sanitizeOAuthReturnTo("/claim/../admin")).toBe("/garage");
  });

  it("enforces PARTNER_INVITE_CODE strictly via constant-time check", () => {
    delete process.env.PARTNER_INVITE_CODE;
    expect(verifyPartnerInviteCode("anything")).toEqual({
      configured: false,
      valid: false,
    });

    process.env.PARTNER_INVITE_CODE = "PILOT-SECRET-2027";
    expect(verifyPartnerInviteCode("")).toEqual({
      configured: true,
      valid: false,
    });
    expect(verifyPartnerInviteCode("wrong-code")).toEqual({
      configured: true,
      valid: false,
    });
    expect(verifyPartnerInviteCode("  PILOT-SECRET-2027  ")).toEqual({
      configured: true,
      valid: true,
    });
  });

  it("guards partner endpoints and returns profile stats (multi-firm aware)", async () => {
    const unauth = await reqJson(makeApp(false), "GET", "/api/partners/me");
    expect(unauth.status).toBe(401);

    mockStorage.getServiceProvidersByUser.mockResolvedValueOnce([]);
    const noShop = await reqJson(makeApp(true), "GET", "/api/partners/me");
    expect(noShop.status).toBe(200);
    expect(noShop.body.provider).toBeNull();
    expect(noShop.body.providers).toEqual([]);
    expect(noShop.body.onboardingLocked).toBe(true);

    const secondProvider = { ...sampleProvider, id: "prov-2", name: "GlossLab", role: "manager" as const, isPrimaryOwner: false };
    mockStorage.getServiceProvidersByUser.mockResolvedValueOnce([sampleProvider, secondProvider]);
    mockStorage.getSharedBillsByProvider.mockResolvedValueOnce([
      { ...sampleBill, claimStatus: "claimed" },
      sampleBill,
    ]);
    const withShop = await reqJson(makeApp(true), "GET", "/api/partners/me?providerId=prov-2");
    expect(withShop.status).toBe(200);
    expect(withShop.body.provider.id).toBe("prov-2");
    expect(withShop.body.role).toBe("manager");
    expect(withShop.body.providers).toHaveLength(2);
    expect(withShop.body.stats).toEqual({
      billsSent: 2,
      billsClaimed: 1,
      armedFollowUps: 1,
      repeatPipelineInr: Math.round(9250 * 0.85),
    });

    // Falls back to first firm when requested providerId is unknown
    mockStorage.getServiceProvidersByUser.mockResolvedValueOnce([sampleProvider]);
    mockStorage.getSharedBillsByProvider.mockResolvedValueOnce([]);
    const fallbackShop = await reqJson(makeApp(true), "GET", "/api/partners/me?providerId=missing");
    expect(fallbackShop.status).toBe(200);
    expect(fallbackShop.body.provider.id).toBe("prov-1");

    mockStorage.getServiceProvidersByUser.mockRejectedValueOnce(new Error("boom"));
    const errRes = await reqJson(makeApp(true), "GET", "/api/partners/me");
    expect(errRes.status).toBe(500);
  });

  it("enforces invite code, validation, and allows multi-firm creation on /api/partners/register", async () => {
    // Advisor/manager-only users cannot register new firms
    mockStorage.getServiceProvidersByUser.mockResolvedValueOnce([
      { ...sampleProvider, role: "advisor", isPrimaryOwner: false },
    ]);
    expect(
      (await reqJson(makeApp(true), "POST", "/api/partners/register", { inviteCode: "PILOT-SECRET-2027" })).status,
    ).toBe(403);

    mockStorage.getServiceProvidersByUser.mockResolvedValueOnce([]);
    delete process.env.PARTNER_INVITE_CODE;
    expect((await reqJson(makeApp(true), "POST", "/api/partners/register", {})).status).toBe(503);

    process.env.PARTNER_INVITE_CODE = "PILOT-SECRET-2027";
    mockStorage.getServiceProvidersByUser.mockResolvedValueOnce([]);
    expect(
      (await reqJson(makeApp(true), "POST", "/api/partners/register", { inviteCode: "wrong" })).status,
    ).toBe(403);

    mockStorage.getServiceProvidersByUser.mockResolvedValueOnce([sampleProvider]);
    expect(
      (
        await reqJson(makeApp(true), "POST", "/api/partners/register", {
          inviteCode: "PILOT-SECRET-2027",
          name: "A",
          city: "B",
        })
      ).status,
    ).toBe(400);

    mockStorage.getServiceProvidersByUser.mockResolvedValueOnce([sampleProvider]);
    mockStorage.createServiceProvider.mockResolvedValueOnce(sampleProvider);
    const ok = await reqJson(makeApp(true), "POST", "/api/partners/register", {
      inviteCode: "PILOT-SECRET-2027",
      name: "TorqueWorks FNG",
      category: "fng",
      city: "Bengaluru",
    });
    expect(ok.status).toBe(201);
    expect(ok.body.id).toBe("prov-1");
    expect(ok.body.role).toBe("owner");
    expect(ok.body.isPrimaryOwner).toBe(true);

    mockStorage.getServiceProvidersByUser.mockResolvedValueOnce([]);
    mockStorage.createServiceProvider.mockRejectedValueOnce(new Error("db"));
    expect(
      (
        await reqJson(makeApp(true), "POST", "/api/partners/register", {
          inviteCode: "PILOT-SECRET-2027",
          name: "Second Shop",
          category: "detailing",
          city: "Bengaluru",
        })
      ).status,
    ).toBe(500);
  });

  it("deletes firms (primary owner only) and cleans up partner attachments", async () => {
    mockStorage.getProviderAccess.mockResolvedValueOnce(undefined);
    expect((await reqJson(makeApp(true), "DELETE", "/api/partners/prov-x")).status).toBe(404);

    mockStorage.getProviderAccess.mockResolvedValueOnce({ ...sampleProvider, role: "manager", isPrimaryOwner: false });
    expect((await reqJson(makeApp(true), "DELETE", "/api/partners/prov-1")).status).toBe(403);

    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.deleteServiceProvider.mockResolvedValueOnce(["partners/prov-1/a.pdf"]);
    mockDelete.mockResolvedValueOnce(undefined);
    const deleted = await reqJson(makeApp(true), "DELETE", "/api/partners/prov-1");
    expect(deleted.status).toBe(200);
    expect(deleted.body).toEqual({ deleted: true, providerId: "prov-1" });
    expect(mockDelete).toHaveBeenCalledWith("partners/prov-1/a.pdf");

    mockStorage.getProviderAccess.mockRejectedValueOnce(new Error("db"));
    expect((await reqJson(makeApp(true), "DELETE", "/api/partners/prov-1")).status).toBe(500);
  });

  it("enforces role-based team member management (owner, manager, advisor, self-leave)", async () => {
    // List members
    mockStorage.getProviderAccess.mockResolvedValueOnce(undefined);
    expect((await reqJson(makeApp(true), "GET", "/api/partners/prov-1/members")).status).toBe(404);

    mockStorage.getProviderAccess.mockResolvedValueOnce({ ...sampleProvider, role: "advisor", isPrimaryOwner: false });
    expect((await reqJson(makeApp(true), "GET", "/api/partners/prov-1/members")).status).toBe(403);

    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getUserSummary.mockResolvedValueOnce({ id: "user-1", name: "Owner", email: "owner@example.com", picture: null });
    mockStorage.getProviderMembers.mockResolvedValueOnce([
      { id: "m-1", providerId: "prov-1", userId: null, email: "adv@example.com", role: "advisor", name: null, picture: null, createdAt: new Date() },
    ]);
    const listOk = await reqJson(makeApp(true), "GET", "/api/partners/prov-1/members");
    expect(listOk.status).toBe(200);
    expect(listOk.body.primaryOwner.email).toBe("owner@example.com");
    expect(listOk.body.members).toHaveLength(1);

    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getUserSummary.mockResolvedValueOnce(undefined);
    mockStorage.getProviderMembers.mockResolvedValueOnce([]);
    const listNoOwnerRow = await reqJson(makeApp(true), "GET", "/api/partners/prov-1/members");
    expect(listNoOwnerRow.status).toBe(200);

    mockStorage.getProviderAccess.mockRejectedValueOnce(new Error("db"));
    expect((await reqJson(makeApp(true), "GET", "/api/partners/prov-1/members")).status).toBe(500);

    // Add member
    mockStorage.getProviderAccess.mockResolvedValueOnce(undefined);
    expect((await reqJson(makeApp(true), "POST", "/api/partners/prov-1/members", { email: "a@b.com", role: "advisor" })).status).toBe(404);

    mockStorage.getProviderAccess.mockResolvedValueOnce({ ...sampleProvider, role: "advisor", isPrimaryOwner: false });
    expect((await reqJson(makeApp(true), "POST", "/api/partners/prov-1/members", { email: "a@b.com", role: "advisor" })).status).toBe(403);

    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    expect((await reqJson(makeApp(true), "POST", "/api/partners/prov-1/members", { email: "bad", role: "advisor" })).status).toBe(400);

    mockStorage.getProviderAccess.mockResolvedValueOnce({ ...sampleProvider, role: "manager", isPrimaryOwner: false });
    expect((await reqJson(makeApp(true), "POST", "/api/partners/prov-1/members", { email: "m@b.com", role: "manager" })).status).toBe(403);

    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getUserSummary.mockResolvedValueOnce({ id: "user-1", name: "Owner", email: "owner@example.com", picture: null });
    expect((await reqJson(makeApp(true), "POST", "/api/partners/prov-1/members", { email: "owner@example.com", role: "manager" })).status).toBe(409);

    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getUserSummary.mockResolvedValueOnce({ id: "user-1", name: "Owner", email: "owner@example.com", picture: null });
    mockStorage.addProviderMember.mockResolvedValueOnce({
      member: { id: "m-1", email: "dup@example.com", role: "advisor" },
      targetUserId: null,
      alreadyExists: true,
    });
    expect((await reqJson(makeApp(true), "POST", "/api/partners/prov-1/members", { email: "dup@example.com", role: "advisor" })).status).toBe(409);

    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getUserSummary.mockResolvedValueOnce({ id: "user-1", name: "Owner", email: "owner@example.com", picture: null });
    mockStorage.addProviderMember.mockResolvedValueOnce({
      member: { id: "m-2", email: "adv@example.com", role: "advisor", userId: "user-2" },
      targetUserId: "user-2",
      alreadyExists: false,
    });
    mockStorage.createNotification.mockResolvedValueOnce({ id: "n-team" });
    const added = await reqJson(makeApp(true), "POST", "/api/partners/prov-1/members", { email: "adv@example.com", role: "advisor" });
    expect(added.status).toBe(201);
    expect(mockStorage.createNotification).toHaveBeenCalledTimes(1);

    mockStorage.getProviderAccess.mockRejectedValueOnce(new Error("db"));
    expect((await reqJson(makeApp(true), "POST", "/api/partners/prov-1/members", { email: "a@b.com", role: "advisor" })).status).toBe(500);

    // Update role
    mockStorage.getProviderAccess.mockResolvedValueOnce(undefined);
    expect((await reqJson(makeApp(true), "PATCH", "/api/partners/prov-1/members/m-1", { role: "manager" })).status).toBe(404);

    mockStorage.getProviderAccess.mockResolvedValueOnce({ ...sampleProvider, role: "manager", isPrimaryOwner: false });
    expect((await reqJson(makeApp(true), "PATCH", "/api/partners/prov-1/members/m-1", { role: "owner" })).status).toBe(403);

    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    expect((await reqJson(makeApp(true), "PATCH", "/api/partners/prov-1/members/m-1", { role: "superadmin" })).status).toBe(400);

    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getProviderMemberById.mockResolvedValueOnce(undefined);
    expect((await reqJson(makeApp(true), "PATCH", "/api/partners/prov-1/members/m-9", { role: "manager" })).status).toBe(404);

    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getProviderMemberById.mockResolvedValueOnce({ id: "m-2", role: "advisor" });
    mockStorage.updateProviderMemberRole.mockResolvedValueOnce({ id: "m-2", role: "manager" });
    expect((await reqJson(makeApp(true), "PATCH", "/api/partners/prov-1/members/m-2", { role: "manager" })).status).toBe(200);

    mockStorage.getProviderAccess.mockRejectedValueOnce(new Error("db"));
    expect((await reqJson(makeApp(true), "PATCH", "/api/partners/prov-1/members/m-2", { role: "manager" })).status).toBe(500);

    // Remove member
    mockStorage.getProviderAccess.mockResolvedValueOnce(undefined);
    expect((await reqJson(makeApp(true), "DELETE", "/api/partners/prov-1/members/m-2")).status).toBe(404);

    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getProviderMemberById.mockResolvedValueOnce(undefined);
    expect((await reqJson(makeApp(true), "DELETE", "/api/partners/prov-1/members/m-9")).status).toBe(404);

    // Manager cannot remove another manager
    mockStorage.getProviderAccess.mockResolvedValueOnce({ ...sampleProvider, role: "manager", isPrimaryOwner: false });
    mockStorage.getProviderMemberById.mockResolvedValueOnce({ id: "m-3", userId: "user-3", role: "manager" });
    expect((await reqJson(makeApp(true), "DELETE", "/api/partners/prov-1/members/m-3")).status).toBe(403);

    // Manager can remove advisor
    mockStorage.getProviderAccess.mockResolvedValueOnce({ ...sampleProvider, role: "manager", isPrimaryOwner: false });
    mockStorage.getProviderMemberById.mockResolvedValueOnce({ id: "m-2", userId: "user-2", role: "advisor" });
    mockStorage.removeProviderMember.mockResolvedValueOnce(true);
    expect((await reqJson(makeApp(true), "DELETE", "/api/partners/prov-1/members/m-2")).status).toBe(200);

    // Advisor can leave themselves
    mockStorage.getProviderAccess.mockResolvedValueOnce({ ...sampleProvider, role: "advisor", isPrimaryOwner: false });
    mockStorage.getProviderMemberById.mockResolvedValueOnce({ id: "m-self", userId: "user-1", role: "advisor" });
    mockStorage.removeProviderMember.mockResolvedValueOnce(true);
    expect((await reqJson(makeApp(true), "DELETE", "/api/partners/prov-1/members/m-self")).status).toBe(200);

    mockStorage.getProviderAccess.mockRejectedValueOnce(new Error("db"));
    expect((await reqJson(makeApp(true), "DELETE", "/api/partners/prov-1/members/m-2")).status).toBe(500);
  });

  it("lists and creates partner bills with PDF upload validation", async () => {
    mockStorage.getServiceProvidersByUser.mockResolvedValueOnce([]);
    expect((await reqJson(makeApp(true), "GET", "/api/partners/bills")).status).toBe(403);

    mockStorage.getProviderAccess.mockResolvedValueOnce(undefined);
    expect((await reqJson(makeApp(true), "GET", "/api/partners/bills?providerId=bad")).status).toBe(403);

    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getSharedBillsByProvider.mockResolvedValueOnce([sampleBill]);
    const listByQuery = await reqJson(makeApp(true), "GET", "/api/partners/bills?providerId=prov-1");
    expect(listByQuery.status).toBe(200);
    expect(listByQuery.body).toHaveLength(1);

    mockStorage.getServiceProvidersByUser.mockResolvedValueOnce([sampleProvider]);
    mockStorage.getSharedBillsByProvider.mockResolvedValueOnce([sampleBill]);
    const list = await reqJson(makeApp(true), "GET", "/api/partners/bills");
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);

    mockStorage.getServiceProvidersByUser.mockRejectedValueOnce(new Error("db"));
    expect((await reqJson(makeApp(true), "GET", "/api/partners/bills")).status).toBe(500);

    mockStorage.getServiceProvidersByUser.mockResolvedValueOnce([]);
    expect((await reqForm(makeApp(true), "/api/partners/bills", new FormData())).status).toBe(403);

    mockStorage.getProviderAccess.mockResolvedValueOnce(undefined);
    const badProvFd = new FormData();
    badProvFd.append("providerId", "prov-bad");
    expect((await reqForm(makeApp(true), "/api/partners/bills", badProvFd)).status).toBe(403);

    // Invalid body
    mockStorage.getServiceProvidersByUser.mockResolvedValueOnce([sampleProvider]);
    const badFd = new FormData();
    badFd.append("registrationNumber", "KA");
    expect((await reqForm(makeApp(true), "/api/partners/bills", badFd)).status).toBe(400);

    // Valid body with bad plate normalization
    mockStorage.getServiceProvidersByUser.mockResolvedValueOnce([sampleProvider]);
    const badPlateFd = new FormData();
    badPlateFd.append("registrationNumber", "----");
    badPlateFd.append("vehicleModel", "Hyundai Creta");
    badPlateFd.append("title", "Service");
    badPlateFd.append("date", "2027-01-01");
    badPlateFd.append("odometerKm", "1000");
    badPlateFd.append("amount", "500");
    expect((await reqForm(makeApp(true), "/api/partners/bills", badPlateFd)).status).toBe(400);

    // Bad magic bytes
    mockStorage.getServiceProvidersByUser.mockResolvedValueOnce([sampleProvider]);
    const badFileFd = new FormData();
    badFileFd.append("registrationNumber", "KA 05 AB 7788");
    badFileFd.append("vehicleModel", "Hyundai Creta");
    badFileFd.append("title", "Service");
    badFileFd.append("date", "2027-01-01");
    badFileFd.append("odometerKm", "1000");
    badFileFd.append("amount", "500");
    badFileFd.append("items", "Oil\nFilter");
    badFileFd.append("file", new Blob(["not a pdf"], { type: "application/pdf" }), "fake.pdf");
    expect((await reqForm(makeApp(true), "/api/partners/bills", badFileFd)).status).toBe(400);

    // Valid PDF upload + JSON items + explicit providerId
    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockUpload.mockResolvedValueOnce("partners/prov-1/abc.pdf");
    mockStorage.createSharedBill.mockResolvedValueOnce(sampleBill);
    const okFd = new FormData();
    okFd.append("providerId", "prov-1");
    okFd.append("registrationNumber", "KA 05 AB 7788");
    okFd.append("vehicleModel", "Hyundai Creta");
    okFd.append("title", "40k Service");
    okFd.append("date", "2027-01-01");
    okFd.append("odometerKm", "39840");
    okFd.append("amount", "9250");
    okFd.append("resetsInterval", "true");
    okFd.append("items", JSON.stringify(["Oil change", "Brake pads"]));
    okFd.append(
      "file",
      new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], { type: "application/pdf" }),
      "bill.pdf",
    );
    const created = await reqForm(makeApp(true), "/api/partners/bills", okFd);
    expect(created.status).toBe(201);
    expect(mockUpload).toHaveBeenCalledTimes(1);

    mockStorage.getServiceProvidersByUser.mockRejectedValueOnce(new Error("db"));
    expect((await reqForm(makeApp(true), "/api/partners/bills", new FormData())).status).toBe(500);
  });

  it("edits unclaimed partner bills and locks claimed bills", async () => {
    mockStorage.getProviderAccess.mockResolvedValueOnce(undefined);
    expect((await reqJson(makeApp(true), "PATCH", "/api/partners/prov-1/bills/bill-1", {})).status).toBe(404);

    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getSharedBillByIdForProvider.mockResolvedValueOnce(undefined);
    expect((await reqJson(makeApp(true), "PATCH", "/api/partners/prov-1/bills/missing", {})).status).toBe(404);

    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getSharedBillByIdForProvider.mockResolvedValueOnce({ ...sampleBill, claimStatus: "claimed" });
    expect((await reqJson(makeApp(true), "PATCH", "/api/partners/prov-1/bills/bill-1", {})).status).toBe(409);

    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getSharedBillByIdForProvider.mockResolvedValueOnce(sampleBill);
    expect(
      (await reqJson(makeApp(true), "PATCH", "/api/partners/prov-1/bills/bill-1", { registrationNumber: "KA" })).status,
    ).toBe(400);

    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getSharedBillByIdForProvider.mockResolvedValueOnce(sampleBill);
    expect(
      (await reqJson(makeApp(true), "PATCH", "/api/partners/prov-1/bills/bill-1", { registrationNumber: "----" })).status,
    ).toBe(400);

    // Claim race condition returns 409
    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getSharedBillByIdForProvider.mockResolvedValueOnce(sampleBill);
    mockStorage.updateUnclaimedSharedBill.mockResolvedValueOnce(undefined);
    expect(
      (
        await reqJson(makeApp(true), "PATCH", "/api/partners/prov-1/bills/bill-1", {
          registrationNumber: "KL 41 S 6771",
          items: "Oil\nFilter",
        })
      ).status,
    ).toBe(409);

    // Successful update re-normalizes registrationKey
    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getSharedBillByIdForProvider.mockResolvedValueOnce(sampleBill);
    mockStorage.updateUnclaimedSharedBill.mockResolvedValueOnce({
      ...sampleBill,
      registrationNumber: "KL 41 S 6771",
      registrationKey: "KL41S6771",
    });
    const ok = await reqJson(makeApp(true), "PATCH", "/api/partners/prov-1/bills/bill-1", {
      registrationNumber: "kl 41 s 6771",
      items: ["SAM Coating"],
      resetsInterval: false,
      invoiceNumber: "KSI/0309/23-24",
      nextVisitHook: null,
      notes: "Fixed typo",
    });
    expect(ok.status).toBe(200);
    expect(ok.body.registrationKey).toBe("KL41S6771");
    expect(mockStorage.updateUnclaimedSharedBill).toHaveBeenCalledWith(
      "bill-1",
      "prov-1",
      expect.objectContaining({
        registrationNumber: "KL 41 S 6771",
        registrationKey: "KL41S6771",
        resetsInterval: false,
      }),
    );

    // Bad magic bytes on multipart PATCH
    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getSharedBillByIdForProvider.mockResolvedValueOnce(sampleBill);
    const badPatchFd = new FormData();
    badPatchFd.append("file", new Blob(["bad"], { type: "application/pdf" }), "bad.pdf");
    expect(
      (await reqForm(makeApp(true), "/api/partners/prov-1/bills/bill-1", badPatchFd, "PATCH")).status,
    ).toBe(400);

    // Multipart replace file + JSON items + string resetsInterval
    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getSharedBillByIdForProvider.mockResolvedValueOnce(sampleBill);
    mockUpload.mockResolvedValueOnce("partners/prov-1/new.pdf");
    mockDelete.mockResolvedValueOnce(undefined);
    mockStorage.updateUnclaimedSharedBill.mockResolvedValueOnce({
      ...sampleBill,
      fileUrl: "partners/prov-1/new.pdf",
      fileName: "new.pdf",
    });
    const replaceFd = new FormData();
    replaceFd.append("items", JSON.stringify(["Ceramic top-up"]));
    replaceFd.append("resetsInterval", "false");
    replaceFd.append(
      "file",
      new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], { type: "application/pdf" }),
      "new.pdf",
    );
    const replaced = await reqForm(makeApp(true), "/api/partners/prov-1/bills/bill-1", replaceFd, "PATCH");
    expect(replaced.status).toBe(200);
    expect(mockUpload).toHaveBeenCalledWith(
      expect.any(Buffer),
      expect.stringMatching(/^partners\/prov-1\//),
      "application/pdf",
    );
    expect(mockDelete).toHaveBeenCalledWith("partners/prov-1/abc.pdf");

    // Race condition after upload cleans up newly uploaded file
    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getSharedBillByIdForProvider.mockResolvedValueOnce(sampleBill);
    mockUpload.mockResolvedValueOnce("partners/prov-1/race.pdf");
    mockStorage.updateUnclaimedSharedBill.mockResolvedValueOnce(undefined);
    mockDelete.mockResolvedValueOnce(undefined);
    const raceFd = new FormData();
    raceFd.append("items", "   ");
    raceFd.append("resetsInterval", "true");
    raceFd.append(
      "file",
      new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], { type: "application/pdf" }),
      "race.pdf",
    );
    expect(
      (await reqForm(makeApp(true), "/api/partners/prov-1/bills/bill-1", raceFd, "PATCH")).status,
    ).toBe(409);
    expect(mockDelete).toHaveBeenCalledWith("partners/prov-1/race.pdf");

    // Remove existing file via JSON removeFile: true + invalid JSON scalar items fallback
    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getSharedBillByIdForProvider.mockResolvedValueOnce(sampleBill);
    mockStorage.updateUnclaimedSharedBill.mockResolvedValueOnce({
      ...sampleBill,
      fileUrl: null,
      fileName: null,
    });
    mockDelete.mockResolvedValueOnce(undefined);
    const removed = await reqJson(makeApp(true), "PATCH", "/api/partners/prov-1/bills/bill-1", {
      removeFile: true,
      items: '"single"',
    });
    expect(removed.status).toBe(200);
    expect(mockStorage.updateUnclaimedSharedBill).toHaveBeenLastCalledWith(
      "bill-1",
      "prov-1",
      expect.objectContaining({ fileUrl: null, fileName: null }),
    );
    expect(mockDelete).toHaveBeenCalledWith("partners/prov-1/abc.pdf");

    mockStorage.getProviderAccess.mockRejectedValueOnce(new Error("db"));
    expect((await reqJson(makeApp(true), "PATCH", "/api/partners/prov-1/bills/bill-1", {})).status).toBe(500);
  });

  it("deletes unclaimed partner bills and locks claimed bills", async () => {
    mockStorage.getProviderAccess.mockResolvedValueOnce(undefined);
    expect((await reqJson(makeApp(true), "DELETE", "/api/partners/prov-1/bills/bill-1")).status).toBe(404);

    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getSharedBillByIdForProvider.mockResolvedValueOnce(undefined);
    expect((await reqJson(makeApp(true), "DELETE", "/api/partners/prov-1/bills/missing")).status).toBe(404);

    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getSharedBillByIdForProvider.mockResolvedValueOnce({ ...sampleBill, claimStatus: "claimed" });
    expect((await reqJson(makeApp(true), "DELETE", "/api/partners/prov-1/bills/bill-1")).status).toBe(409);

    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getSharedBillByIdForProvider.mockResolvedValueOnce(sampleBill);
    mockStorage.deleteUnclaimedSharedBill.mockResolvedValueOnce(undefined);
    expect((await reqJson(makeApp(true), "DELETE", "/api/partners/prov-1/bills/bill-1")).status).toBe(409);

    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getSharedBillByIdForProvider.mockResolvedValueOnce(sampleBill);
    mockStorage.deleteUnclaimedSharedBill.mockResolvedValueOnce(sampleBill);
    mockDelete.mockResolvedValueOnce(undefined);
    const delOk = await reqJson(makeApp(true), "DELETE", "/api/partners/prov-1/bills/bill-1");
    expect(delOk.status).toBe(200);
    expect(delOk.body).toEqual({ deleted: true, billId: "bill-1" });
    expect(mockDelete).toHaveBeenCalledWith("partners/prov-1/abc.pdf");

    mockStorage.getProviderAccess.mockResolvedValueOnce(sampleProvider);
    mockStorage.getSharedBillByIdForProvider.mockResolvedValueOnce(sampleBill);
    mockStorage.deleteUnclaimedSharedBill.mockResolvedValueOnce(sampleBill);
    mockDelete.mockRejectedValueOnce(new Error("storage down"));
    const delWarn = await reqJson(makeApp(true), "DELETE", "/api/partners/prov-1/bills/bill-1");
    expect(delWarn.status).toBe(200);

    mockStorage.getProviderAccess.mockRejectedValueOnce(new Error("db"));
    expect((await reqJson(makeApp(true), "DELETE", "/api/partners/prov-1/bills/bill-1")).status).toBe(500);
  });

  it("handles public claim preview and claim validation + auto-create vehicle", async () => {
    expect((await reqJson(makeApp(false), "GET", "/api/claims/!!")).status).toBe(400);

    mockStorage.getSharedBillByToken.mockResolvedValueOnce(undefined);
    expect((await reqJson(makeApp(false), "GET", "/api/claims/PG7788-AB12CD")).status).toBe(404);

    mockStorage.getSharedBillByToken.mockResolvedValueOnce(sampleBill);
    mockStorage.getServiceProviderById.mockResolvedValueOnce(sampleProvider);
    const preview = await reqJson(makeApp(false), "GET", "/api/claims/PG7788-AB12CD");
    expect(preview.status).toBe(200);
    expect(preview.body.workshop).toBe("TorqueWorks FNG");
    expect(preview.body.fileUrl).toBeUndefined();

    mockStorage.getSharedBillByToken.mockRejectedValueOnce(new Error("db"));
    expect((await reqJson(makeApp(false), "GET", "/api/claims/PG7788-AB12CD")).status).toBe(500);

    // Claim endpoint errors
    expect((await reqJson(makeApp(true), "POST", "/api/claims/!!/claim", {})).status).toBe(400);
    expect((await reqJson(makeApp(true), "POST", "/api/claims/PG7788-AB12CD/claim", {})).status).toBe(400);

    mockStorage.getSharedBillByToken.mockResolvedValueOnce(undefined);
    expect(
      (await reqJson(makeApp(true), "POST", "/api/claims/PG7788-AB12CD/claim", { registrationNumber: "KA05AB7788" })).status,
    ).toBe(404);

    mockStorage.getSharedBillByToken.mockResolvedValueOnce({ ...sampleBill, claimStatus: "claimed" });
    expect(
      (await reqJson(makeApp(true), "POST", "/api/claims/PG7788-AB12CD/claim", { registrationNumber: "KA05AB7788" })).status,
    ).toBe(409);

    mockStorage.getSharedBillByToken.mockResolvedValueOnce(sampleBill);
    expect(
      (await reqJson(makeApp(true), "POST", "/api/claims/PG7788-AB12CD/claim", { registrationNumber: "KA01XX9999" })).status,
    ).toBe(400);

    mockStorage.getSharedBillByToken.mockResolvedValueOnce(sampleBill);
    expect(
      (
        await reqJson(makeApp(true), "POST", "/api/claims/PG7788-AB12CD/claim", {
          registrationNumber: "KA05AB7788",
          invoiceNumber: "WRONG",
        })
      ).status,
    ).toBe(400);

    // Successful claim creating new vehicle + copying PDF attachment
    mockStorage.getSharedBillByToken.mockResolvedValueOnce(sampleBill);
    mockStorage.getServiceProviderById.mockResolvedValueOnce(sampleProvider);
    mockStorage.findVehicleByRegistrationKey.mockResolvedValueOnce(undefined);
    mockStorage.createVehicle.mockResolvedValueOnce(sampleVehicle);
    mockStorage.markSharedBillClaimed.mockResolvedValueOnce({ ...sampleBill, claimStatus: "claimed" });
    mockDownload.mockResolvedValueOnce({ buffer: Buffer.from("%PDF-"), contentType: "application/pdf" });
    mockUpload.mockResolvedValueOnce("user-1/veh-1/copy.pdf");
    mockStorage.createServiceRecord.mockResolvedValueOnce({ id: "rec-1" });
    mockStorage.createNotification.mockResolvedValueOnce({ id: "n-1" });

    const claimed = await reqJson(makeApp(true), "POST", "/api/claims/PG7788-AB12CD/claim", {
      registrationNumber: "ka-05-ab-7788",
      invoiceNumber: "TW-27-1234",
    });
    expect(claimed.status).toBe(201);
    expect(claimed.body.vehicleCreated).toBe(true);
    expect(mockUpload).toHaveBeenCalledWith(
      expect.any(Buffer),
      expect.stringMatching(/^user-1\/veh-1\//),
      "application/pdf",
    );

    // Already claimed race condition (markSharedBillClaimed returns undefined)
    mockStorage.getSharedBillByToken.mockResolvedValueOnce(sampleBill);
    mockStorage.getServiceProviderById.mockResolvedValueOnce(sampleProvider);
    mockStorage.getVehicle.mockResolvedValueOnce(sampleVehicle);
    mockStorage.markSharedBillClaimed.mockResolvedValueOnce(undefined);
    expect(
      (
        await reqJson(makeApp(true), "POST", "/api/claims/PG7788-AB12CD/claim", {
          registrationNumber: "KA05AB7788",
          vehicleId: "veh-1",
        })
      ).status,
    ).toBe(409);

    mockStorage.getSharedBillByToken.mockRejectedValueOnce(new Error("db"));
    expect(
      (await reqJson(makeApp(true), "POST", "/api/claims/PG7788-AB12CD/claim", { registrationNumber: "KA05AB7788" })).status,
    ).toBe(500);
  });

  it("returns privacy-safe pending bills and verifies Invoice # on garage claim", async () => {
    mockStorage.getVehicle.mockResolvedValueOnce(undefined);
    expect((await reqJson(makeApp(true), "GET", "/api/vehicles/veh-1/pending-bills")).status).toBe(404);

    mockStorage.getVehicle.mockResolvedValueOnce({ ...sampleVehicle, registrationNumber: null, registrationKey: null });
    const empty = await reqJson(makeApp(true), "GET", "/api/vehicles/veh-1/pending-bills");
    expect(empty.status).toBe(200);
    expect(empty.body).toEqual({ count: 0, bills: [] });

    mockStorage.getVehicle.mockResolvedValueOnce(sampleVehicle);
    mockStorage.getUnclaimedBillsByRegistrationKey.mockResolvedValueOnce([sampleBill]);
    mockStorage.getServiceProviderById.mockResolvedValueOnce(sampleProvider);
    const pending = await reqJson(makeApp(true), "GET", "/api/vehicles/veh-1/pending-bills");
    expect(pending.status).toBe(200);
    expect(pending.body.count).toBe(1);
    expect(pending.body.bills[0].amount).toBeUndefined();
    expect(pending.body.bills[0].invoiceNumber).toBeUndefined();
    expect(pending.body.bills[0].claimToken).toBeUndefined();

    mockStorage.getVehicle.mockRejectedValueOnce(new Error("db"));
    expect((await reqJson(makeApp(true), "GET", "/api/vehicles/veh-1/pending-bills")).status).toBe(500);

    // Garage claim errors
    mockStorage.getVehicle.mockResolvedValueOnce(undefined);
    expect((await reqJson(makeApp(true), "POST", "/api/vehicles/veh-1/pending-bills/bill-1/claim", {})).status).toBe(404);

    mockStorage.getVehicle.mockResolvedValueOnce({ ...sampleVehicle, registrationNumber: null, registrationKey: null });
    expect((await reqJson(makeApp(true), "POST", "/api/vehicles/veh-1/pending-bills/bill-1/claim", {})).status).toBe(400);

    mockStorage.getVehicle.mockResolvedValueOnce(sampleVehicle);
    expect((await reqJson(makeApp(true), "POST", "/api/vehicles/veh-1/pending-bills/bill-1/claim", {})).status).toBe(400);

    mockStorage.getVehicle.mockResolvedValueOnce(sampleVehicle);
    mockStorage.getUnclaimedBillById.mockResolvedValueOnce(undefined);
    expect(
      (
        await reqJson(makeApp(true), "POST", "/api/vehicles/veh-1/pending-bills/bill-1/claim", {
          invoiceNumber: "TW-27-1234",
        })
      ).status,
    ).toBe(404);

    mockStorage.getVehicle.mockResolvedValueOnce(sampleVehicle);
    mockStorage.getUnclaimedBillById.mockResolvedValueOnce(sampleBill);
    expect(
      (
        await reqJson(makeApp(true), "POST", "/api/vehicles/veh-1/pending-bills/bill-1/claim", {
          invoiceNumber: "WRONG-NUM",
        })
      ).status,
    ).toBe(403);

    mockStorage.getVehicle.mockResolvedValueOnce(sampleVehicle);
    mockStorage.getUnclaimedBillById.mockResolvedValueOnce(sampleBill);
    mockStorage.markSharedBillClaimed.mockResolvedValueOnce(undefined);
    expect(
      (
        await reqJson(makeApp(true), "POST", "/api/vehicles/veh-1/pending-bills/bill-1/claim", {
          invoiceNumber: "TW-27-1234",
        })
      ).status,
    ).toBe(409);

    // Success
    mockStorage.getVehicle.mockResolvedValueOnce(sampleVehicle);
    mockStorage.getUnclaimedBillById.mockResolvedValueOnce(sampleBill);
    mockStorage.markSharedBillClaimed.mockResolvedValueOnce({ ...sampleBill, claimStatus: "claimed" });
    mockDownload.mockResolvedValueOnce({ buffer: Buffer.from("%PDF-"), contentType: "application/pdf" });
    mockUpload.mockResolvedValueOnce("user-1/veh-1/copy2.pdf");
    mockStorage.createServiceRecord.mockResolvedValueOnce({ id: "rec-2" });
    mockStorage.createNotification.mockResolvedValueOnce({ id: "n-2" });
    const ok = await reqJson(makeApp(true), "POST", "/api/vehicles/veh-1/pending-bills/bill-1/claim", {
      invoiceNumber: "tw-27-1234",
    });
    expect(ok.status).toBe(201);
    expect(ok.body.serviceRecordId).toBe("rec-2");

    mockStorage.getVehicle.mockRejectedValueOnce(new Error("db"));
    expect(
      (
        await reqJson(makeApp(true), "POST", "/api/vehicles/veh-1/pending-bills/bill-1/claim", {
          invoiceNumber: "TW-27-1234",
        })
      ).status,
    ).toBe(500);
  });

  it("covers fallback branches for optional fields, missing provider, and copy errors", async () => {
    // Bill without file, auto-generated invoice ref, newline items, resetsInterval false
    mockStorage.getServiceProvidersByUser.mockResolvedValueOnce([sampleProvider]);
    mockStorage.createSharedBill.mockResolvedValueOnce({ ...sampleBill, fileUrl: null, nextVisitHook: null });
    const noFileFd = new FormData();
    noFileFd.append("registrationNumber", "KA 05 AB 7788");
    noFileFd.append("vehicleModel", "Hyundai Creta");
    noFileFd.append("title", "Express Wash");
    noFileFd.append("date", "2027-01-01");
    noFileFd.append("odometerKm", "40000");
    noFileFd.append("amount", "500");
    noFileFd.append("resetsInterval", "false");
    noFileFd.append("items", "Foam wash\nVacuum");
    expect((await reqForm(makeApp(true), "/api/partners/bills", noFileFd)).status).toBe(201);

    // Invalid JSON items falls back to newline split; non-array JSON also covered
    mockStorage.getServiceProvidersByUser.mockResolvedValueOnce([sampleProvider]);
    mockStorage.createSharedBill.mockResolvedValueOnce(sampleBill);
    const jsonScalarFd = new FormData();
    jsonScalarFd.append("registrationNumber", "KA 05 AB 7788");
    jsonScalarFd.append("vehicleModel", "Hyundai Creta");
    jsonScalarFd.append("title", "Quick Check");
    jsonScalarFd.append("date", "2027-01-01");
    jsonScalarFd.append("odometerKm", "40100");
    jsonScalarFd.append("amount", "0");
    jsonScalarFd.append("items", '"single item"');
    expect((await reqForm(makeApp(true), "/api/partners/bills", jsonScalarFd)).status).toBe(201);

    // Public claim preview when provider row is missing
    mockStorage.getSharedBillByToken.mockResolvedValueOnce({ ...sampleBill, fileUrl: null });
    mockStorage.getServiceProviderById.mockResolvedValueOnce(undefined);
    const missingProv = await reqJson(makeApp(false), "GET", "/api/claims/PG7788-AB12CD");
    expect(missingProv.status).toBe(200);
    expect(missingProv.body.workshop).toBe("Partner Workshop");

    // Claim succeeds even if attachment copy fails, with missing provider & no nextVisitHook
    mockStorage.getSharedBillByToken.mockResolvedValueOnce({
      ...sampleBill,
      nextVisitHook: null,
      resetsInterval: false,
    });
    mockStorage.getServiceProviderById.mockResolvedValueOnce(undefined);
    mockStorage.findVehicleByRegistrationKey.mockResolvedValueOnce(undefined);
    mockStorage.createVehicle.mockResolvedValueOnce(sampleVehicle);
    mockStorage.markSharedBillClaimed.mockResolvedValueOnce({ ...sampleBill, claimStatus: "claimed" });
    mockDownload.mockRejectedValueOnce(new Error("supabase down"));
    mockStorage.createServiceRecord.mockResolvedValueOnce({ id: "rec-3" });
    mockStorage.createNotification.mockResolvedValueOnce({ id: "n-3" });
    const claimCopyFail = await reqJson(makeApp(true), "POST", "/api/claims/PG7788-AB12CD/claim", {
      registrationNumber: "KA05AB7788",
    });
    expect(claimCopyFail.status).toBe(201);

    // Array items (multiple form fields with same key) + null-city provider
    mockStorage.getServiceProvidersByUser.mockResolvedValueOnce([{ ...sampleProvider, name: "!!!", city: "" }]);
    mockStorage.createSharedBill.mockResolvedValueOnce(sampleBill);
    const arrFd = new FormData();
    arrFd.append("registrationNumber", "KA 05 AB 7788");
    arrFd.append("vehicleModel", "Hyundai Creta");
    arrFd.append("title", "Alignment");
    arrFd.append("date", "2027-01-01");
    arrFd.append("odometerKm", "40200");
    arrFd.append("amount", "1200");
    arrFd.append("items", "Wheel alignment");
    arrFd.append("items", "Balancing");
    expect((await reqForm(makeApp(true), "/api/partners/bills", arrFd)).status).toBe(201);

    // Unsupported MIME type rejected by multer fileFilter
    mockStorage.getServiceProvidersByUser.mockResolvedValueOnce([sampleProvider]);
    const badMimeFd = new FormData();
    badMimeFd.append("registrationNumber", "KA 05 AB 7788");
    badMimeFd.append("vehicleModel", "Hyundai Creta");
    badMimeFd.append("title", "Service");
    badMimeFd.append("date", "2027-01-01");
    badMimeFd.append("odometerKm", "40200");
    badMimeFd.append("amount", "500");
    badMimeFd.append("file", new Blob(["hi"], { type: "text/plain" }), "note.txt");
    expect((await reqForm(makeApp(true), "/api/partners/bills", badMimeFd)).status).toBe(500);

    // Claim with empty provider city and invoiceNumber omitted; pending bills with empty reg plate
    mockStorage.getSharedBillByToken.mockResolvedValueOnce({ ...sampleBill, vehicleModel: "Creta", fileUrl: null, invoiceNumber: "TW-27-1234" });
    mockStorage.getServiceProviderById.mockResolvedValueOnce({ ...sampleProvider, city: "" });
    mockStorage.findVehicleByRegistrationKey.mockResolvedValueOnce(undefined);
    mockStorage.createVehicle.mockResolvedValueOnce({ ...sampleVehicle, nickname: "Creta" });
    mockStorage.markSharedBillClaimed.mockResolvedValueOnce({ ...sampleBill, claimStatus: "claimed" });
    mockStorage.createServiceRecord.mockResolvedValueOnce({ id: "rec-5" });
    mockStorage.createNotification.mockResolvedValueOnce({ id: "n-5" });
    expect(
      (
        await reqJson(makeApp(true), "POST", "/api/claims/PG7788-AB12CD/claim", {
          registrationNumber: "KA05AB7788",
        })
      ).status,
    ).toBe(201);

    // Pending bills fallback to registrationNumber when registrationKey is null
    mockStorage.getVehicle.mockResolvedValueOnce({
      ...sampleVehicle,
      registrationKey: null,
      registrationNumber: "KA 05 AB 7788",
    });
    mockStorage.getUnclaimedBillsByRegistrationKey.mockResolvedValueOnce([sampleBill]);
    mockStorage.getServiceProviderById.mockResolvedValueOnce(undefined);
    const pendingFallback = await reqJson(makeApp(true), "GET", "/api/vehicles/veh-1/pending-bills");
    expect(pendingFallback.status).toBe(200);
    expect(pendingFallback.body.bills[0].workshop).toBe("Partner Workshop");

    // Garage claim succeeds when attachment copy fails and provider missing
    mockStorage.getVehicle.mockResolvedValueOnce({
      ...sampleVehicle,
      registrationKey: null,
      registrationNumber: "KA 05 AB 7788",
    });
    mockStorage.getUnclaimedBillById.mockResolvedValueOnce({ ...sampleBill, nextVisitHook: null });
    mockStorage.markSharedBillClaimed.mockResolvedValueOnce({ ...sampleBill, claimStatus: "claimed" });
    mockDownload.mockRejectedValueOnce(new Error("supabase down"));
    mockStorage.getServiceProviderById.mockResolvedValueOnce(undefined);
    mockStorage.createServiceRecord.mockResolvedValueOnce({ id: "rec-4" });
    mockStorage.createNotification.mockResolvedValueOnce({ id: "n-4" });
    const garageCopyFail = await reqJson(
      makeApp(true),
      "POST",
      "/api/vehicles/veh-1/pending-bills/bill-1/claim",
      { invoiceNumber: "TW-27-1234" },
    );
    expect(garageCopyFail.status).toBe(201);
  });
});
