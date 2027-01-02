import { describe, it, expect } from "vitest";
import { getTableConfig } from "drizzle-orm/pg-core";
import {
  users,
  vehicles,
  serviceRecords,
  buildNotes,
  vehicleShares,
  vehicleDocuments,
  fuelLogs,
  notifications,
  authTokens,
  pushTokens,
  insertVehicleSchema,
  insertServiceRecordSchema,
  insertVehicleDocumentSchema,
  insertFuelLogSchema,
} from "../shared/schema";

describe("insertVehicleSchema", () => {
  it("accepts a minimal vehicle with only required fields", () => {
    const result = insertVehicleSchema.safeParse({
      nickname: "My Bike",
      model: "Honda CB500X",
      year: "2021",
    });
    expect(result.success).toBe(true);
  });

  it("accepts a full vehicle with all fields", () => {
    const result = insertVehicleSchema.safeParse({
      nickname: "My Bike",
      model: "Honda CB500X",
      year: "2021",
      odoKm: 5000,
      lastServiceKm: 3000,
      nextServiceKm: 8000,
      health: 95,
      location: "Bengaluru",
      tags: ["Motorcycle", "Touring"],
      status: "owned",
    });
    expect(result.success).toBe(true);
  });

  it("rejects when nickname is missing", () => {
    const result = insertVehicleSchema.safeParse({
      model: "Honda CB500X",
      year: "2021",
    });
    expect(result.success).toBe(false);
  });

  it("rejects when model is missing", () => {
    const result = insertVehicleSchema.safeParse({
      nickname: "My Bike",
      year: "2021",
    });
    expect(result.success).toBe(false);
  });

  it("rejects when year is missing", () => {
    const result = insertVehicleSchema.safeParse({
      nickname: "My Bike",
      model: "Honda CB500X",
    });
    expect(result.success).toBe(false);
  });

  it("allows partial updates via .partial()", () => {
    const result = insertVehicleSchema.partial().safeParse({
      odoKm: 12000,
      status: "sold",
    });
    expect(result.success).toBe(true);
  });
});

describe("insertServiceRecordSchema", () => {
  it("accepts a valid service record", () => {
    const result = insertServiceRecordSchema.safeParse({
      vehicleId: "some-uuid",
      title: "Oil change",
      date: "2025-01-15",
      odometerKm: 5000,
      amount: 2500,
      workshop: "Honda Service",
      items: ["Engine oil", "Oil filter"],
    });
    expect(result.success).toBe(true);
  });

  it("rejects when title is missing", () => {
    const result = insertServiceRecordSchema.safeParse({
      vehicleId: "some-uuid",
      date: "2025-01-15",
      odometerKm: 5000,
      workshop: "Honda Service",
    });
    expect(result.success).toBe(false);
  });
});

