import { File as ExpoFile } from "expo-file-system";
import { apiJson, apiRequest, apiVoid } from "./client";
import type {
  AuthUser,
  BuildNote,
  BuildNoteInput,
  DocumentType,
  FuelLog,
  InsertFuelLogInput,
  InsertServiceRecordInput,
  InsertVehicleInput,
  MobileAuthResponse,
  Notification,
  ParseCategory,
  ParseEntryResult,
  PushTokenInput,
  ServiceRecord,
  ShareInfo,
  SignedDocumentUrl,
  UploadFileAsset,
  Vehicle,
  VehicleDocument,
} from "./types";

const JSON_HEADERS = { "Content-Type": "application/json" };

/**
 * Expo SDK 58's WinterCG fetch rejects legacy `{ uri, name, type }` FormData parts
 * and expects either a Blob or an object implementing `{ name, type, bytes() }`.
 */
function toFormDataFile(file: UploadFileAsset): Blob {
  const expoFile = new ExpoFile(file.uri);
  return {
    name: file.name,
    type: file.mimeType,
    bytes: () => expoFile.bytes(),
  } as unknown as Blob;
}

// Auth
export function mobileGoogleSignIn(idToken: string, deviceName?: string): Promise<MobileAuthResponse> {
  return apiJson<MobileAuthResponse>("/auth/mobile/google", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ idToken, deviceName }),
    skipAuth: true,
    skipUnauthorizedHandler: true,
  });
}

export function mobileAppleSignIn(payload: {
  identityToken: string;
  fullName?: string | { givenName?: string | null; familyName?: string | null } | null;
  email?: string | null;
  deviceName?: string;
}): Promise<MobileAuthResponse> {
  return apiJson<MobileAuthResponse>("/auth/mobile/apple", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
    skipAuth: true,
    skipUnauthorizedHandler: true,
  });
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  const res = await apiRequest("/auth/me", { skipUnauthorizedHandler: true });
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(`Failed to fetch user (${res.status})`);
  return res.json() as Promise<AuthUser>;
}

export function updateProfile(updates: { currency?: string; timezone?: string }): Promise<AuthUser> {
  return apiJson<AuthUser>("/auth/profile", {
    method: "PATCH",
    headers: JSON_HEADERS,
    body: JSON.stringify(updates),
  });
}

export async function fetchUserDataExportText(): Promise<string> {
  const res = await apiRequest("/auth/data-export");
  if (!res.ok) throw new Error(`Failed to export data (${res.status})`);
  return res.text();
}

export function logout(): Promise<void> {
  return apiVoid("/auth/logout", { method: "POST", skipUnauthorizedHandler: true });
}

export function deleteAccount(): Promise<void> {
  return apiVoid("/auth/account", { method: "DELETE" });
}

// Vehicles
export function fetchVehicles(): Promise<Vehicle[]> {
  return apiJson<Vehicle[]>("/vehicles");
}

export function fetchVehicle(id: string): Promise<Vehicle> {
  return apiJson<Vehicle>(`/vehicles/${id}`);
}

export function createVehicle(vehicle: InsertVehicleInput): Promise<Vehicle> {
  return apiJson<Vehicle>("/vehicles", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(vehicle),
  });
}

export function updateVehicle(id: string, updates: Partial<InsertVehicleInput>): Promise<Vehicle> {
  return apiJson<Vehicle>(`/vehicles/${id}`, {
    method: "PATCH",
    headers: JSON_HEADERS,
    body: JSON.stringify(updates),
  });
}

export function deleteVehicle(id: string): Promise<void> {
  return apiVoid(`/vehicles/${id}`, { method: "DELETE" });
}

// Service Records
export function fetchServiceRecords(vehicleId: string): Promise<ServiceRecord[]> {
  return apiJson<ServiceRecord[]>(`/vehicles/${vehicleId}/services`);
}

function buildServiceFormData(record: Partial<InsertServiceRecordInput>): FormData {
  const formData = new FormData();
  if (record.title !== undefined) formData.append("title", record.title);
  if (record.date !== undefined) formData.append("date", record.date);
  if (record.odometerKm !== undefined) formData.append("odometerKm", String(record.odometerKm));
  if (record.amount !== undefined) formData.append("amount", String(record.amount));
  if (record.workshop !== undefined) formData.append("workshop", record.workshop);
  if (record.items !== undefined) formData.append("items", JSON.stringify(record.items));
  if (record.resetsInterval !== undefined) formData.append("resetsInterval", String(record.resetsInterval));
  if (record.removeFile) formData.append("removeFile", "true");
  if (record.file) formData.append("file", toFormDataFile(record.file));
  return formData;
}

