import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import { createServer } from "http";

vi.mock("../server/storage", () => ({
  storage: {
    getVehicles: vi.fn(),
    getVehicle: vi.fn(),
    createVehicle: vi.fn(),
    updateVehicle: vi.fn(),
    deleteVehicle: vi.fn(),
    isVehicleOwner: vi.fn(),
    getServiceRecords: vi.fn(),
    createServiceRecord: vi.fn(),
    updateServiceRecord: vi.fn(),
    deleteServiceRecord: vi.fn(),
    getBuildNotes: vi.fn(),
    upsertBuildNotes: vi.fn(),
    getDocuments: vi.fn(),
    getDocumentsByUser: vi.fn(),
    createDocument: vi.fn(),
    updateDocument: vi.fn(),
    deleteDocument: vi.fn(),
    getFuelLogs: vi.fn(),
    createFuelLog: vi.fn(),
    updateFuelLog: vi.fn(),
    deleteFuelLog: vi.fn(),
    canAccessVehicle: vi.fn(),
    getShares: vi.fn(),
    shareVehicle: vi.fn(),
    unshareVehicle: vi.fn(),
    findUserByEmail: vi.fn(),
    createNotification: vi.fn(),
    getNotifications: vi.fn(),
    markNotificationRead: vi.fn(),
    markAllNotificationsRead: vi.fn(),
    clearNotifications: vi.fn(),
    upsertPushToken: vi.fn(),
    deletePushToken: vi.fn(),
    getPushTokensForUser: vi.fn().mockResolvedValue([]),
    getPublicStats: vi.fn(),
  },
}));

vi.mock("../server/supabase-storage", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../server/supabase-storage")>();
  return {
    ...actual,
    uploadToSupabase: vi.fn(),
    deleteFromSupabase: vi.fn(),
    createSignedUrl: vi.fn(),
    downloadFromSupabase: vi.fn(),
  };
});

import { registerRoutes, shouldAdvanceOdometer } from "../server/routes";
import { storage } from "../server/storage";
import { createSignedUrl, deleteFromSupabase, downloadFromSupabase, uploadToSupabase } from "../server/supabase-storage";
import { ReceiptParseError, resetDailyScanLimits, setReceiptParserProvider } from "../server/receipt-parser";

const mockCreateSignedUrl = createSignedUrl as unknown as ReturnType<typeof vi.fn>;
const mockDeleteFromSupabase = deleteFromSupabase as unknown as ReturnType<typeof vi.fn>;
const mockDownloadFromSupabase = downloadFromSupabase as unknown as ReturnType<typeof vi.fn>;
const mockUploadToSupabase = uploadToSupabase as unknown as ReturnType<typeof vi.fn>;

const mockStorage = storage as unknown as Record<string, ReturnType<typeof vi.fn>>;
const testUser = { id: "user-1", email: "test@test.com", name: "Test" };

function buildApp(authenticated = true) {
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
  return app;
}

async function request(app: express.Express, method: string, url: string, body?: any) {
  const httpServer = createServer(app);
  await registerRoutes(httpServer, app);

  return new Promise<{ status: number; body: any }>((resolve) => {
    httpServer.listen(0, () => {
      const addr = httpServer.address() as any;
      const options: RequestInit = {
        method,
        headers: { "Content-Type": "application/json" },
      };
      if (body) options.body = JSON.stringify(body);

      fetch(`http://127.0.0.1:${addr.port}${url}`, options)
        .then(async (res) => {
          const text = await res.text();
          let json;
          try { json = JSON.parse(text); } catch { json = text; }
          httpServer.close();
          resolve({ status: res.status, body: json });
        });
    });
  });
}

describe("Vehicle routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 for unauthenticated requests", async () => {
    const app = buildApp(false);
    const res = await request(app, "GET", "/api/vehicles");
    expect(res.status).toBe(401);
  });

  it("GET /api/vehicles returns vehicle list", async () => {
    const vehicles = [
      { id: "v1", nickname: "Bike", model: "Honda", year: "2021" },
    ];
    mockStorage.getVehicles.mockResolvedValue(vehicles);

    const app = buildApp();
    const res = await request(app, "GET", "/api/vehicles");
    expect(res.status).toBe(200);
    expect(res.body).toEqual(vehicles);
    expect(mockStorage.getVehicles).toHaveBeenCalledWith("user-1");
  });

  it("POST /api/vehicles creates a vehicle with valid data", async () => {
    const newVehicle = { id: "v2", nickname: "Car", model: "VW Taigun", year: "2022", fuelType: "petrol" };
    mockStorage.createVehicle.mockResolvedValue(newVehicle);

    const app = buildApp();
    const res = await request(app, "POST", "/api/vehicles", {
      nickname: "Car",
      model: "VW Taigun",
      year: "2022",
      fuelType: "petrol",
    });
    expect(res.status).toBe(201);
    expect(res.body).toEqual(newVehicle);
  });

  it("POST /api/vehicles normalizes optional registrationNumber into registrationKey", async () => {
    const newVehicle = {
      id: "v2",
      nickname: "Taigun",
      model: "VW Taigun",
      year: "2023",
      registrationNumber: "KA 05 AB 7788",
      registrationKey: "KA05AB7788",
      fuelType: "petrol",
    };
    mockStorage.createVehicle.mockResolvedValueOnce(newVehicle);
    const app = buildApp();
    const res = await request(app, "POST", "/api/vehicles", {
      nickname: "Taigun",
      model: "VW Taigun",
      year: "2023",
      registrationNumber: "ka 05 ab 7788",
      vin: " mblha10ewn9123456 ",
      fuelType: "petrol",
    });
    expect(res.status).toBe(201);
    expect(mockStorage.createVehicle).toHaveBeenCalledWith(
      "user-1",
      expect.objectContaining({
        registrationNumber: "KA 05 AB 7788",
        registrationKey: "KA05AB7788",
        vin: "MBLHA10EWN9123456",
      }),
    );

    mockStorage.createVehicle.mockResolvedValueOnce({ ...newVehicle, registrationNumber: null, registrationKey: null, vin: null });
    const cleared = await request(app, "POST", "/api/vehicles", {
      nickname: "Taigun",
      model: "VW Taigun",
      year: "2023",
      registrationNumber: "   ",
      vin: "   ",
      fuelType: "petrol",
    });
    expect(cleared.status).toBe(201);
    expect(mockStorage.createVehicle).toHaveBeenLastCalledWith(
      "user-1",
      expect.objectContaining({
        registrationNumber: null,
        registrationKey: null,
        vin: null,
      }),
    );
  });

  it("PATCH /api/vehicles/:id normalizes registrationNumber updates", async () => {
    mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
    mockStorage.updateVehicle.mockResolvedValueOnce({
      id: "v2",
      nickname: "Taigun",
      model: "VW Taigun",
      year: "2023",
      registrationNumber: "KA 03 MN 4829",
      registrationKey: "KA03MN4829",
      vin: "MEXB22CW9PT012345",
    });
    const app = buildApp();
    const res = await request(app, "PATCH", "/api/vehicles/v2", {
      registrationNumber: "ka-03-mn-4829",
      vin: "mexb22cw9pt012345",
    });
    expect(res.status).toBe(200);
    expect(mockStorage.updateVehicle).toHaveBeenCalledWith(
      "v2",
      "user-1",
      expect.objectContaining({
        registrationNumber: "KA-03-MN-4829",
        registrationKey: "KA03MN4829",
        vin: "MEXB22CW9PT012345",
      }),
    );

    mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
    mockStorage.updateVehicle.mockResolvedValueOnce({ id: "v2", registrationNumber: null, registrationKey: null, vin: null });
    const resClear = await request(app, "PATCH", "/api/vehicles/v2", { registrationNumber: "", vin: "" });
    expect(resClear.status).toBe(200);
    expect(mockStorage.updateVehicle).toHaveBeenLastCalledWith(
      "v2",
      "user-1",
      expect.objectContaining({
        registrationNumber: null,
        registrationKey: null,
        vin: null,
      }),
    );
  });

  it("POST /api/vehicles rejects invalid data", async () => {
    const app = buildApp();
    const res = await request(app, "POST", "/api/vehicles", {
      nickname: "Car",
      // missing model and year
    });
    expect(res.status).toBe(400);
  });

  it("PATCH /api/vehicles/:id updates a vehicle", async () => {
    const updated = { id: "v1", nickname: "Updated", model: "Honda", year: "2021" };
    mockStorage.isVehicleOwner.mockResolvedValue(true);
    mockStorage.updateVehicle.mockResolvedValue(updated);

    const app = buildApp();
    const res = await request(app, "PATCH", "/api/vehicles/v1", {
      nickname: "Updated",
    });
    expect(res.status).toBe(200);
    expect(res.body.nickname).toBe("Updated");
  });

  it("PATCH /api/vehicles/:id returns 403 for non-owner", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(false);

    const app = buildApp();
    const res = await request(app, "PATCH", "/api/vehicles/unknown", {
      nickname: "Updated",
    });
    expect(res.status).toBe(403);
  });

  it("DELETE /api/vehicles/:id requires ownership", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(false);

    const app = buildApp();
    const res = await request(app, "DELETE", "/api/vehicles/v1");
    expect(res.status).toBe(403);
  });

  it("DELETE /api/vehicles/:id succeeds for owner and deletes stored files", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(true);
    mockStorage.getDocuments.mockResolvedValueOnce([{ id: "d1", fileUrl: "user-1/v1/ins.pdf" }]);
    mockStorage.getServiceRecords.mockResolvedValueOnce([{ id: "s1", fileUrl: "user-1/v1/services/bill.pdf" }]);
    mockDeleteFromSupabase.mockResolvedValue(undefined);
    mockStorage.deleteVehicle.mockResolvedValue(undefined);

    const app = buildApp();
    const res = await request(app, "DELETE", "/api/vehicles/v1");
    expect(res.status).toBe(204);
    expect(mockDeleteFromSupabase).toHaveBeenCalledWith("user-1/v1/ins.pdf");
    expect(mockDeleteFromSupabase).toHaveBeenCalledWith("user-1/v1/services/bill.pdf");
  });
});

