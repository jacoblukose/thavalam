import {
  type User,
  type Vehicle,
  type InsertVehicle,
  type ServiceRecord,
  type InsertServiceRecord,
  type BuildNote,
  type VehicleDocument,
  type InsertVehicleDocument,
  type VehicleShare,
  type FuelLog,
  type InsertFuelLog,
  type Notification,
  type PushToken,
  type ServiceProvider,
  type InsertServiceProvider,
  type SharedBill,
  type ProviderRole,
  type ProviderMember,
  vehicles,
  serviceRecords,
  buildNotes,
  vehicleDocuments,
  vehicleShares,
  fuelLogs,
  users,
  notifications,
  authTokens,
  pushTokens,
  serviceProviders,
  sharedBills,
  providerMembers,
  normalizePlateKey,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, or, desc, inArray, gt, count, sql, isNull } from "drizzle-orm";

export type ProviderWithRole = ServiceProvider & { role: ProviderRole; isPrimaryOwner: boolean };
export type ProviderMemberView = ProviderMember & { name: string | null; picture: string | null };
import { generateAlias, generateAvatarColor } from "./alias";
import { sortServiceRecordsDesc } from "@shared/service-schedule";

export interface IStorage {
  // Vehicles
  getVehicles(userId: string): Promise<Vehicle[]>;
  getVehicle(id: string, userId: string): Promise<Vehicle | undefined>;
  createVehicle(userId: string, vehicle: InsertVehicle): Promise<Vehicle>;
  updateVehicle(id: string, userId: string, vehicle: Partial<InsertVehicle>): Promise<Vehicle | undefined>;
  deleteVehicle(id: string, userId: string): Promise<void>;

  // Service Records
  getServiceRecords(vehicleId: string): Promise<ServiceRecord[]>;
  createServiceRecord(record: InsertServiceRecord): Promise<ServiceRecord>;
  updateServiceRecord(id: string, vehicleId: string, updates: Partial<InsertServiceRecord>): Promise<ServiceRecord | undefined>;
  deleteServiceRecord(id: string, vehicleId: string): Promise<boolean>;

  // Build Notes
  getBuildNotes(vehicleId: string): Promise<BuildNote[]>;
  upsertBuildNotes(vehicleId: string, notes: Array<{ key: string; value: string; date?: string | null; cost?: number | null; notes?: string | null }>): Promise<BuildNote[]>;

  // Documents
  getDocuments(vehicleId: string): Promise<VehicleDocument[]>;
  getDocumentsByUser(userId: string): Promise<VehicleDocument[]>;
  createDocument(doc: InsertVehicleDocument): Promise<VehicleDocument>;
  updateDocument(id: string, vehicleId: string, updates: Partial<InsertVehicleDocument>): Promise<VehicleDocument | undefined>;
  deleteDocument(id: string): Promise<void>;

  // Fuel Logs
  getFuelLogs(vehicleId: string): Promise<FuelLog[]>;
  createFuelLog(log: InsertFuelLog): Promise<FuelLog>;
  updateFuelLog(id: string, vehicleId: string, updates: Partial<InsertFuelLog>): Promise<FuelLog | undefined>;
  deleteFuelLog(id: string, vehicleId: string): Promise<boolean>;

  // Sharing
  canAccessVehicle(vehicleId: string, userId: string): Promise<boolean>;
  isVehicleOwner(vehicleId: string, userId: string): Promise<boolean>;
  getShares(vehicleId: string): Promise<Array<VehicleShare & { email: string; name: string; picture: string | null }>>;
  shareVehicle(vehicleId: string, targetUserId: string): Promise<VehicleShare>;
  unshareVehicle(vehicleId: string, targetUserId: string): Promise<void>;
  findUserByEmail(email: string): Promise<{ id: string; email: string; name: string; picture: string | null } | undefined>;

  // Notifications
  getNotifications(userId: string): Promise<Notification[]>;
  createNotification(userId: string, type: string, title: string, message: string, metadata?: string): Promise<Notification>;
  markNotificationRead(id: string, userId: string): Promise<void>;
  markAllNotificationsRead(userId: string): Promise<void>;
  clearNotifications(userId: string): Promise<void>;

  // Mobile auth tokens
  createAuthToken(userId: string, tokenHash: string, expiresAt: Date, deviceName?: string | null): Promise<void>;
  getUserByAuthTokenHash(tokenHash: string): Promise<User | undefined>;
  revokeAuthToken(tokenHash: string): Promise<void>;
  revokeAllUserAuthTokens(userId: string): Promise<void>;

  // Push tokens
  upsertPushToken(userId: string, token: string, platform: string, deviceName?: string | null): Promise<PushToken>;
  deletePushToken(userId: string, token: string): Promise<void>;
  getPushTokensForUser(userId: string): Promise<PushToken[]>;