export async function fetchServiceRecordFileBytes(
  vehicleId: string,
  serviceId: string,
): Promise<{ bytes: Uint8Array; mimeType: string }> {
  const res = await apiRequest(`/vehicles/${vehicleId}/services/${serviceId}/file`);
  if (!res.ok) throw new Error(`Failed to load service bill (${res.status})`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  const mimeType =
    res.headers.get("content-type")?.split(";")[0]?.trim() || "application/octet-stream";
  return { bytes, mimeType };
}

export function createServiceRecord(vehicleId: string, record: InsertServiceRecordInput): Promise<ServiceRecord> {
  if (record.file) {
    return apiJson<ServiceRecord>(`/vehicles/${vehicleId}/services`, {
      method: "POST",
      body: buildServiceFormData(record),
    });
  }
  return apiJson<ServiceRecord>(`/vehicles/${vehicleId}/services`, {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(record),
  });
}

export function updateServiceRecord(
  vehicleId: string,
  serviceId: string,
  updates: Partial<InsertServiceRecordInput>,
): Promise<ServiceRecord> {
  if (updates.file || updates.removeFile) {
    return apiJson<ServiceRecord>(`/vehicles/${vehicleId}/services/${serviceId}`, {
      method: "PATCH",
      body: buildServiceFormData(updates),
    });
  }
  return apiJson<ServiceRecord>(`/vehicles/${vehicleId}/services/${serviceId}`, {
    method: "PATCH",
    headers: JSON_HEADERS,
    body: JSON.stringify(updates),
  });
}

export function deleteServiceRecord(vehicleId: string, serviceId: string): Promise<void> {
  return apiVoid(`/vehicles/${vehicleId}/services/${serviceId}`, { method: "DELETE" });
}

// Build Notes
export function fetchBuildNotes(vehicleId: string): Promise<BuildNote[]> {
  return apiJson<BuildNote[]>(`/vehicles/${vehicleId}/notes`);
}

export function upsertBuildNotes(vehicleId: string, notes: BuildNoteInput[]): Promise<BuildNote[]> {
  return apiJson<BuildNote[]>(`/vehicles/${vehicleId}/notes`, {
    method: "PUT",
    headers: JSON_HEADERS,
    body: JSON.stringify(notes),
  });
}

// Documents
export function fetchDocuments(vehicleId: string): Promise<VehicleDocument[]> {
  return apiJson<VehicleDocument[]>(`/vehicles/${vehicleId}/documents`);
}

export function fetchAllDocuments(): Promise<VehicleDocument[]> {
  return apiJson<VehicleDocument[]>("/documents");
}

export function fetchDocumentSignedUrl(vehicleId: string, docId: string): Promise<SignedDocumentUrl> {
  return apiJson<SignedDocumentUrl>(`/vehicles/${vehicleId}/documents/${docId}/url`);
}

export async function fetchDocumentFileBytes(
  vehicleId: string,
  docId: string,
): Promise<{ bytes: Uint8Array; mimeType: string }> {
  const res = await apiRequest(`/vehicles/${vehicleId}/documents/${docId}/file`);
  if (!res.ok) throw new Error(`Failed to load document (${res.status})`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  const mimeType =
    res.headers.get("content-type")?.split(";")[0]?.trim() || "application/octet-stream";
  return { bytes, mimeType };
}

export function createDocument(
  vehicleId: string,
  data: {
    type: DocumentType;
    label?: string;
    expiryDate: string;
    notes?: string;
    file?: UploadFileAsset;
  },
): Promise<VehicleDocument> {
  const formData = new FormData();
  formData.append("type", data.type);
  formData.append("expiryDate", data.expiryDate);
  if (data.label) formData.append("label", data.label);
  if (data.notes) formData.append("notes", data.notes);
  if (data.file) {
    formData.append("file", toFormDataFile(data.file));
  }

  return apiJson<VehicleDocument>(`/vehicles/${vehicleId}/documents`, {
    method: "POST",
    body: formData,
  });
}

export function updateDocument(
  vehicleId: string,
  docId: string,
  data: {
    type?: DocumentType;
    label?: string;
    expiryDate?: string;
    notes?: string;
    file?: UploadFileAsset;
    removeFile?: boolean;
  },
): Promise<VehicleDocument> {
  const formData = new FormData();
  if (data.type !== undefined) formData.append("type", data.type);
  if (data.label !== undefined) formData.append("label", data.label);
  if (data.expiryDate !== undefined) formData.append("expiryDate", data.expiryDate);
  if (data.notes !== undefined) formData.append("notes", data.notes);
  if (data.removeFile) formData.append("removeFile", "true");
  if (data.file) {
    formData.append("file", toFormDataFile(data.file));
  }

  return apiJson<VehicleDocument>(`/vehicles/${vehicleId}/documents/${docId}`, {
    method: "PATCH",
    body: formData,
  });
}

export function deleteDocument(vehicleId: string, docId: string): Promise<void> {
  return apiVoid(`/vehicles/${vehicleId}/documents/${docId}`, { method: "DELETE" });
}

// Sharing
export async function fetchShares(vehicleId: string): Promise<ShareInfo[]> {
  const res = await apiRequest(`/vehicles/${vehicleId}/shares`);
  if (res.status === 403) return [];
  if (!res.ok) throw new Error(`Failed to fetch shares (${res.status})`);
  return res.json() as Promise<ShareInfo[]>;
}

export function shareVehicle(vehicleId: string, email: string): Promise<ShareInfo> {
  return apiJson<ShareInfo>(`/vehicles/${vehicleId}/shares`, {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ email }),
  });
}