describe("Service record routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET /api/vehicles/:id/services returns 404 for unknown vehicle", async () => {
    mockStorage.getVehicle.mockResolvedValue(undefined);

    const app = buildApp();
    const res = await request(app, "GET", "/api/vehicles/unknown/services");
    expect(res.status).toBe(404);
  });

  it("GET /api/vehicles/:id/services returns records for valid vehicle", async () => {
    mockStorage.getVehicle.mockResolvedValue({ id: "v1" });
    mockStorage.getServiceRecords.mockResolvedValue([
      { id: "s1", title: "Oil change" },
    ]);

    const app = buildApp();
    const res = await request(app, "GET", "/api/vehicles/v1/services");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });

  it("PATCH /api/vehicles/:id/services/:svcId passes vehicleId to storage", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(true);
    mockStorage.updateServiceRecord.mockResolvedValue({ id: "s1", title: "Updated" });

    const app = buildApp();
    const res = await request(app, "PATCH", "/api/vehicles/v1/services/s1", {
      title: "Updated",
    });
    expect(res.status).toBe(200);
    expect(res.body.title).toBe("Updated");
    expect(mockStorage.updateServiceRecord).toHaveBeenCalledWith("s1", "v1", expect.any(Object));
  });

  it("PATCH /api/vehicles/:id/services/:svcId returns 404 for unknown record", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(true);
    mockStorage.updateServiceRecord.mockResolvedValue(undefined);

    const app = buildApp();
    const res = await request(app, "PATCH", "/api/vehicles/v1/services/unknown", {
      title: "Updated",
    });
    expect(res.status).toBe(404);
  });

  it("DELETE /api/vehicles/:id/services/:svcId passes vehicleId to storage", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(true);
    mockStorage.deleteServiceRecord.mockResolvedValue(true);

    const app = buildApp();
    const res = await request(app, "DELETE", "/api/vehicles/v1/services/s1");
    expect(res.status).toBe(204);
    expect(mockStorage.deleteServiceRecord).toHaveBeenCalledWith("s1", "v1");
  });

  it("DELETE /api/vehicles/:id/services/:svcId returns 404 when record not in vehicle", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(true);
    mockStorage.deleteServiceRecord.mockResolvedValue(false);

    const app = buildApp();
    const res = await request(app, "DELETE", "/api/vehicles/v1/services/s-other");
    expect(res.status).toBe(404);
  });

  it("DELETE /api/vehicles/:id/services/:svcId returns 403 for non-owner", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(false);

    const app = buildApp();
    const res = await request(app, "DELETE", "/api/vehicles/v1/services/s1");
    expect(res.status).toBe(403);
  });
});

describe("Build notes routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET /api/vehicles/:id/notes returns 404 for unknown vehicle", async () => {
    mockStorage.getVehicle.mockResolvedValue(undefined);

    const app = buildApp();
    const res = await request(app, "GET", "/api/vehicles/unknown/notes");
    expect(res.status).toBe(404);
  });

  it("GET /api/vehicles/:id/notes returns notes", async () => {
    mockStorage.getVehicle.mockResolvedValue({ id: "v1" });
    mockStorage.getBuildNotes.mockResolvedValue([{ id: "n1", key: "Engine", value: "Stock" }]);

    const app = buildApp();
    const res = await request(app, "GET", "/api/vehicles/v1/notes");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });

  it("PUT /api/vehicles/:id/notes rejects non-array body", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(true);

    const app = buildApp();
    const res = await request(app, "PUT", "/api/vehicles/v1/notes", { key: "Engine" });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain("array");
  });

  it("PUT /api/vehicles/:id/notes rejects invalid note objects", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(true);

    const app = buildApp();
    const res = await request(app, "PUT", "/api/vehicles/v1/notes", [
      { key: "", value: "Tuned" }, // key too short
    ]);
    expect(res.status).toBe(400);
  });

  it("PUT /api/vehicles/:id/notes rejects notes with missing fields", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(true);

    const app = buildApp();
    const res = await request(app, "PUT", "/api/vehicles/v1/notes", [
      { foo: "bar" }, // missing key and value
    ]);
    expect(res.status).toBe(400);
  });

  it("PUT /api/vehicles/:id/notes upserts valid notes", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(true);
    const notes = [{ key: "Engine", value: "Tuned" }];
    mockStorage.upsertBuildNotes.mockResolvedValue(notes);

    const app = buildApp();
    const res = await request(app, "PUT", "/api/vehicles/v1/notes", notes);
    expect(res.status).toBe(200);
    expect(res.body).toEqual(notes);
  });
});

describe("Document routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET /api/vehicles/:id/documents returns 404 for unknown vehicle", async () => {
    mockStorage.getVehicle.mockResolvedValue(undefined);

    const app = buildApp();
    const res = await request(app, "GET", "/api/vehicles/unknown/documents");
    expect(res.status).toBe(404);
  });

  it("GET /api/vehicles/:id/documents returns docs", async () => {
    mockStorage.getVehicle.mockResolvedValue({ id: "v1" });
    mockStorage.getDocuments.mockResolvedValue([{ id: "d1", type: "insurance" }]);

    const app = buildApp();
    const res = await request(app, "GET", "/api/vehicles/v1/documents");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });

  it("GET /api/documents returns 401 for unauthenticated requests", async () => {
    const app = buildApp(false);
    const res = await request(app, "GET", "/api/documents");
    expect(res.status).toBe(401);
  });

  it("GET /api/documents returns all user documents", async () => {
    mockStorage.getDocumentsByUser.mockResolvedValue([
      { id: "d1", type: "puc" },
      { id: "d2", type: "insurance" },
    ]);

    const app = buildApp();
    const res = await request(app, "GET", "/api/documents");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
  });

  it("DELETE /api/vehicles/:id/documents/:docId returns 403 for non-owner", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(false);

    const app = buildApp();
    const res = await request(app, "DELETE", "/api/vehicles/v1/documents/d1");
    expect(res.status).toBe(403);
  });

  it("DELETE /api/vehicles/:id/documents/:docId returns 404 for unknown doc", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(true);
    mockStorage.getDocuments.mockResolvedValue([]);

    const app = buildApp();
    const res = await request(app, "DELETE", "/api/vehicles/v1/documents/d1");
    expect(res.status).toBe(404);
  });

  it("DELETE /api/vehicles/:id/documents/:docId deletes a doc", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(true);
    mockStorage.getDocuments.mockResolvedValue([{ id: "d1", type: "puc", fileUrl: null }]);
    mockStorage.deleteDocument.mockResolvedValue(undefined);

    const app = buildApp();
    const res = await request(app, "DELETE", "/api/vehicles/v1/documents/d1");
    expect(res.status).toBe(204);
  });
});

describe("Sharing routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET /api/vehicles/:id/shares returns 403 for non-owner", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(false);

    const app = buildApp();
    const res = await request(app, "GET", "/api/vehicles/v1/shares");
    expect(res.status).toBe(403);
  });

  it("POST share rejects sharing with yourself", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(true);
    mockStorage.findUserByEmail.mockResolvedValue(testUser);

    const app = buildApp();
    const res = await request(app, "POST", "/api/vehicles/v1/shares", {
      email: "test@test.com",
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain("yourself");
  });

  it("POST share succeeds for valid target user and tolerates push errors", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const targetUser = { id: "user-2", email: "other@test.com", name: "Other", picture: null };
    mockStorage.isVehicleOwner.mockResolvedValue(true);
    mockStorage.findUserByEmail.mockResolvedValue(targetUser);
    mockStorage.shareVehicle.mockResolvedValue({ vehicleId: "v1", userId: "user-2" });
    mockStorage.getVehicle.mockResolvedValue({ id: "v1", nickname: "Bike", model: "Honda" });
    mockStorage.createNotification.mockResolvedValue({});
    mockStorage.getPushTokensForUser.mockRejectedValueOnce(new Error("push down"));

    const app = buildApp();
    const res = await request(app, "POST", "/api/vehicles/v1/shares", {
      email: "other@test.com",
    });
    expect(res.status).toBe(201);
    expect(res.body.email).toBe("other@test.com");
    await new Promise((r) => setTimeout(r, 10));
    errSpy.mockRestore();
  });

  it("POST share returns 404 for unknown email", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(true);
    mockStorage.findUserByEmail.mockResolvedValue(undefined);

    const app = buildApp();
    const res = await request(app, "POST", "/api/vehicles/v1/shares", {
      email: "nobody@test.com",
    });
    expect(res.status).toBe(404);
  });
});

describe("Fuel log routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET /api/vehicles/:id/fuel-logs returns 404 for unknown vehicle", async () => {
    mockStorage.getVehicle.mockResolvedValue(undefined);

    const app = buildApp();
    const res = await request(app, "GET", "/api/vehicles/unknown/fuel-logs");
    expect(res.status).toBe(404);
  });

  it("GET /api/vehicles/:id/fuel-logs returns logs for valid vehicle", async () => {
    mockStorage.getVehicle.mockResolvedValue({ id: "v1" });
    mockStorage.getFuelLogs.mockResolvedValue([
      { id: "f1", date: "2026-03-01", amount: "5.0", cost: 50000, odoKm: 37000, fullTank: true },
    ]);

    const app = buildApp();
    const res = await request(app, "GET", "/api/vehicles/v1/fuel-logs");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });

  it("POST /api/vehicles/:id/fuel-logs creates a log", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(true);
    const newLog = { id: "f1", date: "2026-03-01", amount: "5.0", cost: 50000, odoKm: 37000, fullTank: true };
    mockStorage.createFuelLog.mockResolvedValue(newLog);

    const app = buildApp();
    const res = await request(app, "POST", "/api/vehicles/v1/fuel-logs", {
      date: "2026-03-01",
      amount: "5.0",
      cost: 50000,
      odoKm: 37000,
      fullTank: true,
    });
    expect(res.status).toBe(201);
    expect(res.body.id).toBe("f1");
  });

  it("POST /api/vehicles/:id/fuel-logs rejects invalid data", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(true);

    const app = buildApp();
    const res = await request(app, "POST", "/api/vehicles/v1/fuel-logs", {
      date: "2026-03-01",
      // missing amount, cost, odoKm
    });
    expect(res.status).toBe(400);
  });

  it("PATCH /api/vehicles/:id/fuel-logs/:logId updates a log", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(true);
    mockStorage.updateFuelLog.mockResolvedValue({ id: "f1", cost: 55000 });

    const app = buildApp();
    const res = await request(app, "PATCH", "/api/vehicles/v1/fuel-logs/f1", {
      cost: 55000,
    });
    expect(res.status).toBe(200);
    expect(mockStorage.updateFuelLog).toHaveBeenCalledWith("f1", "v1", expect.any(Object));
  });

  it("PATCH /api/vehicles/:id/fuel-logs/:logId returns 404 for unknown log", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(true);
    mockStorage.updateFuelLog.mockResolvedValue(undefined);

    const app = buildApp();
    const res = await request(app, "PATCH", "/api/vehicles/v1/fuel-logs/unknown", {
      cost: 55000,
    });
    expect(res.status).toBe(404);
  });

  it("DELETE /api/vehicles/:id/fuel-logs/:logId deletes a log", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(true);
    mockStorage.deleteFuelLog.mockResolvedValue(true);

    const app = buildApp();
    const res = await request(app, "DELETE", "/api/vehicles/v1/fuel-logs/f1");
    expect(res.status).toBe(204);
    expect(mockStorage.deleteFuelLog).toHaveBeenCalledWith("f1", "v1");
  });

  it("DELETE /api/vehicles/:id/fuel-logs/:logId returns 404 when not found", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(true);
    mockStorage.deleteFuelLog.mockResolvedValue(false);

    const app = buildApp();
    const res = await request(app, "DELETE", "/api/vehicles/v1/fuel-logs/unknown");
    expect(res.status).toBe(404);
  });

  it("returns 401 for unauthenticated fuel log requests", async () => {
    const app = buildApp(false);
    const res = await request(app, "GET", "/api/vehicles/v1/fuel-logs");
    expect(res.status).toBe(401);
  });

  it("POST /api/vehicles/:id/fuel-logs returns 403 for non-owner", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(false);

    const app = buildApp();
    const res = await request(app, "POST", "/api/vehicles/v1/fuel-logs", {
      date: "2026-03-01", amount: "5.0", cost: 50000, odoKm: 37000, fullTank: true,
    });
    expect(res.status).toBe(403);
  });
});

