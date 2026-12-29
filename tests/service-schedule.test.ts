import { describe, expect, it } from "vitest";
import {
  addMonthsClamped,
  buildServiceSchedule,
  computeSyncedVehicleFields,
  diffDaysIso,
  formatShortDateLabel,
  isPeriodicServiceTitle,
  parseScheduleOverrides,
  parseToIsoDate,
  resolveOwnershipAnchor,
  serializeScheduleOverrides,
  shouldAdvanceOdometer,
  sortServiceRecords,
  sortServiceRecordsDesc,
} from "../shared/service-schedule";

describe("shared/service-schedule", () => {
  it("clamps month additions at end of month including leap years", () => {
    expect(addMonthsClamped("2024-01-31", 1)).toBe("2024-02-29");
    expect(addMonthsClamped("2023-01-31", 1)).toBe("2023-02-28");
    expect(addMonthsClamped("2024-06-15", 12)).toBe("2025-06-15");
    expect(addMonthsClamped("2024-11-30", 3)).toBe("2025-02-28");
  });

  it("parses ISO and human dates accurately and computes day differences", () => {
    expect(parseToIsoDate("2026-08-21")).toBe("2026-08-21");
    expect(parseToIsoDate("21 Aug 2026")).toBe("2026-08-21");
    expect(parseToIsoDate("2026-02-31")).toBeNull();
    expect(parseToIsoDate("invalid")).toBeNull();
    expect(parseToIsoDate("")).toBeNull();
    expect(diffDaysIso("2026-12-01", "2026-12-10")).toBe(9);
    expect(diffDaysIso("2026-12-10", "2026-12-01")).toBe(-9);
  });

  it("requires purchaseDate for schedule anchor and returns neutral gated state when missing", () => {
    expect(resolveOwnershipAnchor({ year: "2018", purchaseDate: "2018-06-15" })).toEqual({
      anchorDate: "2018-06-15",
      anchorSource: "purchaseDate",
    });
    expect(resolveOwnershipAnchor({ year: "2018", purchaseDate: null })).toEqual({
      anchorDate: null,
      anchorSource: "missing",
    });
    expect(resolveOwnershipAnchor({ year: "N/A", purchaseDate: "" })).toEqual({
      anchorDate: null,
      anchorSource: "missing",
    });

    const gated = buildServiceSchedule(
      {
        year: "2022",
        purchaseDate: null,
        odoKm: 68000,
        lastServiceKm: 62286,
        lastServiceDate: "2026-03-10",
        serviceIntervalKm: 15000,
        serviceIntervalMonths: 12,
      },
      [],
      new Date("2026-12-28T10:00:00Z"),
    );
    expect(gated.needsPurchaseDate).toBe(true);
    expect(gated.anchorDate).toBeNull();
    expect(gated.slots).toEqual([]);
    expect(gated.nextService).toBeNull();
    expect(gated.progressPct).toBe(0);
    expect(gated.overdueCount).toBe(0);
    expect(gated.summary.tone).toBe("neutral");
    expect(gated.summary.shortLabel).toBe("Set reg. date");
    expect(gated.summary.isOverdue).toBe(false);
  });

  it("detects overdue by date, km, or both from ownership start", () => {
    const now = new Date("2026-12-28T10:00:00Z");

    // Date overdue only
    const dateOverdue = buildServiceSchedule(
      {
        year: "2025",
        purchaseDate: "2025-10-01",
        odoKm: 3200,
        serviceIntervalKm: 10000,
        serviceIntervalMonths: 12,
      },
      [],
      now,
    );
    expect(dateOverdue.nextService?.status).toBe("overdue");
    expect(dateOverdue.nextService?.overdueReason).toBe("date");
    expect(dateOverdue.summary.tone).toBe("danger");
    expect(dateOverdue.summary.label).toContain("Overdue by");

    // Km overdue only
    const kmOverdue = buildServiceSchedule(
      {
        year: "2026",
        purchaseDate: "2026-10-01",
        odoKm: 11200,
        serviceIntervalKm: 10000,
        serviceIntervalMonths: 12,
      },
      [],
      now,
    );
    expect(kmOverdue.nextService?.status).toBe("overdue");
    expect(kmOverdue.nextService?.overdueReason).toBe("km");
    expect(kmOverdue.summary.label).toBe("Overdue by 1,200 km");

    // Both overdue
    const bothOverdue = buildServiceSchedule(
      {
        year: "2025",
        purchaseDate: "2025-10-01",
        odoKm: 12500,
        serviceIntervalKm: 10000,
        serviceIntervalMonths: 12,
      },
      [],
      now,
    );
    expect(bothOverdue.nextService?.overdueReason).toBe("both");
    expect(bothOverdue.summary.shortLabel).toContain("Overdue");
  });

  it("keeps fixed schedule milestones anchored to purchaseDate while computing Next Service reminder from last periodic service", () => {
    const now = new Date("2026-12-28T10:00:00Z");
    const result = buildServiceSchedule(
      {
        year: "2022",
        purchaseDate: "2022-03-15",
        odoKm: 68000,
        lastServiceKm: 62286,
        lastServiceDate: "2026-03-09",
        serviceIntervalKm: 15000,
        serviceIntervalMonths: 12,
      },
      [{ id: "s4", title: "Paid Service", date: "09 Mar 2026", odometerKm: 62286 }],
      now,
    );

    const priorSlots = result.slots.filter((s) => s.status === "prior");
    expect(priorSlots.length).toBe(3); // 15k, 30k, 45k
    const slot4 = result.slots.find((s) => s.id === "slot-4");
    expect(slot4?.targetKm).toBe(60000); // fixed milestone, NOT snapped to 62,286
    expect(slot4?.dueDate).toBe("2026-03-15"); // fixed anniversary, NOT snapped to Mar 9
    expect(slot4?.status).toBe("completed");
    expect(slot4?.matchedRecordKm).toBe(62286);
    expect(slot4?.matchedRecordDate).toBe("09 Mar 2026");

    // Schedule tab booklet stays fixed at 75k / 2027-03-15
    expect(result.nextService?.id).toBe("slot-5");
    expect(result.nextService?.targetKm).toBe(75000);
    expect(result.nextService?.dueDate).toBe("2027-03-15");
    expect(result.nextService?.status).toBe("upcoming");

    // Reminder summary & progress track from actual last periodic service (62,286 km on 9 Mar 2026)
    expect(result.summary.targetKm).toBe(77286);
    expect(result.summary.dueDate).toBe("2027-03-09");
    expect(result.summary.label).toBe("77,286 km or 9 Mar 2027");
    expect(result.summary.tone).toBe("success");
    expect(result.kmProgressPct).toBe(38); // (68k - 62,286) / 15,000
    expect(result.timeProgressPct).toBe(81); // 294 / 365 days
    expect(result.progressDriver).toBe("time");
    expect(result.progressPct).toBe(81); // max(km, time)
  });

  it("computes Next Service reminder from last service even when extra services push booklet slots years ahead (Taigun case)", () => {
    const now = new Date("2026-12-28T10:00:00Z");
    const result = buildServiceSchedule(
      {
        year: "2022",
        purchaseDate: "2022-02-28",
        odoKm: 68000,
        lastServiceKm: 62286,
        lastServiceDate: "2026-03-10",
        serviceIntervalKm: 15000,
        serviceIntervalMonths: 12,
        serviceScheduleOverrides: [
          { id: "slot-5", completed: true },
          { id: "slot-6", linkedRecordId: "r6" },
        ],
      },
      [
        { id: "r1", title: "15k Service", date: "2022-07-10", odometerKm: 15018, resetsInterval: true },
        { id: "r2", title: "30k Service", date: "2022-12-15", odometerKm: 30933, resetsInterval: true },
        { id: "r3", title: "45k Service", date: "2023-08-20", odometerKm: 38421, resetsInterval: true },
        { id: "r4", title: "60k Service", date: "2024-04-12", odometerKm: 48603, resetsInterval: true },
        { id: "r6", title: "90k Service", date: "09 Mar 2026", odometerKm: 62286, resetsInterval: true },
        { id: "r-align", title: "Wheel Alignment", date: "09 Mar 2026", odometerKm: 62286, resetsInterval: false },
      ],
      now,
    );

    // Fixed booklet still shows slot-7 at 105,000 km / 2029-02-28
    expect(result.nextService?.id).toBe("slot-7");
    expect(result.nextService?.targetKm).toBe(105000);
    expect(result.nextService?.dueDate).toBe("2029-02-28");

    // Reminder sticker points to 1 year / 15,000 km after the actual March 2026 service
    expect(result.summary.targetKm).toBe(77286);
    expect(result.summary.dueDate).toBe("2027-03-10");
    expect(result.summary.label).toBe("77,286 km or 10 Mar 2027");
    expect(result.summary.remainingKm).toBe(9286);
    expect(result.summary.isOverdue).toBe(false);
    expect(result.kmProgressPct).toBe(38);
    expect(result.timeProgressPct).toBe(80);
    expect(result.progressDriver).toBe("time");
    expect(result.progressPct).toBe(80);

    // Without serviceRecords loaded (e.g. Garage card / Home list), linked slot-6 must
    // still NOT be treated as a manual-only completion that overrides lastService*.
    const withoutRecords = buildServiceSchedule(
      {
        year: "2022",
        purchaseDate: "2022-02-28",
        odoKm: 68000,
        lastServiceKm: 62286,
        lastServiceDate: "2026-03-10",
        serviceIntervalKm: 15000,
        serviceIntervalMonths: 12,
        serviceScheduleOverrides: [
          { id: "slot-5", completed: true },
          { id: "slot-6", completed: true, linkedRecordId: "r6" },
        ],
      },
      [],
      now,
    );
    expect(withoutRecords.summary.targetKm).toBe(77286);
    expect(withoutRecords.summary.dueDate).toBe("2027-03-10");
    expect(withoutRecords.summary.label).toBe("77,286 km or 10 Mar 2027");
    expect(withoutRecords.progressPct).toBe(80);
  });

  it("handles reminder overdue and due_soon states from last periodic service, and date-only lastService", () => {
    const now = new Date("2026-12-28T10:00:00Z");

    const overdueBoth = buildServiceSchedule(
      {
        year: "2024",
        purchaseDate: "2024-01-01",
        odoKm: 31000,
        lastServiceKm: 15000,
        lastServiceDate: "2025-11-01",
        serviceIntervalKm: 15000,
        serviceIntervalMonths: 12,
      },
      [],
      now,
    );
    expect(overdueBoth.summary.targetKm).toBe(30000);
    expect(overdueBoth.summary.dueDate).toBe("2026-11-01");
    expect(overdueBoth.summary.isOverdue).toBe(true);
    expect(overdueBoth.summary.overdueReason).toBe("both");
    expect(overdueBoth.summary.tone).toBe("danger");

    const dueSoonByKm = buildServiceSchedule(
      {
        year: "2024",
        purchaseDate: "2024-01-01",
        odoKm: 29500,
        lastServiceKm: 15000,
        lastServiceDate: "2026-06-01",
        serviceIntervalKm: 15000,
        serviceIntervalMonths: 12,
      },
      [],
      now,
    );
    expect(dueSoonByKm.summary.targetKm).toBe(30000);
    expect(dueSoonByKm.summary.tone).toBe("warning");
    expect(dueSoonByKm.summary.label).toBe("Due in 500 km or 1 Jun 2027");

    // Date-only lastService (no km recorded) falls back to nextService targetKm & bucket progress
    const dateOnly = buildServiceSchedule(
      {
        year: "2024",
        purchaseDate: "2024-01-01",
        odoKm: 22000,
        lastServiceKm: 0,
        lastServiceDate: "2026-06-01",
        serviceIntervalKm: 10000,
        serviceIntervalMonths: 12,
      },
      [],
      now,
    );
    expect(dateOnly.summary.targetKm).toBe(30000);
    expect(dateOnly.summary.dueDate).toBe("2027-06-01");
    expect(dateOnly.summary.tone).toBe("success");
    expect(dateOnly.kmProgressPct).toBe(20);
    expect(dateOnly.timeProgressPct).toBe(58);
    expect(dateOnly.progressDriver).toBe("time");
    expect(dateOnly.progressPct).toBe(58);

    // Heavy driver: km outpaces elapsed time so progressDriver is "km"
    const heavyDriver = buildServiceSchedule(
      {
        year: "2024",
        purchaseDate: "2024-01-01",
        odoKm: 29000,
        lastServiceKm: 15000,
        lastServiceDate: "2026-09-01",
        serviceIntervalKm: 15000,
        serviceIntervalMonths: 12,
      },
      [],
      now,
    );
    expect(heavyDriver.kmProgressPct).toBe(93);
    expect(heavyDriver.timeProgressPct).toBe(32);
    expect(heavyDriver.progressDriver).toBe("km");
    expect(heavyDriver.progressPct).toBe(93);
    expect(heavyDriver.summary.tone).toBe("warning");
  });

  it("applies custom schedule overrides, skips slots, and supports extra milestones", () => {
    const now = new Date("2026-12-28T10:00:00Z");
    const overrides = serializeScheduleOverrides([
      { id: "slot-1", skipped: true },
      { id: "slot-2", label: "Major 24k Post-Warranty", targetKm: 24000, dueDate: "2027-06-15", notes: "Synthetic oil" },
      { id: "custom-belt", label: "Drive belt check", targetKm: 22000, dueDate: "2027-03-01", isExtra: true },
    ]);

    const result = buildServiceSchedule(
      {
        year: "2026",
        purchaseDate: "2026-01-15",
        odoKm: 12000,
        serviceIntervalKm: 10000,
        serviceIntervalMonths: 12,
        serviceScheduleOverrides: overrides,
      },
      [],
      now,
    );

    expect(result.slots.find((s) => s.id === "slot-1")?.status).toBe("skipped");
    expect(result.nextService?.id).toBe("custom-belt");
    expect(result.nextService?.label).toBe("Drive belt check");
    expect(result.nextService?.isExtra).toBe(true);
    expect(result.nextService?.status).toBe("upcoming");
    expect(result.slots.find((s) => s.id === "slot-2")?.label).toBe("Major 24k Post-Warranty");
    expect(result.slots.find((s) => s.id === "slot-2")?.isCustom).toBe(true);
  });

  it("reports due_soon status by km or date and handles bad override JSON safely", () => {
    const now = new Date("2026-12-28T10:00:00Z");
    expect(parseScheduleOverrides("{not-json")).toEqual([]);
    expect(parseScheduleOverrides([null, { id: "" }, { id: "slot-1", targetKm: -5, dueDate: "bad" }])).toEqual([
      { id: "slot-1" },
    ]);

    const byDate = buildServiceSchedule(
      {
        year: "2026",
        purchaseDate: "2026-01-10",
        odoKm: 2000,
        serviceIntervalKm: 10000,
        serviceIntervalMonths: 12,
      },
      [],
      now,
    );
    expect(byDate.nextService?.status).toBe("due_soon");
    expect(byDate.summary.tone).toBe("warning");
    expect(byDate.summary.label).toContain("Due in");

    const byKm = buildServiceSchedule(
      {
        year: "2026",
        purchaseDate: "2026-06-01",
        odoKm: 9500,
        serviceIntervalKm: 10000,
        serviceIntervalMonths: 12,
      },
      [],
      now,
    );
    expect(byKm.nextService?.status).toBe("due_soon");
    expect(byKm.summary.label).toBe("Due in 500 km or 1 Jun 2027");
    expect(formatShortDateLabel("2027-03-15")).toBe("15 Mar 2027");
    expect(formatShortDateLabel("invalid")).toBe("invalid");
  });

  it("syncs vehicle fields from service records and checks shouldAdvanceOdometer", () => {
    expect(shouldAdvanceOdometer(1000, 1500)).toBe(true);
    expect(shouldAdvanceOdometer(1500, 1500)).toBe(false);
    expect(shouldAdvanceOdometer(1500, 1200)).toBe(false);
    expect(shouldAdvanceOdometer(null, 200)).toBe(true);

    const synced = computeSyncedVehicleFields(
      {
        year: "2025",
        purchaseDate: "2025-01-01",
        odoKm: 8000,
        serviceIntervalKm: 10000,
        serviceIntervalMonths: 12,
      },
      [{ id: "s1", title: "10k", date: "2026-01-10", odometerKm: 10200 }],
      new Date("2026-06-01T10:00:00Z"),
    );
    expect(synced.odoKm).toBe(10200);
    expect(synced.lastServiceKm).toBe(10200);
    expect(synced.lastServiceDate).toBe("2026-01-10");
    expect(synced.nextServiceKm).toBe(20200); // reminder tracks from actual last service (10,200 + 10,000)

    // When a record is flipped to Misc or deleted (recomputeLastService: true),
    // stale vehicle.lastService* rolls back to the latest remaining periodic record (NightFury case).
    const rolledBack = computeSyncedVehicleFields(
      {
        year: "2022",
        purchaseDate: "2022-02-02",
        odoKm: 9800,
        lastServiceKm: 9800,
        lastServiceDate: "2026-11-30",
        serviceIntervalKm: 10000,
        serviceIntervalMonths: 12,
      },
      [
        { id: "p1", title: "Vehicle Service", date: "25 Jan 2025", odometerKm: 4900, resetsInterval: true },
        { id: "m1", title: "Coolant topup", date: "30 Nov 2026", odometerKm: 9800, resetsInterval: false },
      ],
      new Date("2026-12-29T10:00:00Z"),
      { recomputeLastService: true },
    );
    expect(rolledBack.odoKm).toBe(9800);
    expect(rolledBack.lastServiceKm).toBe(4900);
    expect(rolledBack.lastServiceDate).toBe("2025-01-25");
    expect(rolledBack.nextServiceKm).toBe(14900);
  });

  it("sorts multiple service records chronologically and respects explicit override matching", () => {
    const res = buildServiceSchedule(
      {
        year: "2024",
        purchaseDate: "2024-01-15",
        odoKm: 21000,
        lastServiceKm: 20000,
        lastServiceDate: "2025-12-01",
        serviceIntervalKm: 10000,
        serviceIntervalMonths: 12,
        serviceScheduleOverrides: [
          { id: "slot-4", label: "Custom 40k", targetKm: 40000, dueDate: "2027-12-01", notes: "Valves" },
        ],
      },
      [
        { id: "s2", title: "20k", date: "2025-12-01", odometerKm: 20000 },
        { id: "s1", title: "10k", date: "2025-01-20", odometerKm: 10000 },
      ],
      new Date("2026-06-01T10:00:00Z"),
    );
    expect(res.effectiveLastServiceKm).toBe(20000);
    expect(res.effectiveLastServiceDate).toBe("2025-12-01");
    expect(res.slots.find((s) => s.id === "slot-1")?.status).toBe("completed");
    expect(res.slots.find((s) => s.id === "slot-2")?.status).toBe("completed");
    expect(res.slots.find((s) => s.id === "slot-4")?.notes).toBe("Valves");
    expect(res.nextService?.targetKm).toBe(30000);
  });

  it("classifies periodic vs misc service titles accurately", () => {
    expect(isPeriodicServiceTitle("10,000 km Periodic Service")).toBe(true);
    expect(isPeriodicServiceTitle("Annual Service", ["Coolant top-up", "Brake pads"])).toBe(true);
    expect(isPeriodicServiceTitle("Coolant top-up")).toBe(false);
    expect(isPeriodicServiceTitle("Puncture repair")).toBe(false);
    expect(isPeriodicServiceTitle("Front wiper blade replacement")).toBe(false);
    expect(isPeriodicServiceTitle("Brake pad change")).toBe(false);
    expect(isPeriodicServiceTitle("Chain lube & wash")).toBe(false);
    expect(isPeriodicServiceTitle("Workshop visit", ["Headlight bulb"])).toBe(false);
    expect(isPeriodicServiceTitle("Workshop visit", ["Periodic check-up"])).toBe(true);
    expect(isPeriodicServiceTitle("General workshop bill")).toBe(true);
    expect(isPeriodicServiceTitle("")).toBe(true);
  });

  it("advances odoKm for misc records (resetsInterval: false) without resetting periodic schedule", () => {
    const now = new Date("2026-12-28T10:00:00Z");
    const vehicle = {
      year: "2024",
      purchaseDate: "2024-01-15",
      odoKm: 12000,
      lastServiceKm: 10000,
      lastServiceDate: "2026-01-15",
      serviceIntervalKm: 10000,
      serviceIntervalMonths: 12,
    };
    const records = [
      { id: "s1", title: "10,000 km Service", date: "2026-01-15", odometerKm: 10000, resetsInterval: true },
      { id: "m1", title: "Coolant top-up", date: "2026-09-20", odometerKm: 16500, resetsInterval: false },
    ];

    const schedule = buildServiceSchedule(vehicle, records, now);
    expect(schedule.effectiveLastServiceKm).toBe(10000);
    expect(schedule.effectiveLastServiceDate).toBe("2026-01-15");
    expect(schedule.nextService?.targetKm).toBe(20000);
    expect(schedule.nextService?.dueDate).toBe("2026-01-15"); // fixed Year 2 anniversary
    expect(schedule.slots.find((s) => s.matchedRecordId === "m1")).toBeUndefined();

    const synced = computeSyncedVehicleFields(vehicle, records, now);
    expect(synced.odoKm).toBe(16500);
    expect(synced.lastServiceKm).toBe(10000);
    expect(synced.lastServiceDate).toBe("2026-01-15");
    expect(synced.nextServiceKm).toBe(20000);
  });

  it("supports explicit linkedRecordId force-link and explicit null unlink overrides", () => {
    const now = new Date("2026-12-28T10:00:00Z");
    const parsed = parseScheduleOverrides([
      { id: "slot-4", linkedRecordId: null },
      { id: "slot-6", linkedRecordId: "  rec-90k  " },
    ]);
    expect(parsed).toEqual([
      { id: "slot-4", linkedRecordId: null },
      { id: "slot-6", linkedRecordId: "rec-90k" },
    ]);

    const res = buildServiceSchedule(
      {
        year: "2022",
        purchaseDate: "2022-01-01",
        odoKm: 68000,
        lastServiceKm: 62286,
        lastServiceDate: "2026-03-10",
        serviceIntervalKm: 15000,
        serviceIntervalMonths: 12,
        serviceScheduleOverrides: [
          { id: "slot-4", linkedRecordId: null },
          { id: "slot-6", linkedRecordId: "rec-90k" },
        ],
      },
      [
        { id: "rec-90k", title: "Paid Service 90k km/6th year", date: "09 Mar 2026", odometerKm: 62286, resetsInterval: true },
        { id: "rec-align", title: "Wheel Alignment", date: "09 Mar 2026", odometerKm: 62286, resetsInterval: false },
      ],
      now,
    );

    expect(res.slots.find((s) => s.id === "slot-4")?.matchedRecordId).toBeNull();
    expect(res.slots.find((s) => s.id === "slot-4")?.isCustom).toBe(true);
    expect(res.slots.find((s) => s.id === "slot-6")?.status).toBe("completed");
    expect(res.slots.find((s) => s.id === "slot-6")?.matchedRecordId).toBe("rec-90k");
    expect(res.slots.find((s) => s.id === "slot-6")?.isCustom).toBe(true);
  });

  it("auto-matches low-mileage vehicles serviced on time by date window", () => {
    const now = new Date("2026-12-28T10:00:00Z");
    const res = buildServiceSchedule(
      {
        year: "2022",
        purchaseDate: "2022-07-01",
        odoKm: 12000,
        lastServiceKm: 9000,
        lastServiceDate: "2025-07-04",
        serviceIntervalKm: 15000,
        serviceIntervalMonths: 12,
      },
      [
        { id: "y1", title: "Year 1 Annual Service", date: "2023-07-05", odometerKm: 3000, resetsInterval: true },
        { id: "y2", title: "Year 2 Annual Service", date: "2024-07-02", odometerKm: 6000, resetsInterval: true },
        { id: "y3", title: "Year 3 Annual Service", date: "2025-07-04", odometerKm: 9000, resetsInterval: true },
      ],
      now,
    );

    expect(res.slots.find((s) => s.matchedRecordId === "y1")?.status).toBe("completed");
    expect(res.slots.find((s) => s.matchedRecordId === "y2")?.status).toBe("completed");
    expect(res.slots.find((s) => s.matchedRecordId === "y3")?.status).toBe("completed");
    // Fixed booklet stays on slot-4 (60,000 km / 2026-07-01)
    expect(res.nextService?.id).toBe("slot-4");
    expect(res.nextService?.targetKm).toBe(60000);
    expect(res.nextService?.dueDate).toBe("2026-07-01");
    expect(res.nextService?.status).toBe("overdue");
    expect(res.nextService?.overdueReason).toBe("date");
    // Reminder sticker tracks from last actual service (9,000 km on 2025-07-04)
    expect(res.summary.targetKm).toBe(24000);
    expect(res.summary.dueDate).toBe("2026-07-04");
    expect(res.summary.isOverdue).toBe(true);
    expect(res.summary.overdueReason).toBe("date");
  });

  it("supports manually marking a schedule slot completed without a bill", () => {
    const now = new Date("2026-12-28T10:00:00Z");
    const parsed = parseScheduleOverrides([
      { id: "slot-1", completed: true, notes: "Done before buying app" },
    ]);
    expect(parsed).toEqual([
      { id: "slot-1", completed: true, notes: "Done before buying app" },
    ]);

    const res = buildServiceSchedule(
      {
        year: "2025",
        purchaseDate: "2025-01-10",
        odoKm: 12000,
        serviceIntervalKm: 10000,
        serviceIntervalMonths: 12,
        serviceScheduleOverrides: parsed,
      },
      [],
      now,
    );

    const slot1 = res.slots.find((s) => s.id === "slot-1");
    expect(slot1?.status).toBe("completed");
    expect(slot1?.manuallyCompleted).toBe(true);
    expect(slot1?.matchedRecordId).toBeNull();
    expect(slot1?.isCustom).toBe(true);
    expect(res.nextService?.id).toBe("slot-2");
    expect(res.nextService?.status).toBe("due_soon");
    // Dynamic reminder advances from manually completed slot-1 (10k / 2026-01-10)
    expect(res.summary.targetKm).toBe(20000);
    expect(res.summary.dueDate).toBe("2027-01-10");
    expect(res.summary.tone).toBe("warning");
  });

  it("advances reminder from manually completed schedule slot over older bill and reverts when unchecked", () => {
    const now = new Date("2026-12-29T10:00:00Z");
    const baseVehicle = {
      year: "2022",
      purchaseDate: "2022-02-02",
      odoKm: 32000,
      lastServiceKm: 4900,
      lastServiceDate: "2025-01-25",
      serviceIntervalKm: 10000,
      serviceIntervalMonths: 12,
    };
    const records = [
      { id: "p1", title: "Vehicle Service", date: "25 Jan 2025", odometerKm: 4900, resetsInterval: true },
      { id: "m1", title: "Coolant topup", date: "30 Nov 2026", odometerKm: 9800, resetsInterval: false },
    ];

    // Manually complete slot-4 (40,000 km / 2026-02-02) -> reminder advances past old 2025-01-25 bill
    const withManual = buildServiceSchedule(
      { ...baseVehicle, serviceScheduleOverrides: [{ id: "slot-4", completed: true }] },
      records,
      now,
    );
    expect(withManual.effectiveLastServiceKm).toBe(4900); // stored bill history stays untouched
    expect(withManual.effectiveLastServiceDate).toBe("2025-01-25");
    expect(withManual.summary.targetKm).toBe(50000);
    expect(withManual.summary.dueDate).toBe("2027-02-02");
    expect(withManual.summary.isOverdue).toBe(false);
    expect(withManual.progressDriver).toBe("time");

    // Unchecking slot-4 immediately reverts reminder back to old periodic bill (14,900 / 2026-01-25)
    const unchecked = buildServiceSchedule(
      { ...baseVehicle, serviceScheduleOverrides: [] },
      records,
      now,
    );
    expect(unchecked.summary.targetKm).toBe(14900);
    expect(unchecked.summary.dueDate).toBe("2026-01-25");
    expect(unchecked.summary.isOverdue).toBe(true);
  });

  it("sorts service records newest-first by date, then odometer, then createdAt", () => {
    const sorted = sortServiceRecordsDesc([
      { id: "old", date: "12 Jan 2024", odometerKm: 15000, createdAt: "2026-12-28T10:00:00Z" },
      { id: "same-low", date: "2026-03-09", odometerKm: 60000, createdAt: "2026-12-20T10:00:00Z" },
      { id: "same-high-old", date: "09 Mar 2026", odometerKm: 62286, createdAt: "2026-12-01T10:00:00Z" },
      { id: "same-high-new", date: "2026-03-09", odometerKm: 62286, createdAt: "2026-12-25T10:00:00Z" },
      { id: "newest", date: "2026-11-10", odometerKm: 68000, createdAt: "2026-11-10T10:00:00Z" },
    ]);
    expect(sorted.map((r) => r.id)).toEqual([
      "newest",
      "same-high-new",
      "same-high-old",
      "same-low",
      "old",
    ]);
  });

  it("supports alternate sort modes: added_desc, odo_desc, and cost_desc", () => {
    const sample = [
      { id: "old-added-last", date: "2022-07-21", odometerKm: 15018, amount: 4000, createdAt: "2026-12-28T10:45:00Z" },
      { id: "recent-added-first", date: "2026-03-09", odometerKm: 62286, amount: 12000, createdAt: "2026-03-22T11:51:00Z" },
      { id: "mid-big-bill", date: "2024-04-22", odometerKm: 48603, amount: 25000, createdAt: "2026-12-28T10:30:00Z" },
      { id: "mid-tie-odo", date: "2026-03-09", odometerKm: 62286, amount: 12000, createdAt: "2026-03-22T11:52:00Z" },
      { id: "no-ts", date: "2023-08-17", odometerKm: 38421, amount: null, createdAt: null },
    ];

    expect(sortServiceRecords(sample).map((r) => r.id)).toEqual([
      "mid-tie-odo",
      "recent-added-first",
      "mid-big-bill",
      "no-ts",
      "old-added-last",
    ]);
    expect(sortServiceRecords(sample, "added_desc").map((r) => r.id)).toEqual([
      "old-added-last",
      "mid-big-bill",
      "mid-tie-odo",
      "recent-added-first",
      "no-ts",
    ]);
    expect(sortServiceRecords(sample, "odo_desc").map((r) => r.id)).toEqual([
      "mid-tie-odo",
      "recent-added-first",
      "mid-big-bill",
      "no-ts",
      "old-added-last",
    ]);
    expect(sortServiceRecords(sample, "cost_desc").map((r) => r.id)).toEqual([
      "mid-big-bill",
      "mid-tie-odo",
      "recent-added-first",
      "old-added-last",
      "no-ts",
    ]);
  });

  it("shows neutral Log last service state for older vehicles with no history and clamps manual slot km ticks", () => {
    const now = new Date("2026-12-29T10:00:00Z");

    // WagonR case: 16-year-old car, 42,462 km, no service records, legacy columns cleared
    const noHistory = buildServiceSchedule(
      {
        year: "2010",
        purchaseDate: "2010-07-17",
        odoKm: 42462,
        lastServiceKm: 0,
        lastServiceDate: null,
        serviceIntervalKm: 10000,
        serviceIntervalMonths: 12,
      },
      [],
      now,
    );
    expect(noHistory.needsPurchaseDate).toBe(false);
    expect(noHistory.needsLastService).toBe(true);
    expect(noHistory.overdueCount).toBe(0);
    expect(noHistory.progressPct).toBe(0);
    expect(noHistory.progressDriver).toBeNull();
    expect(noHistory.summary.tone).toBe("neutral");
    expect(noHistory.summary.label).toBe("Log last service");
    expect(noHistory.summary.shortLabel).toBe("Log service");
    expect(noHistory.summary.isOverdue).toBe(false);
    expect(noHistory.summary.targetKm).toBe(0);

    const syncedNoHistory = computeSyncedVehicleFields(
      {
        year: "2010",
        purchaseDate: "2010-07-17",
        odoKm: 42462,
        lastServiceKm: 0,
        lastServiceDate: null,
        serviceIntervalKm: 10000,
        serviceIntervalMonths: 12,
      },
      [],
      now,
    );
    expect(syncedNoHistory.nextServiceKm).toBe(10000);

    // Manually completing Service #15 (150k booklet slot) on a 42,462 km car
    // uses the slot's due date without jumping the km reminder to 160,000 km.
    const manualLowMileage = buildServiceSchedule(
      {
        year: "2010",
        purchaseDate: "2010-07-17",
        odoKm: 42462,
        lastServiceKm: 0,
        lastServiceDate: null,
        serviceIntervalKm: 10000,
        serviceIntervalMonths: 12,
        serviceScheduleOverrides: [{ id: "slot-15", completed: true }],
      },
      [],
      now,
    );
    expect(manualLowMileage.needsLastService).toBe(false);
    expect(manualLowMileage.summary.dueDate).toBe("2026-07-17");
    expect(manualLowMileage.summary.targetKm).toBe(52462);
    expect(manualLowMileage.summary.isOverdue).toBe(true);
    expect(manualLowMileage.progressDriver).toBe("time");

    // Brand-new vehicle at odoKm 0 ticking slot-1 still advances from slot targetKm
    const zeroOdoManual = buildServiceSchedule(
      {
        year: "2026",
        purchaseDate: "2026-01-15",
        odoKm: 0,
        lastServiceKm: 0,
        lastServiceDate: null,
        serviceIntervalKm: 10000,
        serviceIntervalMonths: 12,
        serviceScheduleOverrides: [{ id: "slot-1", completed: true }],
      },
      [],
      now,
    );
    expect(zeroOdoManual.summary.targetKm).toBe(20000);
  });
});