describe("insertVehicleDocumentSchema", () => {
  it("accepts a valid document", () => {
    const result = insertVehicleDocumentSchema.safeParse({
      vehicleId: "some-uuid",
      type: "insurance",
      expiryDate: "2026-06-01",
    });
    expect(result.success).toBe(true);
  });

  it("rejects when type is missing", () => {
    const result = insertVehicleDocumentSchema.safeParse({
      vehicleId: "some-uuid",
      expiryDate: "2026-06-01",
    });
    expect(result.success).toBe(false);
  });

  it("rejects when expiryDate is missing", () => {
    const result = insertVehicleDocumentSchema.safeParse({
      vehicleId: "some-uuid",
      type: "puc",
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid document type", () => {
    const result = insertVehicleDocumentSchema.safeParse({
      vehicleId: "some-uuid",
      type: "malicious_type",
      expiryDate: "2026-06-01",
    });
    expect(result.success).toBe(false);
  });

  it("accepts warranty document type", () => {
    const result = insertVehicleDocumentSchema.safeParse({
      vehicleId: "some-uuid",
      type: "warranty",
      label: "Extended Warranty",
      expiryDate: "2028-03-15",
    });
    expect(result.success).toBe(true);
  });
});

describe("Input length validation", () => {
  it("rejects vehicle nickname over 100 chars", () => {
    const result = insertVehicleSchema.safeParse({
      nickname: "A".repeat(101),
      model: "Honda",
      year: "2021",
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid fuelType", () => {
    const result = insertVehicleSchema.safeParse({
      nickname: "Bike",
      model: "Honda",
      year: "2021",
      fuelType: "nuclear",
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid vehicle status", () => {
    const result = insertVehicleSchema.safeParse({
      nickname: "Bike",
      model: "Honda",
      year: "2021",
      status: "hacked",
    });
    expect(result.success).toBe(false);
  });

  it("rejects service record title over 200 chars", () => {
    const result = insertServiceRecordSchema.safeParse({
      vehicleId: "v1",
      title: "A".repeat(201),
      date: "2026-01-01",
      odometerKm: 5000,
      workshop: "Shop",
    });
    expect(result.success).toBe(false);
  });

  it("rejects fuel log notes over 2000 chars", () => {
    const result = insertFuelLogSchema.safeParse({
      vehicleId: "v1",
      date: "2026-01-01",
      amount: "5.0",
      cost: 50000,
      odoKm: 37000,
      notes: "A".repeat(2001),
    });
    expect(result.success).toBe(false);
  });

  it("rejects non-ISO text values for calendar date columns", () => {
    expect(
      insertServiceRecordSchema.safeParse({
        vehicleId: "v1",
        title: "Service",
        date: "24 Dec 2026",
        odometerKm: 5000,
        workshop: "Shop",
      }).success,
    ).toBe(false);
    expect(
      insertVehicleDocumentSchema.safeParse({
        vehicleId: "v1",
        type: "insurance",
        expiryDate: "not-a-date",
      }).success,
    ).toBe(false);
    expect(
      insertFuelLogSchema.safeParse({
        vehicleId: "v1",
        date: "",
        amount: "5.0",
        cost: 50000,
        odoKm: 37000,
      }).success,
    ).toBe(false);
    expect(
      insertVehicleSchema.safeParse({
        nickname: "Car",
        model: "Taigun",
        year: "2024",
        purchaseDate: "soon",
      }).success,
    ).toBe(false);
  });
});

describe("Database table foreign keys", () => {
  it("uses Postgres date type for all calendar-date columns", () => {
    const dateColumns = [
      { table: vehicles, cols: ["purchase_date", "last_service_date"] },
      { table: serviceRecords, cols: ["date"] },
      { table: buildNotes, cols: ["date"] },
      { table: vehicleDocuments, cols: ["expiry_date"] },
      { table: fuelLogs, cols: ["date"] },
    ];
    for (const entry of dateColumns) {
      const config = getTableConfig(entry.table);
      for (const colName of entry.cols) {
        const col = config.columns.find((c) => c.name === colName);
        expect(col?.getSQLType()).toBe("date");
      }
    }
  });
  it("cascades deletes from parent users and vehicles tables", () => {
    const cases = [
      { table: vehicles, parent: users, column: "id" },
      { table: serviceRecords, parent: vehicles, column: "id" },
      { table: buildNotes, parent: vehicles, column: "id" },
      { table: vehicleShares, parent: vehicles, column: "id" },
      { table: vehicleShares, parent: users, column: "id" },
      { table: vehicleDocuments, parent: vehicles, column: "id" },
      { table: fuelLogs, parent: vehicles, column: "id" },
      { table: notifications, parent: users, column: "id" },
      { table: authTokens, parent: users, column: "id" },
      { table: pushTokens, parent: users, column: "id" },
    ];

    for (const c of cases) {
      const config = getTableConfig(c.table);
      const matched = config.foreignKeys.find((fk) => {
        const ref = fk.reference();
        return ref.foreignTable === c.parent && ref.foreignColumns[0]?.name === c.column;
      });
      expect(matched).toBeDefined();
      expect(matched?.onDelete).toBe("cascade");
    }
  });
});