describe("Shared user read-only enforcement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shared user can read service records", async () => {
    mockStorage.getVehicle.mockResolvedValue({ id: "v1" });
    mockStorage.getServiceRecords.mockResolvedValue([]);

    const app = buildApp();
    const res = await request(app, "GET", "/api/vehicles/v1/services");
    expect(res.status).toBe(200);
  });

  it("shared user cannot create service records", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(false);

    const app = buildApp();
    const res = await request(app, "POST", "/api/vehicles/v1/services", {
      vehicleId: "v1", title: "Oil change", date: "2026-01-01", odometerKm: 5000, workshop: "Shop",
    });
    expect(res.status).toBe(403);
  });

  it("shared user cannot delete documents", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(false);

    const app = buildApp();
    const res = await request(app, "DELETE", "/api/vehicles/v1/documents/d1");
    expect(res.status).toBe(403);
  });

  it("shared user cannot update build notes", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(false);

    const app = buildApp();
    const res = await request(app, "PUT", "/api/vehicles/v1/notes", [{ key: "Engine", value: "Tuned" }]);
    expect(res.status).toBe(403);
  });

  it("shared user cannot update vehicle", async () => {
    mockStorage.isVehicleOwner.mockResolvedValue(false);

    const app = buildApp();
    const res = await request(app, "PATCH", "/api/vehicles/v1", { nickname: "Hacked" });
    expect(res.status).toBe(403);
  });
});