  // Mobile OAuth user upsert
  findOrCreateGoogleUser(input: { googleId: string; email: string; name: string; picture: string | null }): Promise<User>;
  findOrCreateAppleUser(input: { appleId: string; email: string | null; emailVerified: boolean; name: string | null }): Promise<User>;
  getUserSummary(userId: string): Promise<{ id: string; name: string; email: string; picture: string | null } | undefined>;

  // Public anonymous aggregate stats
  getPublicStats(): Promise<{ users: number; vehicles: number; entries: number }>;

  // Service Partners & Shareable Bills
  getServiceProviderByOwner(userId: string): Promise<ServiceProvider | undefined>;
  getServiceProvidersByUser(userId: string, email?: string | null): Promise<ProviderWithRole[]>;
  getProviderAccess(providerId: string, userId: string, email?: string | null): Promise<ProviderWithRole | undefined>;
  getServiceProviderById(id: string): Promise<ServiceProvider | undefined>;
  createServiceProvider(ownerUserId: string, input: InsertServiceProvider): Promise<ServiceProvider>;
  deleteServiceProvider(providerId: string): Promise<string[]>;
  getProviderMembers(providerId: string): Promise<ProviderMemberView[]>;
  getProviderMemberById(providerId: string, memberId: string): Promise<ProviderMember | undefined>;
  addProviderMember(
    providerId: string,
    email: string,
    role: ProviderRole,
    invitedByUserId: string,
  ): Promise<{ member: ProviderMemberView; targetUserId: string | null; alreadyExists: boolean }>;
  updateProviderMemberRole(providerId: string, memberId: string, role: ProviderRole): Promise<ProviderMember | undefined>;
  removeProviderMember(providerId: string, memberId: string): Promise<boolean>;
  getSharedBillsByProvider(providerId: string): Promise<SharedBill[]>;
  getSharedBillByIdForProvider(id: string, providerId: string): Promise<SharedBill | undefined>;
  getSharedBillByToken(claimToken: string): Promise<SharedBill | undefined>;
  getUnclaimedBillsByRegistrationKey(regKey: string): Promise<SharedBill[]>;
  getUnclaimedBillById(id: string): Promise<SharedBill | undefined>;
  createSharedBill(input: {
    providerId: string;
    claimToken: string;
    registrationNumber: string;
    registrationKey: string;
    vehicleModel: string;
    title: string;
    date: string;
    odometerKm: number;
    amount: number;
    items: string[];
    resetsInterval: boolean;
    invoiceNumber: string;
    nextVisitHook: string | null;
    notes: string | null;
    fileUrl: string | null;
    fileName: string | null;
  }): Promise<SharedBill>;
  markSharedBillClaimed(id: string, userId: string, vehicleId: string): Promise<SharedBill | undefined>;
  updateUnclaimedSharedBill(
    id: string,
    providerId: string,
    input: {
      registrationNumber: string;
      registrationKey: string;
      vehicleModel: string;
      title: string;
      date: string;
      odometerKm: number;
      amount: number;
      items: string[];
      resetsInterval: boolean;
      invoiceNumber: string;
      nextVisitHook: string | null;
      notes: string | null;
      fileUrl?: string | null;
      fileName?: string | null;
    },
  ): Promise<SharedBill | undefined>;
  deleteUnclaimedSharedBill(id: string, providerId: string): Promise<SharedBill | undefined>;
  findVehicleByRegistrationKey(userId: string, regKey: string): Promise<Vehicle | undefined>;

  // Account cleanup
  getOwnedDocumentFileUrls(userId: string): Promise<string[]>;
  deleteUserAccount(userId: string): Promise<void>;
}

export class DbStorage implements IStorage {
  async getVehicles(userId: string): Promise<Vehicle[]> {
    // Get IDs of vehicles shared with this user
    const shared = await db
      .select({ vehicleId: vehicleShares.vehicleId })
      .from(vehicleShares)
      .where(eq(vehicleShares.userId, userId));
    const sharedIds = shared.map((s) => s.vehicleId);

    if (sharedIds.length === 0) {
      return await db
        .select()
        .from(vehicles)
        .where(eq(vehicles.userId, userId))
        .orderBy(desc(vehicles.createdAt));
    }

    return await db
      .select()
      .from(vehicles)
      .where(or(eq(vehicles.userId, userId), inArray(vehicles.id, sharedIds)))
      .orderBy(desc(vehicles.createdAt));
  }

  async getVehicle(id: string, userId: string): Promise<Vehicle | undefined> {
    const [vehicle] = await db
      .select()
      .from(vehicles)
      .where(eq(vehicles.id, id));
    if (!vehicle) return undefined;
    if (vehicle.userId === userId) return vehicle;
    // Check if shared
    const [share] = await db
      .select()
      .from(vehicleShares)
      .where(and(eq(vehicleShares.vehicleId, id), eq(vehicleShares.userId, userId)));
    return share ? vehicle : undefined;
  }

  async createVehicle(userId: string, insertVehicle: InsertVehicle): Promise<Vehicle> {
    const [vehicle] = await db
      .insert(vehicles)
      .values({ ...insertVehicle, userId })
      .returning();
    return vehicle;
  }