export function unshareVehicle(vehicleId: string, userId: string): Promise<void> {
  return apiVoid(`/vehicles/${vehicleId}/shares/${userId}`, { method: "DELETE" });
}

// Fuel Logs
export function fetchFuelLogs(vehicleId: string): Promise<FuelLog[]> {
  return apiJson<FuelLog[]>(`/vehicles/${vehicleId}/fuel-logs`);
}

export function createFuelLog(vehicleId: string, log: InsertFuelLogInput): Promise<FuelLog> {
  return apiJson<FuelLog>(`/vehicles/${vehicleId}/fuel-logs`, {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(log),
  });
}

export function updateFuelLog(
  vehicleId: string,
  logId: string,
  updates: Partial<InsertFuelLogInput>,
): Promise<FuelLog> {
  return apiJson<FuelLog>(`/vehicles/${vehicleId}/fuel-logs/${logId}`, {
    method: "PATCH",
    headers: JSON_HEADERS,
    body: JSON.stringify(updates),
  });
}

export function deleteFuelLog(vehicleId: string, logId: string): Promise<void> {
  return apiVoid(`/vehicles/${vehicleId}/fuel-logs/${logId}`, { method: "DELETE" });
}

// Notifications & Push Tokens
export async function fetchNotifications(): Promise<Notification[]> {
  const res = await apiRequest("/notifications", { skipUnauthorizedHandler: true });
  if (res.status === 401) return [];
  if (!res.ok) throw new Error(`Failed to fetch notifications (${res.status})`);
  return res.json() as Promise<Notification[]>;
}

export function markNotificationRead(id: string): Promise<void> {
  return apiVoid(`/notifications/${id}/read`, { method: "PATCH" });
}

export function markAllNotificationsRead(): Promise<void> {
  return apiVoid("/notifications/read-all", { method: "POST" });
}

export function clearNotifications(): Promise<void> {
  return apiVoid("/notifications", { method: "DELETE" });
}

export function registerPushToken(input: PushTokenInput): Promise<void> {
  return apiVoid("/notifications/push-token", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(input),
  });
}

export function unregisterPushToken(token: string): Promise<void> {
  return apiVoid("/notifications/push-token", {
    method: "DELETE",
    headers: JSON_HEADERS,
    body: JSON.stringify({ token }),
  });
}

// Ephemeral receipt scanning / auto-fill
export function parseReceiptEntry<C extends ParseCategory>(
  category: C,
  file: UploadFileAsset,
): Promise<ParseEntryResult<C>> {
  const formData = new FormData();
  formData.append("category", category);
  formData.append("file", toFormDataFile(file));

  return apiJson<ParseEntryResult<C>>("/parse-entry", {
    method: "POST",
    body: formData,
  });
}

export * from "./types";
export { ApiError } from "./client";