describe("Signed document URL and push token routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET /api/vehicles/:id/documents/:docId/url returns signed URL for owner/shared user", async () => {
    mockStorage.getVehicle.mockResolvedValue({ id: "v1", userId: "user-1" });
    mockStorage.getDocuments.mockResolvedValue([
      { id: "d1", fileUrl: "user-1/v1/doc.pdf", fileName: "insurance.pdf" },
    ]);
    mockCreateSignedUrl.mockResolvedValue("https://supabase.co/storage/v1/object/sign/vehicle-documents/user-1/v1/doc.pdf?token=abc");

    const app = buildApp();
    const res = await request(app, "GET", "/api/vehicles/v1/documents/d1/url");
    expect(res.status).toBe(200);
    expect(res.body.expiresIn).toBe(300);
    expect(res.body.fileName).toBe("insurance.pdf");
    expect(res.body.url).toContain("token=abc");
    expect(mockCreateSignedUrl).toHaveBeenCalledWith("user-1/v1/doc.pdf", 300);
  });

  it("GET /api/vehicles/:id/documents/:docId/url blocks cross-tenant stored path", async () => {
    mockStorage.getVehicle.mockResolvedValue({ id: "v1", userId: "user-1" });
    mockStorage.getDocuments.mockResolvedValue([
      { id: "d1", fileUrl: "victim-user/victim-v/insurance.pdf", fileName: "insurance.pdf" },
    ]);
    mockCreateSignedUrl.mockClear();

    const app = buildApp();
    const res = await request(app, "GET", "/api/vehicles/v1/documents/d1/url");
    expect(res.status).toBe(404);
    expect(mockCreateSignedUrl).not.toHaveBeenCalled();
  });

  it("GET /api/vehicles/:id/documents/:docId/file proxies private bytes with strict headers", async () => {
    mockStorage.getVehicle.mockResolvedValue({ id: "v1", userId: "user-1" });
    mockStorage.getDocuments.mockResolvedValue([
      { id: "d1", fileUrl: "user-1/v1/doc.pdf", fileName: 'my "policy"\r\n.pdf' },
    ]);
    mockDownloadFromSupabase.mockResolvedValue({
      buffer: Buffer.from("%PDF-1.4 sample"),
      contentType: "application/pdf",
    });

    const app = buildApp();
    const httpServer = createServer(app);
    await registerRoutes(httpServer, app);
    await new Promise<void>((resolve, reject) => {
      httpServer.listen(0, async () => {
        try {
          const base = `http://127.0.0.1:${(httpServer.address() as any).port}`;
          const res = await fetch(`${base}/api/vehicles/v1/documents/d1/file`);
          expect(res.status).toBe(200);
          expect(res.headers.get("content-type")).toBe("application/pdf");
          expect(res.headers.get("cache-control")).toBe("private, no-store");
          expect(res.headers.get("x-content-type-options")).toBe("nosniff");
          expect(res.headers.get("content-disposition")).toBe('inline; filename="my _policy___.pdf"');
          expect(await res.text()).toBe("%PDF-1.4 sample");

          // Unexpected content type falls back to application/octet-stream
          mockDownloadFromSupabase.mockResolvedValue({
            buffer: Buffer.from("<script>alert(1)</script>"),
            contentType: "text/html",
          });
          const fallbackRes = await fetch(`${base}/api/vehicles/v1/documents/d1/file`);
          expect(fallbackRes.status).toBe(200);
          expect(fallbackRes.headers.get("content-type")).toBe("application/octet-stream");

          // Vehicle inaccessible -> 404
          mockStorage.getVehicle.mockResolvedValueOnce(undefined);
          expect((await fetch(`${base}/api/vehicles/v1/documents/d1/file`)).status).toBe(404);

          // Missing file -> 404
          mockStorage.getDocuments.mockResolvedValueOnce([{ id: "d1", fileUrl: null, fileName: null }]);
          expect((await fetch(`${base}/api/vehicles/v1/documents/d1/file`)).status).toBe(404);

          // Download failure -> 500
          const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
          mockDownloadFromSupabase.mockRejectedValueOnce(new Error("supabase down"));
          expect((await fetch(`${base}/api/vehicles/v1/documents/d1/file`)).status).toBe(500);
          errSpy.mockRestore();

          resolve();
        } catch (err) {
          reject(err);
        } finally {
          httpServer.close();
        }
      });
    });
  });

  it("GET /api/vehicles/:id/documents/:docId/url returns 404 when vehicle inaccessible", async () => {
    mockStorage.getVehicle.mockResolvedValue(undefined);

    const app = buildApp();
    const res = await request(app, "GET", "/api/vehicles/v1/documents/d1/url");
    expect(res.status).toBe(404);
  });

  it("GET /api/vehicles/:id/documents/:docId/url returns 404 when doc has no file", async () => {
    mockStorage.getVehicle.mockResolvedValue({ id: "v1" });
    mockStorage.getDocuments.mockResolvedValue([
      { id: "d1", fileUrl: null, fileName: null },
    ]);

    const app = buildApp();
    const res = await request(app, "GET", "/api/vehicles/v1/documents/d1/url");
    expect(res.status).toBe(404);
  });

  it("POST /api/notifications/push-token saves a valid Expo push token", async () => {
    mockStorage.upsertPushToken.mockResolvedValue({
      id: "pt1",
      userId: "user-1",
      token: "ExponentPushToken[abc123]",
      platform: "ios",
      deviceName: "iPhone",
      createdAt: new Date("2026-12-25T00:00:00.000Z"),
    });

    const app = buildApp();
    const res = await request(app, "POST", "/api/notifications/push-token", {
      token: "ExponentPushToken[abc123]",
      platform: "ios",
      deviceName: "iPhone",
    });
    expect(res.status).toBe(201);
    expect(res.body.id).toBe("pt1");
    expect(mockStorage.upsertPushToken).toHaveBeenCalledWith(
      "user-1",
      "ExponentPushToken[abc123]",
      "ios",
      "iPhone",
    );
  });

  it("POST /api/notifications/push-token rejects missing token", async () => {
    const app = buildApp();
    const res = await request(app, "POST", "/api/notifications/push-token", {
      platform: "ios",
    });
    expect(res.status).toBe(400);
  });

  it("DELETE /api/notifications/push-token deletes token for user", async () => {
    mockStorage.deletePushToken.mockResolvedValue(undefined);

    const app = buildApp();
    const res = await request(app, "DELETE", "/api/notifications/push-token", {
      token: "ExponentPushToken[abc123]",
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
    expect(mockStorage.deletePushToken).toHaveBeenCalledWith("user-1", "ExponentPushToken[abc123]");
  });

  it("allows Bearer-authenticated requests without passport session", async () => {
    mockStorage.getVehicles.mockResolvedValue([{ id: "v1" }]);
    const app = express();
    app.use(express.json());
    app.use((req: any, _res, next) => {
      req.user = testUser;
      req.authTokenHash = "sha256-hash";
      req.isAuthenticated = () => false;
      next();
    });

    const res = await request(app, "GET", "/api/vehicles");
    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ id: "v1" }]);
  });

  it("handles GET /api/vehicles/:id, validation, and 500 error paths", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const app = buildApp();

    mockStorage.getVehicle.mockResolvedValueOnce({ id: "v1" });
    expect((await request(app, "GET", "/api/vehicles/v1")).status).toBe(200);

    mockStorage.getVehicle.mockResolvedValueOnce(undefined);
    expect((await request(app, "GET", "/api/vehicles/missing")).status).toBe(404);

    mockStorage.getVehicle.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "GET", "/api/vehicles/v1")).status).toBe(500);

    mockStorage.getVehicles.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "GET", "/api/vehicles")).status).toBe(500);

    mockStorage.createVehicle.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "POST", "/api/vehicles", { nickname: "A", model: "B", year: "2024" })).status).toBe(500);

    mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
    expect((await request(app, "PATCH", "/api/vehicles/v1", { status: "invalid" })).status).toBe(400);

    mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
    mockStorage.updateVehicle.mockResolvedValueOnce(undefined);
    expect((await request(app, "PATCH", "/api/vehicles/v1", { nickname: "New" })).status).toBe(404);

    mockStorage.isVehicleOwner.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "PATCH", "/api/vehicles/v1", { nickname: "New" })).status).toBe(500);

    mockStorage.isVehicleOwner.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "DELETE", "/api/vehicles/v1")).status).toBe(500);

    errSpy.mockRestore();
  });

  it("covers service records create/update/delete validation and error paths", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const app = buildApp();

    mockStorage.getVehicle.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "GET", "/api/vehicles/v1/services")).status).toBe(500);

    mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
    mockStorage.createServiceRecord.mockResolvedValueOnce({ id: "s1" });
    expect((await request(app, "POST", "/api/vehicles/v1/services", {
      title: "Oil",
      date: "2026-01-01",
      odometerKm: 1000,
      workshop: "Shop",
    })).status).toBe(201);

    mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
    expect((await request(app, "POST", "/api/vehicles/v1/services", { title: "" })).status).toBe(400);

    mockStorage.isVehicleOwner.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "POST", "/api/vehicles/v1/services", {})).status).toBe(500);

    mockStorage.isVehicleOwner.mockResolvedValueOnce(false);
    expect((await request(app, "PATCH", "/api/vehicles/v1/services/s1", { title: "X" })).status).toBe(403);

    mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
    expect((await request(app, "PATCH", "/api/vehicles/v1/services/s1", { title: "" })).status).toBe(400);

    mockStorage.isVehicleOwner.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "PATCH", "/api/vehicles/v1/services/s1", {})).status).toBe(500);

    mockStorage.isVehicleOwner.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "DELETE", "/api/vehicles/v1/services/s1")).status).toBe(500);

    errSpy.mockRestore();
  });

  it("covers build notes, shares, and fuel log error paths", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const app = buildApp();

    mockStorage.getVehicle.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "GET", "/api/vehicles/v1/notes")).status).toBe(500);

    mockStorage.isVehicleOwner.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "PUT", "/api/vehicles/v1/notes", [])).status).toBe(500);

    mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
    mockStorage.getShares.mockResolvedValueOnce([{ userId: "u2", email: "a@b.com" }]);
    expect((await request(app, "GET", "/api/vehicles/v1/shares")).status).toBe(200);

    mockStorage.isVehicleOwner.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "GET", "/api/vehicles/v1/shares")).status).toBe(500);

    mockStorage.isVehicleOwner.mockResolvedValueOnce(false);
    expect((await request(app, "POST", "/api/vehicles/v1/shares", { email: "a@b.com" })).status).toBe(403);

    mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
    expect((await request(app, "POST", "/api/vehicles/v1/shares", {})).status).toBe(400);

    mockStorage.isVehicleOwner.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "POST", "/api/vehicles/v1/shares", { email: "a@b.com" })).status).toBe(500);

    mockStorage.isVehicleOwner.mockResolvedValueOnce(false);
    expect((await request(app, "DELETE", "/api/vehicles/v1/shares/u2")).status).toBe(403);

    mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
    mockStorage.unshareVehicle.mockResolvedValueOnce(undefined);
    expect((await request(app, "DELETE", "/api/vehicles/v1/shares/u2")).status).toBe(204);

    mockStorage.isVehicleOwner.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "DELETE", "/api/vehicles/v1/shares/u2")).status).toBe(500);

    mockStorage.getVehicle.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "GET", "/api/vehicles/v1/fuel-logs")).status).toBe(500);

    mockStorage.isVehicleOwner.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "POST", "/api/vehicles/v1/fuel-logs", {})).status).toBe(500);

    mockStorage.isVehicleOwner.mockResolvedValueOnce(false);
    expect((await request(app, "PATCH", "/api/vehicles/v1/fuel-logs/f1", { cost: 1 })).status).toBe(403);

    mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
    expect((await request(app, "PATCH", "/api/vehicles/v1/fuel-logs/f1", { cost: "bad" })).status).toBe(400);

    mockStorage.isVehicleOwner.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "PATCH", "/api/vehicles/v1/fuel-logs/f1", {})).status).toBe(500);

    mockStorage.isVehicleOwner.mockResolvedValueOnce(false);
    expect((await request(app, "DELETE", "/api/vehicles/v1/fuel-logs/f1")).status).toBe(403);

    mockStorage.isVehicleOwner.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "DELETE", "/api/vehicles/v1/fuel-logs/f1")).status).toBe(500);

    errSpy.mockRestore();
  });

  it("covers multipart document uploads, magic-byte validation, delete file cleanup, and error paths", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const app = buildApp();
    const httpServer = createServer(app);
    await registerRoutes(httpServer, app);

    await new Promise<void>((resolve, reject) => {
      httpServer.listen(0, async () => {
        try {
          const base = `http://127.0.0.1:${(httpServer.address() as any).port}`;

          // No file, valid metadata
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockStorage.createDocument.mockResolvedValueOnce({ id: "d1", type: "insurance" });
          const fdNoFile = new FormData();
          fdNoFile.append("type", "insurance");
          fdNoFile.append("expiryDate", "2027-01-01");
          expect((await fetch(`${base}/api/vehicles/v1/documents`, { method: "POST", body: fdNoFile })).status).toBe(201);

          // Valid PDF upload
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockUploadToSupabase.mockResolvedValueOnce("user-1/v1/file.pdf");
          mockStorage.createDocument.mockResolvedValueOnce({ id: "d2", fileUrl: "user-1/v1/file.pdf" });
          const fdPdf = new FormData();
          fdPdf.append("type", "puc");
          fdPdf.append("expiryDate", "2027-01-01");
          fdPdf.append("file", new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], { type: "application/pdf" }), "puc.pdf");
          expect((await fetch(`${base}/api/vehicles/v1/documents`, { method: "POST", body: fdPdf })).status).toBe(201);
          expect(mockUploadToSupabase).toHaveBeenCalled();

          // Mismatched magic bytes
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          const fdBadBytes = new FormData();
          fdBadBytes.append("type", "puc");
          fdBadBytes.append("expiryDate", "2027-01-01");
          fdBadBytes.append("file", new Blob([new Uint8Array([0x00, 0x01, 0x02, 0x03])], { type: "image/png" }), "fake.png");
          expect((await fetch(`${base}/api/vehicles/v1/documents`, { method: "POST", body: fdBadBytes })).status).toBe(400);

          // Invalid document schema
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          const fdInvalid = new FormData();
          fdInvalid.append("type", "passport");
          fdInvalid.append("expiryDate", "2027-01-01");
          expect((await fetch(`${base}/api/vehicles/v1/documents`, { method: "POST", body: fdInvalid })).status).toBe(400);

          // Non-owner
          mockStorage.isVehicleOwner.mockResolvedValueOnce(false);
          const fdNonOwner = new FormData();
          fdNonOwner.append("type", "insurance");
          fdNonOwner.append("expiryDate", "2027-01-01");
          expect((await fetch(`${base}/api/vehicles/v1/documents`, { method: "POST", body: fdNonOwner })).status).toBe(403);

          // Storage failure
          mockStorage.isVehicleOwner.mockRejectedValueOnce(new Error("boom"));
          const fdErr = new FormData();
          fdErr.append("type", "insurance");
          fdErr.append("expiryDate", "2027-01-01");
          expect((await fetch(`${base}/api/vehicles/v1/documents`, { method: "POST", body: fdErr })).status).toBe(500);

          // Delete with fileUrl calls deleteFromSupabase
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockStorage.getDocuments.mockResolvedValueOnce([{ id: "d2", fileUrl: "user-1/v1/file.pdf" }]);
          mockDeleteFromSupabase.mockResolvedValueOnce(undefined);
          mockStorage.deleteDocument.mockResolvedValueOnce(undefined);
          expect((await fetch(`${base}/api/vehicles/v1/documents/d2`, { method: "DELETE" })).status).toBe(204);
          expect(mockDeleteFromSupabase).toHaveBeenCalledWith("user-1/v1/file.pdf");

          // Error paths for document GET/URL/DELETE
          mockStorage.getVehicle.mockRejectedValueOnce(new Error("db"));
          expect((await fetch(`${base}/api/vehicles/v1/documents`)).status).toBe(500);
          mockStorage.getDocumentsByUser.mockRejectedValueOnce(new Error("db"));
          expect((await fetch(`${base}/api/documents`)).status).toBe(500);
          mockStorage.getVehicle.mockRejectedValueOnce(new Error("db"));
          expect((await fetch(`${base}/api/vehicles/v1/documents/d2/url`)).status).toBe(500);
          mockStorage.isVehicleOwner.mockRejectedValueOnce(new Error("db"));
          expect((await fetch(`${base}/api/vehicles/v1/documents/d2`, { method: "DELETE" })).status).toBe(500);

          // PATCH document: non-owner, missing doc, metadata update, file replace, removeFile, bad magic bytes, validation, 404 on update, 500
          mockStorage.isVehicleOwner.mockResolvedValueOnce(false);
          expect((await fetch(`${base}/api/vehicles/v1/documents/d2`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ label: "New" }),
          })).status).toBe(403);

          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockStorage.getDocuments.mockResolvedValueOnce([]);
          expect((await fetch(`${base}/api/vehicles/v1/documents/missing`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ label: "New" }),
          })).status).toBe(404);

          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockStorage.getDocuments.mockResolvedValueOnce([{ id: "d2", fileUrl: "old.pdf", fileName: "old.pdf" }]);
          mockStorage.updateDocument.mockResolvedValueOnce({ id: "d2", label: "Renewed", expiryDate: "2028-01-01" });
          expect((await fetch(`${base}/api/vehicles/v1/documents/d2`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type: "insurance", label: "Renewed", expiryDate: "2028-01-01", notes: "ok" }),
          })).status).toBe(200);

          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockStorage.getDocuments.mockResolvedValueOnce([{ id: "d2", fileUrl: "old.pdf", fileName: "old.pdf" }]);
          mockUploadToSupabase.mockResolvedValueOnce("user-1/v1/new.pdf");
          mockDeleteFromSupabase.mockResolvedValueOnce(undefined);
          mockStorage.updateDocument.mockResolvedValueOnce({ id: "d2", fileUrl: "user-1/v1/new.pdf" });
          const fdReplace = new FormData();
          fdReplace.append("label", "Updated");
          fdReplace.append("file", new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], { type: "application/pdf" }), "new.pdf");
          expect((await fetch(`${base}/api/vehicles/v1/documents/d2`, { method: "PATCH", body: fdReplace })).status).toBe(200);

          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockStorage.getDocuments.mockResolvedValueOnce([{ id: "d2", fileUrl: "old.pdf" }]);
          const fdBadPatch = new FormData();
          fdBadPatch.append("file", new Blob([new Uint8Array([0x00, 0x01, 0x02, 0x03])], { type: "image/png" }), "bad.png");
          expect((await fetch(`${base}/api/vehicles/v1/documents/d2`, { method: "PATCH", body: fdBadPatch })).status).toBe(400);

          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockStorage.getDocuments.mockResolvedValueOnce([{ id: "d2", fileUrl: "old.pdf" }]);
          mockDeleteFromSupabase.mockRejectedValueOnce(new Error("storage down"));
          mockStorage.updateDocument.mockResolvedValueOnce({ id: "d2", fileUrl: null });
          expect((await fetch(`${base}/api/vehicles/v1/documents/d2`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ removeFile: true }),
          })).status).toBe(200);

          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockStorage.getDocuments.mockResolvedValueOnce([{ id: "d2", fileUrl: null }]);
          expect((await fetch(`${base}/api/vehicles/v1/documents/d2`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type: "invalid_type" }),
          })).status).toBe(400);

          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockStorage.getDocuments.mockResolvedValueOnce([{ id: "d2", fileUrl: null }]);
          mockStorage.updateDocument.mockResolvedValueOnce(undefined);
          expect((await fetch(`${base}/api/vehicles/v1/documents/d2`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ label: "Ghost" }),
          })).status).toBe(404);

          mockStorage.isVehicleOwner.mockRejectedValueOnce(new Error("db"));
          expect((await fetch(`${base}/api/vehicles/v1/documents/d2`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ label: "Err" }),
          })).status).toBe(500);

          resolve();
        } catch (err) {
          reject(err);
        } finally {
          httpServer.close();
        }
      });
    });

    errSpy.mockRestore();
  });

  it("covers notifications and push-token endpoints and error paths", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const app = buildApp();

    mockStorage.getNotifications.mockResolvedValueOnce([{ id: "n1" }]);
    expect((await request(app, "GET", "/api/notifications")).status).toBe(200);
    mockStorage.getNotifications.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "GET", "/api/notifications")).status).toBe(500);

    mockStorage.markNotificationRead.mockResolvedValueOnce(undefined);
    expect((await request(app, "PATCH", "/api/notifications/n1/read")).status).toBe(200);
    mockStorage.markNotificationRead.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "PATCH", "/api/notifications/n1/read")).status).toBe(500);

    mockStorage.markAllNotificationsRead.mockResolvedValueOnce(undefined);
    expect((await request(app, "POST", "/api/notifications/read-all")).status).toBe(200);
    mockStorage.markAllNotificationsRead.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "POST", "/api/notifications/read-all")).status).toBe(500);

    mockStorage.clearNotifications.mockResolvedValueOnce(undefined);
    expect((await request(app, "DELETE", "/api/notifications")).status).toBe(200);
    mockStorage.clearNotifications.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "DELETE", "/api/notifications")).status).toBe(500);

    mockStorage.upsertPushToken.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "POST", "/api/notifications/push-token", { token: "t1" })).status).toBe(500);

    expect((await request(app, "DELETE", "/api/notifications/push-token", {})).status).toBe(400);
    mockStorage.deletePushToken.mockRejectedValueOnce(new Error("db"));
    expect((await request(app, "DELETE", "/api/notifications/push-token", { token: "t1" })).status).toBe(500);

    errSpy.mockRestore();
  });

  it("covers POST /api/parse-entry auth, validation, size limit, success, and error paths", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const unauthApp = buildApp(false);
    expect((await request(unauthApp, "POST", "/api/parse-entry")).status).toBe(401);

    const app = buildApp();
    const httpServer = createServer(app);
    await registerRoutes(httpServer, app);

    await new Promise<void>((resolve, reject) => {
      httpServer.listen(0, async () => {
        try {
          const base = `http://127.0.0.1:${(httpServer.address() as any).port}`;

          // Unsupported category
          const fdBadCat = new FormData();
          fdBadCat.append("category", "invoice");
          const badCatRes = await fetch(`${base}/api/parse-entry`, { method: "POST", body: fdBadCat });
          expect(badCatRes.status).toBe(400);
          expect((await badCatRes.json()).error).toContain("service, insurance, pollution");

          // Missing file
          const fdNoFile = new FormData();
          fdNoFile.append("category", "fuel");
          expect((await fetch(`${base}/api/parse-entry`, { method: "POST", body: fdNoFile })).status).toBe(400);

          // Disallowed MIME type
          const fdBadMime = new FormData();
          fdBadMime.append("category", "fuel");
          fdBadMime.append("file", new Blob(["hi"], { type: "text/plain" }), "note.txt");
          expect((await fetch(`${base}/api/parse-entry`, { method: "POST", body: fdBadMime })).status).toBe(400);

          // Magic bytes mismatch
          const fdBadBytes = new FormData();
          fdBadBytes.append("category", "fuel");
          fdBadBytes.append("file", new Blob([new Uint8Array([0x00, 0x01, 0x02, 0x03])], { type: "image/jpeg" }), "fake.jpg");
          expect((await fetch(`${base}/api/parse-entry`, { method: "POST", body: fdBadBytes })).status).toBe(400);

          // Over 10 MB size limit -> 413
          const bigBuf = new Uint8Array(10 * 1024 * 1024 + 10);
          bigBuf.set([0xff, 0xd8, 0xff]);
          const fdBig = new FormData();
          fdBig.append("category", "fuel");
          fdBig.append("file", new Blob([bigBuf], { type: "image/jpeg" }), "huge.jpg");
          expect((await fetch(`${base}/api/parse-entry`, { method: "POST", body: fdBig })).status).toBe(413);

          // Valid parse via pluggable provider across fuel, service, insurance, and pollution
          const parseSpy = vi.fn(async (_input: any, category: string) => ({
            category: category as any,
            provider: "mock",
            model: "mock-vl",
            fields:
              category === "fuel"
                ? { date: "2026-12-26", amount: "5.5", cost: 55000, odoKm: 12000, fullTank: true, station: "BPCL", notes: null }
                : category === "service"
                  ? { title: "10k Service", date: "2026-12-26", odometerKm: 10000, amount: 4500, workshop: "Moto Care", items: ["Oil"] }
                  : category === "odometer"
                    ? { odoKm: 15420, notes: "ODO km" }
                    : { label: "Doc #123", expiryDate: "2027-12-26", notes: "Valid" },
            warnings: [],
          }));
          setReceiptParserProvider({
            name: "mock",
            model: "mock-vl",
            parse: parseSpy,
          });
          for (const category of ["fuel", "service", "insurance", "pollution", "odometer"] as const) {
            resetDailyScanLimits();
            const fdOk = new FormData();
            fdOk.append("category", category);
            fdOk.append("file", new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], { type: "image/jpeg" }), "bill.jpg");
            const okRes = await fetch(`${base}/api/parse-entry`, { method: "POST", body: fdOk });
            expect(okRes.status).toBe(200);
            const okJson = await okRes.json();
            expect(okJson.category).toBe(category);
            expect(okJson.provider).toBe("mock");
          }
          expect(parseSpy).toHaveBeenCalledTimes(5);

          // Daily per-user scan limit returns 429 after default limit (4/day)
          resetDailyScanLimits();
          for (let i = 0; i < 4; i++) {
            const fdLimit = new FormData();
            fdLimit.append("category", "fuel");
            fdLimit.append("file", new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], { type: "image/jpeg" }), "bill.jpg");
            expect((await fetch(`${base}/api/parse-entry`, { method: "POST", body: fdLimit })).status).toBe(200);
          }
          const fdOver = new FormData();
          fdOver.append("category", "fuel");
          fdOver.append("file", new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], { type: "image/jpeg" }), "bill.jpg");
          expect((await fetch(`${base}/api/parse-entry`, { method: "POST", body: fdOver })).status).toBe(429);

          // Provider 503 error
          resetDailyScanLimits();
          setReceiptParserProvider({
            name: "mock",
            model: "mock-vl",
            parse: async () => { throw new ReceiptParseError("not configured", 503); },
          });
          const fd503 = new FormData();
          fd503.append("category", "fuel");
          fd503.append("file", new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], { type: "image/jpeg" }), "bill.jpg");
          expect((await fetch(`${base}/api/parse-entry`, { method: "POST", body: fd503 })).status).toBe(503);

          // Unexpected 500 error
          resetDailyScanLimits();
          setReceiptParserProvider({
            name: "mock",
            model: "mock-vl",
            parse: async () => { throw new Error("boom"); },
          });
          const fd500 = new FormData();
          fd500.append("category", "fuel");
          fd500.append("file", new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], { type: "image/jpeg" }), "bill.jpg");
          expect((await fetch(`${base}/api/parse-entry`, { method: "POST", body: fd500 })).status).toBe(500);

          resetDailyScanLimits();
          setReceiptParserProvider(null);
          resolve();
        } catch (err) {
          resetDailyScanLimits();
          setReceiptParserProvider(null);
          reject(err);
        } finally {
          httpServer.close();
        }
      });
    });

    errSpy.mockRestore();
  });

  it("auto-advances vehicle odometer only when service/fuel reading is higher", async () => {
    expect(shouldAdvanceOdometer(10000, 12500)).toBe(true);
    expect(shouldAdvanceOdometer(10000, 10000)).toBe(false);
    expect(shouldAdvanceOdometer(10000, 9500)).toBe(false);
    expect(shouldAdvanceOdometer(10000, null)).toBe(false);
    expect(shouldAdvanceOdometer(null, 500)).toBe(true);

    mockStorage.updateVehicle.mockClear();
    const app = buildApp();

    // Higher service odometer advances vehicle.odoKm & syncs service schedule
    mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
    mockStorage.createServiceRecord.mockResolvedValueOnce({ id: "s1", title: "15k service", date: "2026-12-28", odometerKm: 15000 });
    mockStorage.getVehicle.mockResolvedValueOnce({ id: "v1", year: "2025", odoKm: 14000, lastServiceKm: 0, serviceIntervalKm: 10000, serviceIntervalMonths: 12 });
    mockStorage.getServiceRecords.mockResolvedValueOnce([{ id: "s1", title: "15k service", date: "2026-12-28", odometerKm: 15000 }]);
    mockStorage.updateVehicle.mockResolvedValueOnce({ id: "v1", odoKm: 15000 });
    expect((await request(app, "POST", "/api/vehicles/v1/services", {
      title: "15k service",
      date: "2026-12-28",
      odometerKm: 15000,
      workshop: "Garage",
    })).status).toBe(201);
    expect(mockStorage.updateVehicle).toHaveBeenCalledWith("v1", "user-1", {
      odoKm: 15000,
      lastServiceKm: 15000,
      lastServiceDate: "2026-12-28",
      nextServiceKm: 25000,
    });

    // Lower fuel odometer does NOT overwrite vehicle.odoKm
    mockStorage.updateVehicle.mockClear();
    mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
    mockStorage.createFuelLog.mockResolvedValueOnce({ id: "f1", odoKm: 12000 });
    mockStorage.getVehicle.mockResolvedValueOnce({ id: "v1", odoKm: 15000 });
    expect((await request(app, "POST", "/api/vehicles/v1/fuel-logs", {
      date: "2026-12-28",
      amount: "10",
      cost: 100000,
      odoKm: 12000,
    })).status).toBe(201);
    expect(mockStorage.updateVehicle).not.toHaveBeenCalled();

    // PATCH service record with higher odometer advances vehicle.odoKm & syncs schedule
    mockStorage.updateVehicle.mockClear();
    mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
    mockStorage.updateServiceRecord.mockResolvedValueOnce({ id: "s1", title: "15k service", date: "2026-12-28", odometerKm: 16200 });
    mockStorage.getVehicle.mockResolvedValueOnce({ id: "v1", year: "2025", odoKm: 15000, lastServiceKm: 15000, serviceIntervalKm: 10000, serviceIntervalMonths: 12 });
    mockStorage.getServiceRecords.mockResolvedValueOnce([{ id: "s1", title: "15k service", date: "2026-12-28", odometerKm: 16200 }]);
    mockStorage.updateVehicle.mockResolvedValueOnce({ id: "v1", odoKm: 16200 });
    expect((await request(app, "PATCH", "/api/vehicles/v1/services/s1", { odometerKm: 16200 })).status).toBe(200);
    expect(mockStorage.updateVehicle).toHaveBeenCalledWith("v1", "user-1", {
      odoKm: 16200,
      lastServiceKm: 16200,
      lastServiceDate: "2026-12-28",
      nextServiceKm: 26200,
    });

    // PATCH fuel log with higher odometer advances vehicle.odoKm
    mockStorage.updateVehicle.mockClear();
    mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
    mockStorage.updateFuelLog.mockResolvedValueOnce({ id: "f1", odoKm: 17000 });
    mockStorage.getVehicle.mockResolvedValueOnce({ id: "v1", odoKm: 16200 });
    mockStorage.updateVehicle.mockResolvedValueOnce({ id: "v1", odoKm: 17000 });
    expect((await request(app, "PATCH", "/api/vehicles/v1/fuel-logs/f1", { odoKm: 17000 })).status).toBe(200);
    expect(mockStorage.updateVehicle).toHaveBeenCalledWith("v1", "user-1", { odoKm: 17000 });

    // PATCH vehicle with purchaseDate / serviceScheduleOverrides recomputes nextServiceKm
    mockStorage.updateVehicle.mockClear();
    mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
    mockStorage.updateVehicle.mockResolvedValueOnce({
      id: "v1",
      year: "2024",
      purchaseDate: "2024-06-01",
      odoKm: 17000,
      lastServiceKm: 10000,
      lastServiceDate: "2025-06-01",
      serviceIntervalKm: 10000,
      serviceIntervalMonths: 12,
      nextServiceKm: 10000,
      serviceScheduleOverrides: JSON.stringify([{ id: "slot-2", targetKm: 22000 }]),
    });
    mockStorage.getServiceRecords.mockResolvedValueOnce([]);
    mockStorage.updateVehicle.mockResolvedValueOnce({ id: "v1", nextServiceKm: 20000 });
    expect((await request(app, "PATCH", "/api/vehicles/v1", {
      purchaseDate: "2024-06-01",
      serviceScheduleOverrides: JSON.stringify([{ id: "slot-2", targetKm: 22000 }]),
    })).status).toBe(200);
    // Reminder nextServiceKm tracks actual last periodic service (10,000 + 10,000)
    // while the Schedule tab booklet keeps the custom slot-2 target of 22,000.
    expect(mockStorage.updateVehicle).toHaveBeenLastCalledWith("v1", "user-1", {
      nextServiceKm: 20000,
      lastServiceKm: 10000,
      lastServiceDate: "2025-06-01",
    });

    // DELETE service record also syncs vehicle schedule
    mockStorage.updateVehicle.mockClear();
    mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
    mockStorage.getServiceRecords.mockResolvedValueOnce([]);
    mockStorage.deleteServiceRecord.mockResolvedValueOnce(true);
    mockStorage.getVehicle.mockResolvedValueOnce({
      id: "v1",
      year: "2025",
      odoKm: 17000,
      lastServiceKm: 0,
      serviceIntervalKm: 10000,
      serviceIntervalMonths: 12,
    });
    mockStorage.getServiceRecords.mockResolvedValueOnce([]);
    mockStorage.updateVehicle.mockResolvedValueOnce({ id: "v1", nextServiceKm: 10000 });
    expect((await request(app, "DELETE", "/api/vehicles/v1/services/s1")).status).toBe(204);
    expect(mockStorage.updateVehicle).toHaveBeenCalledWith("v1", "user-1", {
      odoKm: 17000,
      lastServiceKm: 0,
      lastServiceDate: null,
      nextServiceKm: 10000,
    });
  });

  it("supports service bill PDF uploads, file proxy, signed URLs, replace/remove, and delete cleanup", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const app = buildApp();
    const httpServer = createServer(app);
    await registerRoutes(httpServer, app);

    await new Promise<void>((resolve, reject) => {
      httpServer.listen(0, async () => {
        try {
          const base = `http://127.0.0.1:${(httpServer.address() as any).port}`;
          const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);

          // POST multipart service record with PDF
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockUploadToSupabase.mockResolvedValueOnce("user-1/v1/services/bill.pdf");
          mockStorage.createServiceRecord.mockResolvedValueOnce({
            id: "s-pdf",
            title: "15k Service",
            date: "2026-03-09",
            odometerKm: 15000,
            fileUrl: "user-1/v1/services/bill.pdf",
            fileName: "bill.pdf",
          });
          mockStorage.getVehicle.mockResolvedValueOnce({ id: "v1", year: "2025", odoKm: 15000 });
          mockStorage.getServiceRecords.mockResolvedValueOnce([]);
          const fd = new FormData();
          fd.append("title", "15k Service");
          fd.append("date", "2026-03-09");
          fd.append("odometerKm", "15000");
          fd.append("amount", "4500");
          fd.append("workshop", "VW");
          fd.append("items", JSON.stringify(["Oil", "Filter"]));
          fd.append("resetsInterval", "true");
          fd.append("file", new Blob([pdfBytes], { type: "application/pdf" }), "bill.pdf");
          expect((await fetch(`${base}/api/vehicles/v1/services`, { method: "POST", body: fd })).status).toBe(201);
          expect(mockUploadToSupabase).toHaveBeenCalled();

          // POST mismatched magic bytes -> 400
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          const fdBad = new FormData();
          fdBad.append("title", "Bad");
          fdBad.append("date", "2026-03-09");
          fdBad.append("odometerKm", "15000");
          fdBad.append("workshop", "VW");
          fdBad.append("file", new Blob([new Uint8Array([0, 1, 2, 3])], { type: "image/png" }), "bad.png");
          expect((await fetch(`${base}/api/vehicles/v1/services`, { method: "POST", body: fdBad })).status).toBe(400);

          // GET /file proxy returns strict headers
          mockStorage.getVehicle.mockResolvedValueOnce({ id: "v1", userId: "user-1" });
          mockStorage.getServiceRecords.mockResolvedValueOnce([
            { id: "s-pdf", fileUrl: "user-1/v1/services/bill.pdf", fileName: "bill.pdf" },
          ]);
          mockDownloadFromSupabase.mockResolvedValueOnce({ buffer: Buffer.from(pdfBytes), contentType: "application/pdf" });
          const fileRes = await fetch(`${base}/api/vehicles/v1/services/s-pdf/file`);
          expect(fileRes.status).toBe(200);
          expect(fileRes.headers.get("x-content-type-options")).toBe("nosniff");
          expect(fileRes.headers.get("content-disposition")).toContain("inline");

          // GET /url signed URL
          mockStorage.getVehicle.mockResolvedValueOnce({ id: "v1", userId: "user-1" });
          mockStorage.getServiceRecords.mockResolvedValueOnce([
            { id: "s-pdf", fileUrl: "user-1/v1/services/bill.pdf", fileName: "bill.pdf" },
          ]);
          mockCreateSignedUrl.mockResolvedValueOnce("https://signed.example/bill.pdf");
          const urlRes = await fetch(`${base}/api/vehicles/v1/services/s-pdf/url`);
          expect(urlRes.status).toBe(200);
          expect((await urlRes.json()).url).toBe("https://signed.example/bill.pdf");

          // PATCH replace file + comma-separated items + numeric strings
          mockDeleteFromSupabase.mockClear();
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockStorage.getServiceRecords.mockResolvedValueOnce([
            { id: "s-pdf", fileUrl: "user-1/v1/services/bill.pdf", fileName: "bill.pdf" },
          ]);
          mockUploadToSupabase.mockResolvedValueOnce("user-1/v1/services/bill2.pdf");
          mockStorage.updateServiceRecord.mockResolvedValueOnce({ id: "s-pdf", fileUrl: "user-1/v1/services/bill2.pdf", fileName: "bill2.pdf" });
          mockDeleteFromSupabase.mockResolvedValueOnce(undefined);
          mockStorage.getVehicle.mockResolvedValueOnce({ id: "v1", year: "2025", odoKm: 15000 });
          mockStorage.getServiceRecords.mockResolvedValueOnce([]);
          const fdReplace = new FormData();
          fdReplace.append("title", "Updated");
          fdReplace.append("date", "2026-03-10");
          fdReplace.append("workshop", "VW");
          fdReplace.append("odometerKm", "15200");
          fdReplace.append("amount", "4800");
          fdReplace.append("items", "Oil, Filter");
          fdReplace.append("resetsInterval", "false");
          fdReplace.append("file", new Blob([pdfBytes], { type: "application/pdf" }), "bill2.pdf");
          expect((await fetch(`${base}/api/vehicles/v1/services/s-pdf`, { method: "PATCH", body: fdReplace })).status).toBe(200);
          expect(mockDeleteFromSupabase).toHaveBeenCalledWith("user-1/v1/services/bill.pdf");

          // PATCH removeFile deletes old file
          mockDeleteFromSupabase.mockClear();
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockStorage.getServiceRecords.mockResolvedValueOnce([
            { id: "s-pdf", fileUrl: "user-1/v1/services/bill.pdf", fileName: "bill.pdf" },
          ]);
          mockStorage.updateServiceRecord.mockResolvedValueOnce({ id: "s-pdf", fileUrl: null, fileName: null });
          mockDeleteFromSupabase.mockResolvedValueOnce(undefined);
          mockStorage.getVehicle.mockResolvedValueOnce({ id: "v1", year: "2025", odoKm: 15000 });
          mockStorage.getServiceRecords.mockResolvedValueOnce([]);
          const fdRm = new FormData();
          fdRm.append("removeFile", "true");
          expect((await fetch(`${base}/api/vehicles/v1/services/s-pdf`, { method: "PATCH", body: fdRm })).status).toBe(200);
          expect(mockDeleteFromSupabase).toHaveBeenCalledWith("user-1/v1/services/bill.pdf");

          // DELETE cleans up attached bill file
          mockDeleteFromSupabase.mockClear();
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockStorage.getServiceRecords.mockResolvedValueOnce([
            { id: "s-pdf", fileUrl: "user-1/v1/services/bill.pdf", fileName: "bill.pdf" },
          ]);
          mockStorage.deleteServiceRecord.mockResolvedValueOnce(true);
          mockDeleteFromSupabase.mockResolvedValueOnce(undefined);
          mockStorage.getVehicle.mockResolvedValueOnce({ id: "v1", year: "2025", odoKm: 15000 });
          mockStorage.getServiceRecords.mockResolvedValueOnce([]);
          expect((await fetch(`${base}/api/vehicles/v1/services/s-pdf`, { method: "DELETE" })).status).toBe(204);
          expect(mockDeleteFromSupabase).toHaveBeenCalledWith("user-1/v1/services/bill.pdf");

          // 404 & 500 cases
          mockStorage.getVehicle.mockResolvedValueOnce(undefined);
          expect((await fetch(`${base}/api/vehicles/v1/services/s-pdf/file`)).status).toBe(404);
          mockStorage.getVehicle.mockResolvedValueOnce({ id: "v1" });
          mockStorage.getServiceRecords.mockResolvedValueOnce([{ id: "s-nofile", fileUrl: null }]);
          expect((await fetch(`${base}/api/vehicles/v1/services/s-nofile/file`)).status).toBe(404);
          mockStorage.getVehicle.mockResolvedValueOnce({ id: "v1", userId: "user-1" });
          mockStorage.getServiceRecords.mockResolvedValueOnce([
            { id: "s-err", fileUrl: "user-1/v1/services/bill.pdf", fileName: "bill.pdf" },
          ]);
          mockDownloadFromSupabase.mockRejectedValueOnce(new Error("boom"));
          expect((await fetch(`${base}/api/vehicles/v1/services/s-err/file`)).status).toBe(500);
          mockStorage.getVehicle.mockResolvedValueOnce(undefined);
          expect((await fetch(`${base}/api/vehicles/v1/services/s-pdf/url`)).status).toBe(404);
          mockStorage.getVehicle.mockResolvedValueOnce({ id: "v1" });
          mockStorage.getServiceRecords.mockResolvedValueOnce([{ id: "s-nofile", fileUrl: null }]);
          expect((await fetch(`${base}/api/vehicles/v1/services/s-nofile/url`)).status).toBe(404);
          mockStorage.getVehicle.mockResolvedValueOnce({ id: "v1", userId: "user-1" });
          mockStorage.getServiceRecords.mockResolvedValueOnce([
            { id: "s-err", fileUrl: "user-1/v1/services/bill.pdf", fileName: "bill.pdf" },
          ]);
          mockCreateSignedUrl.mockRejectedValueOnce(new Error("boom"));
          expect((await fetch(`${base}/api/vehicles/v1/services/s-err/url`)).status).toBe(500);
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockStorage.getServiceRecords.mockResolvedValueOnce([]);
          const fdMissing = new FormData();
          fdMissing.append("removeFile", "true");
          expect((await fetch(`${base}/api/vehicles/v1/services/missing`, { method: "PATCH", body: fdMissing })).status).toBe(404);
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockStorage.getServiceRecords.mockResolvedValueOnce([{ id: "s-pdf", fileUrl: null }]);
          const fdBadReplace = new FormData();
          fdBadReplace.append("file", new Blob([new Uint8Array([0, 1, 2, 3])], { type: "image/png" }), "bad.png");
          expect((await fetch(`${base}/api/vehicles/v1/services/s-pdf`, { method: "PATCH", body: fdBadReplace })).status).toBe(400);

          // SEC-001: client-supplied fileUrl/fileName on POST /services is ignored
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockStorage.createServiceRecord.mockResolvedValueOnce({ id: "s-safe", fileUrl: null, fileName: null });
          mockStorage.getVehicle.mockResolvedValueOnce({ id: "v1", userId: "user-1", year: "2025", odoKm: 15000 });
          mockStorage.getServiceRecords.mockResolvedValueOnce([]);
          const injectedRes = await fetch(`${base}/api/vehicles/v1/services`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: "Oil Change",
              date: "2026-12-30",
              odometerKm: 15000,
              amount: 2000,
              workshop: "Garage",
              fileUrl: "victim-user/victim-v/insurance.pdf",
              fileName: "stolen.pdf",
            }),
          });
          expect(injectedRes.status).toBe(201);
          expect(mockStorage.createServiceRecord).toHaveBeenLastCalledWith(
            expect.objectContaining({ fileUrl: null, fileName: null }),
          );

          // SEC-007: malformed JSON items returns 400 instead of 500
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          const badItemsRes = await fetch(`${base}/api/vehicles/v1/services`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: "Oil Change",
              date: "2026-12-30",
              odometerKm: 15000,
              workshop: "Garage",
              items: "[invalid",
            }),
          });
          expect(badItemsRes.status).toBe(400);

          // SEC-003: PATCH fuel log strips client-supplied vehicleId
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockStorage.updateFuelLog.mockResolvedValueOnce({ id: "f1", vehicleId: "v1", station: "HP" });
          const fuelPatchRes = await fetch(`${base}/api/vehicles/v1/fuel-logs/f1`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ vehicleId: "victim-vehicle", station: "HP" }),
          });
          expect(fuelPatchRes.status).toBe(200);
          const fuelUpdateArg = mockStorage.updateFuelLog.mock.calls.at(-1)?.[2];
          expect(fuelUpdateArg).not.toHaveProperty("vehicleId");

          // SEC-004: oversized document upload returns 413 instead of 500
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          const bigDoc = new Uint8Array(10 * 1024 * 1024 + 10);
          bigDoc.set([0x25, 0x50, 0x44, 0x46]);
          const fdHugeDoc = new FormData();
          fdHugeDoc.append("type", "insurance");
          fdHugeDoc.append("expiryDate", "2027-01-01");
          fdHugeDoc.append("file", new Blob([bigDoc], { type: "application/pdf" }), "huge.pdf");
          expect((await fetch(`${base}/api/vehicles/v1/documents`, { method: "POST", body: fdHugeDoc })).status).toBe(413);

          // SEC-005: invalid document metadata skips Supabase upload
          mockUploadToSupabase.mockClear();
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          const fdInvalidDoc = new FormData();
          fdInvalidDoc.append("type", "not_a_valid_type");
          fdInvalidDoc.append("expiryDate", "2027-01-01");
          fdInvalidDoc.append("file", new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" }), "ins.pdf");
          expect((await fetch(`${base}/api/vehicles/v1/documents`, { method: "POST", body: fdInvalidDoc })).status).toBe(400);
          expect(mockUploadToSupabase).not.toHaveBeenCalled();

          // SEC-004: invalid MIME type returns 400 from handleDocumentUpload
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          const fdGif = new FormData();
          fdGif.append("type", "insurance");
          fdGif.append("expiryDate", "2027-01-01");
          fdGif.append("file", new Blob([new Uint8Array([0x47, 0x49, 0x46])], { type: "image/gif" }), "bad.gif");
          expect((await fetch(`${base}/api/vehicles/v1/documents`, { method: "POST", body: fdGif })).status).toBe(400);

          // SEC-007: malformed JSON items on PATCH returns 400
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          expect((await fetch(`${base}/api/vehicles/v1/services/s-1`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ items: "[bad" }),
          })).status).toBe(400);

          // SEC-001: cross-tenant path blocked on service /file and /url
          mockStorage.getVehicle.mockResolvedValueOnce({ id: "v1", userId: "user-1" });
          mockStorage.getServiceRecords.mockResolvedValueOnce([
            { id: "s-x", fileUrl: "victim/v2/services/bill.pdf", fileName: "bill.pdf" },
          ]);
          expect((await fetch(`${base}/api/vehicles/v1/services/s-x/file`)).status).toBe(404);
          mockStorage.getVehicle.mockResolvedValueOnce({ id: "v1", userId: "user-1" });
          mockStorage.getServiceRecords.mockResolvedValueOnce([
            { id: "s-x", fileUrl: "victim/v2/services/bill.pdf", fileName: "bill.pdf" },
          ]);
          expect((await fetch(`${base}/api/vehicles/v1/services/s-x/url`)).status).toBe(404);

          // SEC-005: orphan cleanup when DB fails or returns 404 after upload (services + documents)
          mockDeleteFromSupabase.mockClear();
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockUploadToSupabase.mockResolvedValueOnce("user-1/v1/services/orphan1.pdf");
          mockStorage.createServiceRecord.mockRejectedValueOnce(new Error("db down"));
          mockDeleteFromSupabase.mockRejectedValueOnce(new Error("cleanup err"));
          const fdSvcOrphan = new FormData();
          fdSvcOrphan.append("title", "Oil");
          fdSvcOrphan.append("date", "2026-12-30");
          fdSvcOrphan.append("odometerKm", "15000");
          fdSvcOrphan.append("workshop", "G");
          fdSvcOrphan.append("file", new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" }), "o1.pdf");
          expect((await fetch(`${base}/api/vehicles/v1/services`, { method: "POST", body: fdSvcOrphan })).status).toBe(500);
          expect(mockDeleteFromSupabase).toHaveBeenCalledWith("user-1/v1/services/orphan1.pdf");

          mockDeleteFromSupabase.mockClear();
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockStorage.getServiceRecords.mockResolvedValueOnce([{ id: "s-1", fileUrl: null }]);
          mockUploadToSupabase.mockResolvedValueOnce("user-1/v1/services/orphan2.pdf");
          mockStorage.updateServiceRecord.mockResolvedValueOnce(undefined);
          mockDeleteFromSupabase.mockResolvedValueOnce(undefined);
          const fdSvcPatch404 = new FormData();
          fdSvcPatch404.append("file", new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" }), "o2.pdf");
          expect((await fetch(`${base}/api/vehicles/v1/services/s-1`, { method: "PATCH", body: fdSvcPatch404 })).status).toBe(404);
          expect(mockDeleteFromSupabase).toHaveBeenCalledWith("user-1/v1/services/orphan2.pdf");

          mockDeleteFromSupabase.mockClear();
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockStorage.getServiceRecords.mockResolvedValueOnce([{ id: "s-1", fileUrl: null }]);
          mockUploadToSupabase.mockResolvedValueOnce("user-1/v1/services/orphan3.pdf");
          mockStorage.updateServiceRecord.mockRejectedValueOnce(new Error("db down"));
          mockDeleteFromSupabase.mockRejectedValueOnce(new Error("cleanup err"));
          const fdSvcPatch500 = new FormData();
          fdSvcPatch500.append("file", new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" }), "o3.pdf");
          expect((await fetch(`${base}/api/vehicles/v1/services/s-1`, { method: "PATCH", body: fdSvcPatch500 })).status).toBe(500);
          expect(mockDeleteFromSupabase).toHaveBeenCalledWith("user-1/v1/services/orphan3.pdf");

          mockDeleteFromSupabase.mockClear();
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockUploadToSupabase.mockResolvedValueOnce("user-1/v1/orphan4.pdf");
          mockStorage.createDocument.mockRejectedValueOnce(new Error("db down"));
          mockDeleteFromSupabase.mockRejectedValueOnce(new Error("cleanup err"));
          const fdDocOrphan = new FormData();
          fdDocOrphan.append("type", "insurance");
          fdDocOrphan.append("expiryDate", "2027-01-01");
          fdDocOrphan.append("file", new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" }), "o4.pdf");
          expect((await fetch(`${base}/api/vehicles/v1/documents`, { method: "POST", body: fdDocOrphan })).status).toBe(500);
          expect(mockDeleteFromSupabase).toHaveBeenCalledWith("user-1/v1/orphan4.pdf");

          mockDeleteFromSupabase.mockClear();
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockStorage.getDocuments.mockResolvedValueOnce([{ id: "d-1", fileUrl: null }]);
          mockUploadToSupabase.mockResolvedValueOnce("user-1/v1/orphan5.pdf");
          mockStorage.updateDocument.mockResolvedValueOnce(undefined);
          mockDeleteFromSupabase.mockRejectedValueOnce(new Error("cleanup err"));
          const fdDocPatch404 = new FormData();
          fdDocPatch404.append("file", new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" }), "o5.pdf");
          expect((await fetch(`${base}/api/vehicles/v1/documents/d-1`, { method: "PATCH", body: fdDocPatch404 })).status).toBe(404);
          expect(mockDeleteFromSupabase).toHaveBeenCalledWith("user-1/v1/orphan5.pdf");

          mockDeleteFromSupabase.mockClear();
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockStorage.getDocuments.mockResolvedValueOnce([{ id: "d-1", fileUrl: null }]);
          mockUploadToSupabase.mockResolvedValueOnce("user-1/v1/orphan6.pdf");
          mockStorage.updateDocument.mockRejectedValueOnce(new Error("db down"));
          mockDeleteFromSupabase.mockRejectedValueOnce(new Error("cleanup err"));
          const fdDocPatch500 = new FormData();
          fdDocPatch500.append("file", new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" }), "o6.pdf");
          expect((await fetch(`${base}/api/vehicles/v1/documents/d-1`, { method: "PATCH", body: fdDocPatch500 })).status).toBe(500);
          expect(mockDeleteFromSupabase).toHaveBeenCalledWith("user-1/v1/orphan6.pdf");

          // SEC-005: DELETE /api/vehicles/:id tolerates storage deletion errors
          mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
          mockStorage.getDocuments.mockResolvedValueOnce([{ id: "d-x", fileUrl: "user-1/v1/fail.pdf" }]);
          mockStorage.getServiceRecords.mockResolvedValueOnce([]);
          mockDeleteFromSupabase.mockRejectedValueOnce(new Error("storage err"));
          mockStorage.deleteVehicle.mockResolvedValueOnce(undefined);
          expect((await fetch(`${base}/api/vehicles/v1`, { method: "DELETE" })).status).toBe(204);

          resolve();
        } catch (err) {
          reject(err);
        } finally {
          httpServer.close();
          errSpy.mockRestore();
        }
      });
    });
  });

  it("GET /api/stats returns cached anonymous aggregate counts and handles errors", async () => {
    const app = buildApp(false);
    const httpServer = createServer(app);
    await registerRoutes(httpServer, app);
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await new Promise<void>((resolve, reject) => {
      httpServer.listen(0, async () => {
        try {
          const base = `http://127.0.0.1:${(httpServer.address() as any).port}`;
          mockStorage.getPublicStats.mockRejectedValueOnce(new Error("db down"));
          expect((await fetch(`${base}/api/stats`)).status).toBe(500);

          mockStorage.getPublicStats.mockResolvedValueOnce({ users: 12, vehicles: 24, entries: 88 });
          const res1 = await fetch(`${base}/api/stats`);
          expect(res1.status).toBe(200);
          expect(res1.headers.get("cache-control")).toContain("max-age=60");
          expect(await res1.json()).toEqual({ users: 12, vehicles: 24, entries: 88 });

          // Subsequent call serves cached value without re-querying storage
          const callsBefore = mockStorage.getPublicStats.mock.calls.length;
          const res2 = await fetch(`${base}/api/stats`);
          expect(res2.status).toBe(200);
          expect(await res2.json()).toEqual({ users: 12, vehicles: 24, entries: 88 });
          expect(mockStorage.getPublicStats.mock.calls.length).toBe(callsBefore);
          resolve();
        } catch (err) {
          reject(err);
        } finally {
          httpServer.close();
          errSpy.mockRestore();
        }
      });
    });
  });

  it("normalizes calendar date fields to YYYY-MM-DD and rejects invalid text dates", async () => {
    const app = buildApp();

    // Vehicles POST + PATCH
    mockStorage.createVehicle.mockResolvedValueOnce({ id: "v-date", purchaseDate: "2024-01-15", lastServiceDate: null });
    const vCreate = await request(app, "POST", "/api/vehicles", {
      nickname: "DateCar",
      model: "Taigun",
      year: "2024",
      purchaseDate: "15 Jan 2024",
      lastServiceDate: "   ",
    });
    expect(vCreate.status).toBe(201);
    expect(mockStorage.createVehicle).toHaveBeenLastCalledWith(
      "user-1",
      expect.objectContaining({ purchaseDate: "2024-01-15", lastServiceDate: null }),
    );

    mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
    mockStorage.updateVehicle.mockClear();
    mockStorage.updateVehicle.mockResolvedValueOnce({ id: "v-date", purchaseDate: null, lastServiceDate: "2025-05-10" });
    const vPatch = await request(app, "PATCH", "/api/vehicles/v-date", {
      purchaseDate: "",
      lastServiceDate: "10 May 2025",
    });
    expect(vPatch.status).toBe(200);
    expect(mockStorage.updateVehicle).toHaveBeenNthCalledWith(
      1,
      "v-date",
      "user-1",
      expect.objectContaining({ purchaseDate: null, lastServiceDate: "2025-05-10" }),
    );

    // Build notes PUT
    mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
    mockStorage.upsertBuildNotes.mockResolvedValueOnce([]);
    const nRes = await request(app, "PUT", "/api/vehicles/v-date/notes", [
      { key: "Tyres", value: "Primacy 4", date: "09 Apr 2023" },
      { key: "Horn", value: "Hella", date: "" },
    ]);
    expect(nRes.status).toBe(200);
    expect(mockStorage.upsertBuildNotes).toHaveBeenLastCalledWith("v-date", [
      expect.objectContaining({ key: "Tyres", date: "2023-04-09" }),
      expect.objectContaining({ key: "Horn", date: null }),
    ]);

    // Fuel logs POST + PATCH
    mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
    mockStorage.createFuelLog.mockResolvedValueOnce({ id: "f-date", odoKm: 12000, date: "2026-03-09" });
    const fCreate = await request(app, "POST", "/api/vehicles/v-date/fuel-logs", {
      date: "09 Mar 2026",
      amount: "20",
      cost: 200000,
      odoKm: 12000,
    });
    expect(fCreate.status).toBe(201);
    expect(mockStorage.createFuelLog).toHaveBeenLastCalledWith(
      expect.objectContaining({ date: "2026-03-09" }),
    );

    mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
    mockStorage.updateFuelLog.mockResolvedValueOnce({ id: "f-date", odoKm: 12050, date: "2026-03-10" });
    const fPatch = await request(app, "PATCH", "/api/vehicles/v-date/fuel-logs/f-date", {
      date: "10 Mar 2026",
    });
    expect(fPatch.status).toBe(200);
    expect(mockStorage.updateFuelLog).toHaveBeenLastCalledWith(
      "f-date",
      "v-date",
      expect.objectContaining({ date: "2026-03-10" }),
    );

    // Rejects invalid freeform date text
    mockStorage.isVehicleOwner.mockResolvedValueOnce(true);
    const badFuel = await request(app, "POST", "/api/vehicles/v-date/fuel-logs", {
      date: "yesterday",
      amount: "10",
      cost: 100000,
      odoKm: 12100,
    });
    expect(badFuel.status).toBe(400);
  });
});