  async updateVehicle(id: string, userId: string, updates: Partial<InsertVehicle>): Promise<Vehicle | undefined> {
    // Verify access (owner or shared)
    const canAccess = await this.canAccessVehicle(id, userId);
    if (!canAccess) return undefined;

    const [vehicle] = await db
      .update(vehicles)
      .set(updates)
      .where(eq(vehicles.id, id))
      .returning();
    return vehicle;
  }

  async deleteVehicle(id: string, userId: string): Promise<void> {
    await db
      .delete(vehicles)
      .where(and(eq(vehicles.id, id), eq(vehicles.userId, userId)));
  }

  async getServiceRecords(vehicleId: string): Promise<ServiceRecord[]> {
    const rows = await db
      .select()
      .from(serviceRecords)
      .where(eq(serviceRecords.vehicleId, vehicleId))
      .orderBy(desc(serviceRecords.createdAt));
    return sortServiceRecordsDesc(rows);
  }

  async createServiceRecord(record: InsertServiceRecord): Promise<ServiceRecord> {
    const [serviceRecord] = await db.insert(serviceRecords).values(record).returning();
    return serviceRecord;
  }

  async updateServiceRecord(id: string, vehicleId: string, updates: Partial<InsertServiceRecord>): Promise<ServiceRecord | undefined> {
    const [record] = await db
      .update(serviceRecords)
      .set(updates)
      .where(and(eq(serviceRecords.id, id), eq(serviceRecords.vehicleId, vehicleId)))
      .returning();
    return record;
  }

  async deleteServiceRecord(id: string, vehicleId: string): Promise<boolean> {
    const result = await db
      .delete(serviceRecords)
      .where(and(eq(serviceRecords.id, id), eq(serviceRecords.vehicleId, vehicleId)))
      .returning();
    return result.length > 0;
  }

  async getBuildNotes(vehicleId: string): Promise<BuildNote[]> {
    return await db.select().from(buildNotes).where(eq(buildNotes.vehicleId, vehicleId));
  }

  async upsertBuildNotes(
    vehicleId: string,
    notes: Array<{ key: string; value: string; date?: string | null; cost?: number | null; notes?: string | null }>,
  ): Promise<BuildNote[]> {
    await db.delete(buildNotes).where(eq(buildNotes.vehicleId, vehicleId));

    if (notes.length === 0) {
      return [];
    }

    const insertData = notes.map((note) => ({
      vehicleId,
      key: note.key,
      value: note.value,
      date: note.date ?? null,
      cost: note.cost ?? null,
      notes: note.notes ?? null,
    }));

    return await db.insert(buildNotes).values(insertData).returning();
  }
  async getDocuments(vehicleId: string): Promise<VehicleDocument[]> {
    return await db
      .select()
      .from(vehicleDocuments)
      .where(eq(vehicleDocuments.vehicleId, vehicleId))
      .orderBy(desc(vehicleDocuments.createdAt));
  }

  async getDocumentsByUser(userId: string): Promise<VehicleDocument[]> {
    const allVehicles = await this.getVehicles(userId);
    if (allVehicles.length === 0) return [];

    const allDocs: VehicleDocument[] = [];
    for (const v of allVehicles) {
      const docs = await db
        .select()
        .from(vehicleDocuments)
        .where(eq(vehicleDocuments.vehicleId, v.id));
      allDocs.push(...docs);
    }
    return allDocs;
  }

  async createDocument(doc: InsertVehicleDocument): Promise<VehicleDocument> {
    const [document] = await db.insert(vehicleDocuments).values(doc).returning();
    return document;
  }

  async updateDocument(
    id: string,
    vehicleId: string,
    updates: Partial<InsertVehicleDocument>,
  ): Promise<VehicleDocument | undefined> {
    const [document] = await db
      .update(vehicleDocuments)
      .set(updates)
      .where(and(eq(vehicleDocuments.id, id), eq(vehicleDocuments.vehicleId, vehicleId)))
      .returning();
    return document;
  }

  async deleteDocument(id: string): Promise<void> {
    await db.delete(vehicleDocuments).where(eq(vehicleDocuments.id, id));
  }

  async getFuelLogs(vehicleId: string): Promise<FuelLog[]> {
    return await db
      .select()
      .from(fuelLogs)
      .where(eq(fuelLogs.vehicleId, vehicleId))
      .orderBy(desc(fuelLogs.createdAt));
  }

  async createFuelLog(log: InsertFuelLog): Promise<FuelLog> {
    const [fuelLog] = await db.insert(fuelLogs).values(log).returning();
    return fuelLog;
  }

  async updateFuelLog(id: string, vehicleId: string, updates: Partial<InsertFuelLog>): Promise<FuelLog | undefined> {
    const [log] = await db
      .update(fuelLogs)
      .set(updates)
      .where(and(eq(fuelLogs.id, id), eq(fuelLogs.vehicleId, vehicleId)))
      .returning();
    return log;
  }

  async deleteFuelLog(id: string, vehicleId: string): Promise<boolean> {
    const result = await db
      .delete(fuelLogs)
      .where(and(eq(fuelLogs.id, id), eq(fuelLogs.vehicleId, vehicleId)))
      .returning();
    return result.length > 0;
  }

  async canAccessVehicle(vehicleId: string, userId: string): Promise<boolean> {
    const v = await this.getVehicle(vehicleId, userId);
    return !!v;
  }

  async isVehicleOwner(vehicleId: string, userId: string): Promise<boolean> {
    const [vehicle] = await db
      .select()
      .from(vehicles)
      .where(and(eq(vehicles.id, vehicleId), eq(vehicles.userId, userId)));
    return !!vehicle;
  }

  async getShares(vehicleId: string): Promise<Array<VehicleShare & { email: string; name: string; picture: string | null }>> {
    const shares = await db
      .select()
      .from(vehicleShares)
      .where(eq(vehicleShares.vehicleId, vehicleId));

    const result = [];
    for (const share of shares) {
      const [user] = await db.select().from(users).where(eq(users.id, share.userId));
      if (user) {
        result.push({ ...share, email: user.email, name: user.name, picture: user.picture });
      }
    }
    return result;
  }

  async shareVehicle(vehicleId: string, targetUserId: string): Promise<VehicleShare> {
    // Check if already shared
    const [existing] = await db
      .select()
      .from(vehicleShares)
      .where(and(eq(vehicleShares.vehicleId, vehicleId), eq(vehicleShares.userId, targetUserId)));
    if (existing) return existing;

    const [share] = await db.insert(vehicleShares).values({ vehicleId, userId: targetUserId }).returning();
    return share;
  }

  async unshareVehicle(vehicleId: string, targetUserId: string): Promise<void> {
    await db
      .delete(vehicleShares)
      .where(and(eq(vehicleShares.vehicleId, vehicleId), eq(vehicleShares.userId, targetUserId)));
  }

  async findUserByEmail(email: string): Promise<{ id: string; email: string; name: string; picture: string | null } | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    if (!user) return undefined;
    return { id: user.id, email: user.email, name: user.name, picture: user.picture };
  }

  async getNotifications(userId: string): Promise<Notification[]> {
    return db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt));
  }

  async createNotification(userId: string, type: string, title: string, message: string, metadata?: string): Promise<Notification> {
    const [notif] = await db.insert(notifications).values({ userId, type, title, message, metadata: metadata ?? null }).returning();
    return notif;
  }

  async markNotificationRead(id: string, userId: string): Promise<void> {
    await db.update(notifications).set({ read: true }).where(and(eq(notifications.id, id), eq(notifications.userId, userId)));
  }

  async markAllNotificationsRead(userId: string): Promise<void> {
    await db.update(notifications).set({ read: true }).where(eq(notifications.userId, userId));
  }

  async clearNotifications(userId: string): Promise<void> {
    await db.delete(notifications).where(eq(notifications.userId, userId));
  }

  async createAuthToken(userId: string, tokenHash: string, expiresAt: Date, deviceName?: string | null): Promise<void> {
    await db.insert(authTokens).values({
      userId,
      tokenHash,
      expiresAt,
      deviceName: deviceName ?? null,
    });
  }

  async getUserByAuthTokenHash(tokenHash: string): Promise<User | undefined> {
    const now = new Date();
    const [row] = await db
      .select({ user: users, tokenId: authTokens.id })
      .from(authTokens)
      .innerJoin(users, eq(authTokens.userId, users.id))
      .where(and(eq(authTokens.tokenHash, tokenHash), gt(authTokens.expiresAt, now)));

    if (!row) return undefined;

    await db
      .update(authTokens)
      .set({ lastUsedAt: now })
      .where(eq(authTokens.id, row.tokenId));

    return row.user;
  }

  async revokeAuthToken(tokenHash: string): Promise<void> {
    await db.delete(authTokens).where(eq(authTokens.tokenHash, tokenHash));
  }

  async revokeAllUserAuthTokens(userId: string): Promise<void> {
    await db.delete(authTokens).where(eq(authTokens.userId, userId));
  }

  async upsertPushToken(userId: string, token: string, platform: string, deviceName?: string | null): Promise<PushToken> {
    const [existing] = await db
      .select()
      .from(pushTokens)
      .where(eq(pushTokens.token, token));

    if (existing) {
      const [updated] = await db
        .update(pushTokens)
        .set({
          userId,
          platform,
          deviceName: deviceName ?? existing.deviceName,
        })
        .where(eq(pushTokens.id, existing.id))
        .returning();
      return updated;
    }

    const [created] = await db
      .insert(pushTokens)
      .values({ userId, token, platform, deviceName: deviceName ?? null })
      .returning();
    return created;
  }

  async deletePushToken(userId: string, token: string): Promise<void> {
    await db
      .delete(pushTokens)
      .where(and(eq(pushTokens.userId, userId), eq(pushTokens.token, token)));
  }

  async getPushTokensForUser(userId: string): Promise<PushToken[]> {
    return db.select().from(pushTokens).where(eq(pushTokens.userId, userId));
  }

  async findOrCreateGoogleUser(input: {
    googleId: string;
    email: string;
    name: string;
    picture: string | null;
  }): Promise<User> {
    let [user] = await db
      .select()
      .from(users)
      .where(eq(users.googleId, input.googleId));

    if (!user) {
      const [byEmail] = await db
        .select()
        .from(users)
        .where(eq(users.email, input.email));

      if (byEmail) {
        const updates: Partial<typeof users.$inferInsert> = {
          googleId: input.googleId,
          name: input.name || byEmail.name,
        };
        if (input.picture) updates.picture = input.picture;
        if (!byEmail.alias) updates.alias = generateAlias();
        if (!byEmail.avatarColor) updates.avatarColor = generateAvatarColor();

        [user] = await db
          .update(users)
          .set(updates)
          .where(eq(users.id, byEmail.id))
          .returning();
        return user;
      }

      [user] = await db
        .insert(users)
        .values({
          googleId: input.googleId,
          email: input.email,
          name: input.name,
          picture: input.picture,
          alias: generateAlias(),
          avatarColor: generateAvatarColor(),
        })
        .returning();
      return user;
    }

    const updates: Partial<typeof users.$inferInsert> = {
      email: input.email,
      name: input.name,
    };
    if (input.picture) updates.picture = input.picture;
    if (!user.alias) updates.alias = generateAlias();
    if (!user.avatarColor) updates.avatarColor = generateAvatarColor();

    [user] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, user.id))
      .returning();
    return user;
  }

  async findOrCreateAppleUser(input: {
    appleId: string;
    email: string | null;
    emailVerified: boolean;
    name: string | null;
  }): Promise<User> {
    let [user] = await db
      .select()
      .from(users)
      .where(eq(users.appleId, input.appleId));

    if (user) {
      const updates: Partial<typeof users.$inferInsert> = {};
      if (!user.alias) updates.alias = generateAlias();
      if (!user.avatarColor) updates.avatarColor = generateAvatarColor();
      if (input.email && input.emailVerified && user.email.endsWith("@privaterelay.local")) {
        updates.email = input.email;
      }
      if (input.name && user.name === "Garage Member") {
        updates.name = input.name;
      }
      if (Object.keys(updates).length > 0) {
        [user] = await db
          .update(users)
          .set(updates)
          .where(eq(users.id, user.id))
          .returning();
      }
      return user;
    }

    // Link to an existing account only when Apple vouches for the email.
    if (input.email && input.emailVerified) {
      const [byEmail] = await db
        .select()
        .from(users)
        .where(eq(users.email, input.email));

      if (byEmail) {
        const updates: Partial<typeof users.$inferInsert> = {
          appleId: input.appleId,
        };
        if (!byEmail.alias) updates.alias = generateAlias();
        if (!byEmail.avatarColor) updates.avatarColor = generateAvatarColor();

        [user] = await db
          .update(users)
          .set(updates)
          .where(eq(users.id, byEmail.id))
          .returning();
        return user;
      }
    }

    [user] = await db
      .insert(users)
      .values({
        appleId: input.appleId,
        googleId: null,
        email: input.email || `${input.appleId}@privaterelay.local`,
        name: input.name || "Garage Member",
        picture: null,
        alias: generateAlias(),
        avatarColor: generateAvatarColor(),
      })
      .returning();
    return user;
  }

  async getOwnedDocumentFileUrls(userId: string): Promise<string[]> {
    const ownedVehicles = await db
      .select({ id: vehicles.id })
      .from(vehicles)
      .where(eq(vehicles.userId, userId));
    const vehicleIds = ownedVehicles.map((v) => v.id);
    if (vehicleIds.length === 0) return [];

    const docs = await db
      .select({ fileUrl: vehicleDocuments.fileUrl })
      .from(vehicleDocuments)
      .where(inArray(vehicleDocuments.vehicleId, vehicleIds));
    const bills = await db
      .select({ fileUrl: serviceRecords.fileUrl })
      .from(serviceRecords)
      .where(inArray(serviceRecords.vehicleId, vehicleIds));

    return [...docs, ...bills]
      .map((d) => d.fileUrl)
      .filter((u): u is string => typeof u === "string" && u.length > 0);
  }

  async getUserDataExport(userId: string) {
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    if (!user) return null;

    const ownedVehicles = await db.select().from(vehicles).where(eq(vehicles.userId, userId));
    const vehicleIds = ownedVehicles.map((v) => v.id);

    const allServiceRecords = vehicleIds.length > 0
      ? await db.select().from(serviceRecords).where(inArray(serviceRecords.vehicleId, vehicleIds))
      : [];
    const allBuildNotes = vehicleIds.length > 0
      ? await db.select().from(buildNotes).where(inArray(buildNotes.vehicleId, vehicleIds))
      : [];
    const allDocuments = vehicleIds.length > 0
      ? await db.select().from(vehicleDocuments).where(inArray(vehicleDocuments.vehicleId, vehicleIds))
      : [];
    const allFuelLogs = vehicleIds.length > 0
      ? await db.select().from(fuelLogs).where(inArray(fuelLogs.vehicleId, vehicleIds))
      : [];
    const allShares = vehicleIds.length > 0
      ? await db.select().from(vehicleShares).where(inArray(vehicleShares.vehicleId, vehicleIds))
      : [];
    const allNotifications = await db.select().from(notifications).where(eq(notifications.userId, userId));

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        alias: user.alias,
        avatarColor: user.avatarColor,
        currency: user.currency,
        timezone: user.timezone,
        createdAt: user.createdAt,
      },
      vehicles: ownedVehicles,
      serviceRecords: allServiceRecords,
      buildNotes: allBuildNotes,
      documents: allDocuments,
      fuelLogs: allFuelLogs,
      vehicleShares: allShares,
      notifications: allNotifications,
      exportedAt: new Date().toISOString(),
    };
  }

  async getPublicStats(): Promise<{ users: number; vehicles: number; entries: number }> {
    const [userRows, vehicleRows, serviceRows, fuelRows, docRows] = await Promise.all([
      db.select({ value: count() }).from(users),
      db.select({ value: count() }).from(vehicles),
      db.select({ value: count() }).from(serviceRecords),
      db.select({ value: count() }).from(fuelLogs),
      db.select({ value: count() }).from(vehicleDocuments),
    ]);
    return {
      users: Number(userRows[0]?.value ?? 0),
      vehicles: Number(vehicleRows[0]?.value ?? 0),
      entries:
        Number(serviceRows[0]?.value ?? 0) +
        Number(fuelRows[0]?.value ?? 0) +
        Number(docRows[0]?.value ?? 0),
    };
  }

  async getUserSummary(userId: string): Promise<{ id: string; name: string; email: string; picture: string | null } | undefined> {
    const [row] = await db
      .select({ id: users.id, name: users.name, email: users.email, picture: users.picture })
      .from(users)
      .where(eq(users.id, userId));
    return row;
  }

  async getServiceProviderByOwner(userId: string): Promise<ServiceProvider | undefined> {
    const [row] = await db
      .select()
      .from(serviceProviders)
      .where(eq(serviceProviders.ownerUserId, userId));
    return row;
  }

  async getServiceProvidersByUser(userId: string, email?: string | null): Promise<ProviderWithRole[]> {
    const normalizedEmail = email?.trim().toLowerCase() || "";

    // Attach userId to any pending email-based invites once that user signs in.
    if (normalizedEmail) {
      await db
        .update(providerMembers)
        .set({ userId })
        .where(
          and(
            eq(providerMembers.email, normalizedEmail),
            isNull(providerMembers.userId),
          ),
        );
    }

    const owned = await db
      .select()
      .from(serviceProviders)
      .where(eq(serviceProviders.ownerUserId, userId))
      .orderBy(desc(serviceProviders.createdAt));

    const memberships = await db
      .select()
      .from(providerMembers)
      .where(
        normalizedEmail
          ? or(eq(providerMembers.userId, userId), eq(providerMembers.email, normalizedEmail))
          : eq(providerMembers.userId, userId),
      );

    const byId = new Map<string, ProviderWithRole>();
    for (const p of owned) {
      byId.set(p.id, { ...p, role: "owner", isPrimaryOwner: true });
    }

    const sharedIds = memberships
      .map((m) => m.providerId)
      .filter((id) => !byId.has(id));

    if (sharedIds.length > 0) {
      const sharedProviders = await db
        .select()
        .from(serviceProviders)
        .where(inArray(serviceProviders.id, sharedIds))
        .orderBy(desc(serviceProviders.createdAt));

      const roleByProviderId = new Map<string, ProviderRole>();
      for (const m of memberships) {
        const r = (m.role === "owner" || m.role === "manager" || m.role === "advisor")
          ? m.role
          : "advisor";
        roleByProviderId.set(m.providerId, r);
      }

      for (const p of sharedProviders) {
        byId.set(p.id, {
          ...p,
          role: roleByProviderId.get(p.id) ?? "advisor",
          isPrimaryOwner: p.ownerUserId === userId,
        });
      }
    }

    return Array.from(byId.values());
  }

  async getProviderAccess(
    providerId: string,
    userId: string,
    email?: string | null,
  ): Promise<ProviderWithRole | undefined> {
    const provider = await this.getServiceProviderById(providerId);
    if (!provider) return undefined;
    if (provider.ownerUserId === userId) {
      return { ...provider, role: "owner", isPrimaryOwner: true };
    }
    const normalizedEmail = email?.trim().toLowerCase() || "";
    const [member] = await db
      .select()
      .from(providerMembers)
      .where(
        and(
          eq(providerMembers.providerId, providerId),
          normalizedEmail
            ? or(eq(providerMembers.userId, userId), eq(providerMembers.email, normalizedEmail))
            : eq(providerMembers.userId, userId),
        ),
      );
    if (!member) return undefined;
    const role: ProviderRole =
      member.role === "owner" || member.role === "manager" || member.role === "advisor"
        ? member.role
        : "advisor";
    return { ...provider, role, isPrimaryOwner: false };
  }

  async getServiceProviderById(id: string): Promise<ServiceProvider | undefined> {
    const [row] = await db
      .select()
      .from(serviceProviders)
      .where(eq(serviceProviders.id, id));
    return row;
  }

  async createServiceProvider(ownerUserId: string, input: InsertServiceProvider): Promise<ServiceProvider> {
    const [row] = await db
      .insert(serviceProviders)
      .values({
        ownerUserId,
        name: input.name,
        category: input.category,
        city: input.city,
        gstin: input.gstin ?? null,
        contactEmail: input.contactEmail ?? null,
        whatsappNumber: input.whatsappNumber ?? null,
        verified: false,
        status: "active",
      })
      .returning();
    return row;
  }

  async deleteServiceProvider(providerId: string): Promise<string[]> {
    const bills = await db
      .select({ fileUrl: sharedBills.fileUrl })
      .from(sharedBills)
      .where(eq(sharedBills.providerId, providerId));
    const fileUrls = bills.map((b) => b.fileUrl).filter((u): u is string => Boolean(u));

    await db.delete(providerMembers).where(eq(providerMembers.providerId, providerId));
    await db.delete(sharedBills).where(eq(sharedBills.providerId, providerId));
    await db.delete(serviceProviders).where(eq(serviceProviders.id, providerId));
    return fileUrls;
  }

  async getProviderMembers(providerId: string): Promise<ProviderMemberView[]> {
    const rows = await db
      .select({
        member: providerMembers,
        name: users.name,
        picture: users.picture,
      })
      .from(providerMembers)
      .leftJoin(users, eq(providerMembers.userId, users.id))
      .where(eq(providerMembers.providerId, providerId))
      .orderBy(desc(providerMembers.createdAt));

    return rows.map((r) => ({
      ...r.member,
      name: r.name ?? null,
      picture: r.picture ?? null,
    }));
  }

  async getProviderMemberById(providerId: string, memberId: string): Promise<ProviderMember | undefined> {
    const [row] = await db
      .select()
      .from(providerMembers)
      .where(and(eq(providerMembers.providerId, providerId), eq(providerMembers.id, memberId)));
    return row;
  }

  async addProviderMember(
    providerId: string,
    email: string,
    role: ProviderRole,
    invitedByUserId: string,
  ): Promise<{ member: ProviderMemberView; targetUserId: string | null; alreadyExists: boolean }> {
    const normalizedEmail = email.trim().toLowerCase();
    const [existing] = await db
      .select()
      .from(providerMembers)
      .where(and(eq(providerMembers.providerId, providerId), eq(providerMembers.email, normalizedEmail)));

    const [matchedUser] = await db
      .select({ id: users.id, name: users.name, picture: users.picture })
      .from(users)
      .where(sql`lower(${users.email}) = ${normalizedEmail}`);

    if (existing) {
      return {
        member: { ...existing, name: matchedUser?.name ?? null, picture: matchedUser?.picture ?? null },
        targetUserId: matchedUser?.id ?? existing.userId ?? null,
        alreadyExists: true,
      };
    }

    const [created] = await db
      .insert(providerMembers)
      .values({
        providerId,
        userId: matchedUser?.id ?? null,
        email: normalizedEmail,
        role,
        invitedByUserId,
      })
      .returning();

    return {
      member: { ...created, name: matchedUser?.name ?? null, picture: matchedUser?.picture ?? null },
      targetUserId: matchedUser?.id ?? null,
      alreadyExists: false,
    };
  }

  async updateProviderMemberRole(
    providerId: string,
    memberId: string,
    role: ProviderRole,
  ): Promise<ProviderMember | undefined> {
    const [row] = await db
      .update(providerMembers)
      .set({ role })
      .where(and(eq(providerMembers.providerId, providerId), eq(providerMembers.id, memberId)))
      .returning();
    return row;
  }

  async removeProviderMember(providerId: string, memberId: string): Promise<boolean> {
    const deleted = await db
      .delete(providerMembers)
      .where(and(eq(providerMembers.providerId, providerId), eq(providerMembers.id, memberId)))
      .returning({ id: providerMembers.id });
    return deleted.length > 0;
  }

  async getSharedBillsByProvider(providerId: string): Promise<SharedBill[]> {
    return db
      .select()
      .from(sharedBills)
      .where(eq(sharedBills.providerId, providerId))
      .orderBy(desc(sharedBills.createdAt));
  }

  async getSharedBillByIdForProvider(id: string, providerId: string): Promise<SharedBill | undefined> {
    const [row] = await db
      .select()
      .from(sharedBills)
      .where(and(eq(sharedBills.id, id), eq(sharedBills.providerId, providerId)));
    return row;
  }

  async getSharedBillByToken(claimToken: string): Promise<SharedBill | undefined> {
    const [row] = await db
      .select()
      .from(sharedBills)
      .where(eq(sharedBills.claimToken, claimToken));
    return row;
  }

  async getUnclaimedBillsByRegistrationKey(regKey: string): Promise<SharedBill[]> {
    const normalized = normalizePlateKey(regKey);
    if (!normalized) return [];
    return db
      .select()
      .from(sharedBills)
      .where(
        and(
          eq(sharedBills.registrationKey, normalized),
          eq(sharedBills.claimStatus, "unclaimed"),
        ),
      )
      .orderBy(desc(sharedBills.createdAt));
  }

  async getUnclaimedBillById(id: string): Promise<SharedBill | undefined> {
    const [row] = await db
      .select()
      .from(sharedBills)
      .where(and(eq(sharedBills.id, id), eq(sharedBills.claimStatus, "unclaimed")));
    return row;
  }

  async createSharedBill(input: {
    providerId: string;
    claimToken: string;
    registrationNumber: string;
    registrationKey: string;
    vehicleModel: string;
    title: string;
    date: string;
    odometerKm: number;
    amount: number;
    items: string[];
    resetsInterval: boolean;
    invoiceNumber: string;
    nextVisitHook: string | null;
    notes: string | null;
    fileUrl: string | null;
    fileName: string | null;
  }): Promise<SharedBill> {
    const [row] = await db.insert(sharedBills).values(input).returning();
    return row;
  }

  async markSharedBillClaimed(id: string, userId: string, vehicleId: string): Promise<SharedBill | undefined> {
    const [row] = await db
      .update(sharedBills)
      .set({
        claimStatus: "claimed",
        claimedByUserId: userId,
        claimedVehicleId: vehicleId,
        claimedAt: new Date(),
      })
      .where(and(eq(sharedBills.id, id), eq(sharedBills.claimStatus, "unclaimed")))
      .returning();
    return row;
  }

  async updateUnclaimedSharedBill(
    id: string,
    providerId: string,
    input: {
      registrationNumber: string;
      registrationKey: string;
      vehicleModel: string;
      title: string;
      date: string;
      odometerKm: number;
      amount: number;
      items: string[];
      resetsInterval: boolean;
      invoiceNumber: string;
      nextVisitHook: string | null;
      notes: string | null;
      fileUrl?: string | null;
      fileName?: string | null;
    },
  ): Promise<SharedBill | undefined> {
    const [row] = await db
      .update(sharedBills)
      .set(input)
      .where(
        and(
          eq(sharedBills.id, id),
          eq(sharedBills.providerId, providerId),
          eq(sharedBills.claimStatus, "unclaimed"),
        ),
      )
      .returning();
    return row;
  }

  async deleteUnclaimedSharedBill(id: string, providerId: string): Promise<SharedBill | undefined> {
    const [row] = await db
      .delete(sharedBills)
      .where(
        and(
          eq(sharedBills.id, id),
          eq(sharedBills.providerId, providerId),
          eq(sharedBills.claimStatus, "unclaimed"),
        ),
      )
      .returning();
    return row;
  }

  async findVehicleByRegistrationKey(userId: string, regKey: string): Promise<Vehicle | undefined> {
    const normalized = normalizePlateKey(regKey);
    if (!normalized) return undefined;
    const [row] = await db
      .select()
      .from(vehicles)
      .where(and(eq(vehicles.userId, userId), eq(vehicles.registrationKey, normalized)));
    return row;
  }

  async deleteUserAccount(userId: string): Promise<void> {
    const ownedVehicles = await db.select({ id: vehicles.id }).from(vehicles).where(eq(vehicles.userId, userId));
    const vehicleIds = ownedVehicles.map((v) => v.id);

    if (vehicleIds.length > 0) {
      await db.delete(serviceRecords).where(inArray(serviceRecords.vehicleId, vehicleIds));
      await db.delete(buildNotes).where(inArray(buildNotes.vehicleId, vehicleIds));
      await db.delete(vehicleDocuments).where(inArray(vehicleDocuments.vehicleId, vehicleIds));
      await db.delete(fuelLogs).where(inArray(fuelLogs.vehicleId, vehicleIds));
      await db.delete(vehicleShares).where(inArray(vehicleShares.vehicleId, vehicleIds));
    }

    // Remove shares where this user was a shared-to user
    await db.delete(vehicleShares).where(eq(vehicleShares.userId, userId));
    await db.delete(providerMembers).where(eq(providerMembers.userId, userId));
    await db.delete(notifications).where(eq(notifications.userId, userId));
    await db.delete(pushTokens).where(eq(pushTokens.userId, userId));
    await db.delete(authTokens).where(eq(authTokens.userId, userId));
    await db.delete(vehicles).where(eq(vehicles.userId, userId));
    await db.delete(users).where(eq(users.id, userId));
  }
}

export const storage = new DbStorage();
