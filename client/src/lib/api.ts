import type { Vehicle, InsertVehicle, ServiceRecord, InsertServiceRecord, BuildNote, VehicleDocument, VehicleShare, FuelLog, InsertFuelLog, Notification } from "@shared/schema";
import type { ParseCategory, ParseEntryResult } from "@/lib/receipt-scan";

const API_BASE = "/api";

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  picture: string | null;
  alias: string | null;
  avatarColor: string | null;
  currency: string;
  timezone: string;
};

export interface PublicStats {
  users: number;
  vehicles: number;
  entries: number;
}

export async function fetchPublicStats(): Promise<PublicStats> {
  const res = await fetch(`${API_BASE}/stats`);
  if (!res.ok) throw new Error("Failed to fetch stats");
  return res.json();
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  const res = await fetch(`${API_BASE}/auth/me`);
  if (res.status === 401) return null;
  if (!res.ok) throw new Error("Failed to fetch user");
  return res.json();
}

export async function updateProfile(updates: { currency?: string; timezone?: string }): Promise<AuthUser> {
  const res = await fetch(`${API_BASE}/auth/profile`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  if (!res.ok) throw new Error("Failed to update profile");
  return res.json();
}

export async function logout(): Promise<void> {
  await fetch(`${API_BASE}/auth/logout`, { method: "POST" });
}

export async function downloadUserData(): Promise<void> {
  const res = await fetch(`${API_BASE}/auth/data-export`);
  if (!res.ok) throw new Error("Failed to download data");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `pocket-garage-data-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function deleteAccount(): Promise<void> {
  const res = await fetch(`${API_BASE}/auth/account`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to delete account");
}

export async function fetchVehicles(): Promise<Vehicle[]> {
  const res = await fetch(`${API_BASE}/vehicles`);
  if (!res.ok) throw new Error("Failed to fetch vehicles");
  return res.json();
}

export async function fetchVehicle(id: string): Promise<Vehicle> {
  const res = await fetch(`${API_BASE}/vehicles/${id}`);
  if (!res.ok) throw new Error("Failed to fetch vehicle");
  return res.json();
}

export async function createVehicle(vehicle: InsertVehicle): Promise<Vehicle> {
  const res = await fetch(`${API_BASE}/vehicles`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(vehicle),
  });
  if (!res.ok) throw new Error("Failed to create vehicle");
  return res.json();
}

export async function updateVehicle(id: string, updates: Partial<InsertVehicle>): Promise<Vehicle> {
  const res = await fetch(`${API_BASE}/vehicles/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  if (!res.ok) throw new Error("Failed to update vehicle");
  return res.json();
}

export async function deleteVehicle(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/vehicles/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Failed to delete vehicle");
}

export async function fetchServiceRecords(vehicleId: string): Promise<ServiceRecord[]> {
  const res = await fetch(`${API_BASE}/vehicles/${vehicleId}/services`);
  if (!res.ok) throw new Error("Failed to fetch service records");
  return res.json();
}

export type ServiceRecordMutationInput = Omit<InsertServiceRecord, "vehicleId"> & {
  file?: File;
  removeFile?: boolean;
};

function buildServiceFormData(data: Partial<ServiceRecordMutationInput>): FormData {
  const formData = new FormData();
  if (data.title !== undefined) formData.append("title", data.title);
  if (data.date !== undefined) formData.append("date", data.date);
  if (data.odometerKm !== undefined) formData.append("odometerKm", String(data.odometerKm));
  if (data.amount !== undefined) formData.append("amount", String(data.amount));
  if (data.workshop !== undefined) formData.append("workshop", data.workshop);
  if (data.items !== undefined) formData.append("items", JSON.stringify(data.items));
  if (data.resetsInterval !== undefined) formData.append("resetsInterval", String(data.resetsInterval));
  if (data.removeFile) formData.append("removeFile", "true");
  if (data.file) formData.append("file", data.file);
  return formData;
}

export function getServiceRecordFileUrl(vehicleId: string, serviceId: string): string {
  return `${API_BASE}/vehicles/${vehicleId}/services/${serviceId}/file`;
}

export async function createServiceRecord(vehicleId: string, record: ServiceRecordMutationInput): Promise<ServiceRecord> {
  const useForm = Boolean(record.file);
  const res = await fetch(`${API_BASE}/vehicles/${vehicleId}/services`, {
    method: "POST",
    ...(useForm
      ? { body: buildServiceFormData(record) }
      : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(record) }),
  });
  if (!res.ok) throw new Error("Failed to create service record");
  return res.json();
}

export async function updateServiceRecord(
  vehicleId: string,
  serviceId: string,
  updates: Partial<ServiceRecordMutationInput>,
): Promise<ServiceRecord> {
  const useForm = Boolean(updates.file || updates.removeFile);
  const res = await fetch(`${API_BASE}/vehicles/${vehicleId}/services/${serviceId}`, {
    method: "PATCH",
    ...(useForm
      ? { body: buildServiceFormData(updates) }
      : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(updates) }),
  });
  if (!res.ok) throw new Error("Failed to update service record");
  return res.json();
}

export async function deleteServiceRecord(vehicleId: string, serviceId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/vehicles/${vehicleId}/services/${serviceId}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Failed to delete service record");
}

export async function fetchBuildNotes(vehicleId: string): Promise<BuildNote[]> {
  const res = await fetch(`${API_BASE}/vehicles/${vehicleId}/notes`);
  if (!res.ok) throw new Error("Failed to fetch build notes");
  return res.json();
}

export async function upsertBuildNotes(vehicleId: string, notes: Array<{ key: string; value: string; date?: string | null; cost?: number | null; notes?: string | null }>): Promise<BuildNote[]> {
  const res = await fetch(`${API_BASE}/vehicles/${vehicleId}/notes`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(notes),
  });
  if (!res.ok) throw new Error("Failed to upsert build notes");
  return res.json();
}

export async function fetchDocuments(vehicleId: string): Promise<VehicleDocument[]> {
  const res = await fetch(`${API_BASE}/vehicles/${vehicleId}/documents`);
  if (!res.ok) throw new Error("Failed to fetch documents");
  return res.json();
}

export async function fetchAllDocuments(): Promise<VehicleDocument[]> {
  const res = await fetch(`${API_BASE}/documents`);
  if (!res.ok) throw new Error("Failed to fetch documents");
  return res.json();
}

export async function createDocument(
  vehicleId: string,
  data: { type: string; label?: string; expiryDate: string; notes?: string; file?: File },
): Promise<VehicleDocument> {
  const formData = new FormData();
  formData.append("type", data.type);
  formData.append("expiryDate", data.expiryDate);
  if (data.label) formData.append("label", data.label);
  if (data.notes) formData.append("notes", data.notes);
  if (data.file) formData.append("file", data.file);

  const res = await fetch(`${API_BASE}/vehicles/${vehicleId}/documents`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) throw new Error("Failed to create document");
  return res.json();
}

export function getDocumentFileUrl(vehicleId: string, docId: string): string {
  return `${API_BASE}/vehicles/${vehicleId}/documents/${docId}/file`;
}

export async function fetchDocumentSignedUrl(vehicleId: string, docId: string): Promise<{ url: string; expiresIn: number; fileName: string | null }> {
  const res = await fetch(`${API_BASE}/vehicles/${vehicleId}/documents/${docId}/url`);
  if (!res.ok) throw new Error("Failed to get document URL");
  return res.json();
}

export async function updateDocument(
  vehicleId: string,
  docId: string,
  data: { type?: string; label?: string; expiryDate?: string; notes?: string; file?: File; removeFile?: boolean },
): Promise<VehicleDocument> {
  const formData = new FormData();
  if (data.type !== undefined) formData.append("type", data.type);
  if (data.label !== undefined) formData.append("label", data.label);
  if (data.expiryDate !== undefined) formData.append("expiryDate", data.expiryDate);
  if (data.notes !== undefined) formData.append("notes", data.notes);
  if (data.removeFile) formData.append("removeFile", "true");
  if (data.file) formData.append("file", data.file);

  const res = await fetch(`${API_BASE}/vehicles/${vehicleId}/documents/${docId}`, {
    method: "PATCH",
    body: formData,
  });
  if (!res.ok) throw new Error("Failed to update document");
  return res.json();
}

export async function deleteDocument(vehicleId: string, docId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/vehicles/${vehicleId}/documents/${docId}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Failed to delete document");
}

export type ShareInfo = VehicleShare & { email: string; name: string; picture: string | null };

export async function fetchShares(vehicleId: string): Promise<ShareInfo[]> {
  const res = await fetch(`${API_BASE}/vehicles/${vehicleId}/shares`);
  if (res.status === 403) return []; // not the owner
  if (!res.ok) throw new Error("Failed to fetch shares");
  return res.json();
}

export async function shareVehicle(vehicleId: string, email: string): Promise<ShareInfo> {
  const res = await fetch(`${API_BASE}/vehicles/${vehicleId}/shares`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error || "Failed to share vehicle");
  }
  return res.json();
}

export async function unshareVehicle(vehicleId: string, userId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/vehicles/${vehicleId}/shares/${userId}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Failed to remove share");
}

export async function fetchFuelLogs(vehicleId: string): Promise<FuelLog[]> {
  const res = await fetch(`${API_BASE}/vehicles/${vehicleId}/fuel-logs`);
  if (!res.ok) throw new Error("Failed to fetch fuel logs");
  return res.json();
}

export async function createFuelLog(vehicleId: string, log: Omit<InsertFuelLog, "vehicleId">): Promise<FuelLog> {
  const res = await fetch(`${API_BASE}/vehicles/${vehicleId}/fuel-logs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(log),
  });
  if (!res.ok) throw new Error("Failed to create fuel log");
  return res.json();
}

export async function updateFuelLog(
  vehicleId: string,
  logId: string,
  updates: Partial<Omit<InsertFuelLog, "vehicleId">>,
): Promise<FuelLog> {
  const res = await fetch(`${API_BASE}/vehicles/${vehicleId}/fuel-logs/${logId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  if (!res.ok) throw new Error("Failed to update fuel log");
  return res.json();
}

export async function deleteFuelLog(vehicleId: string, logId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/vehicles/${vehicleId}/fuel-logs/${logId}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Failed to delete fuel log");
}

export async function fetchNotifications(): Promise<Notification[]> {
  const res = await fetch(`${API_BASE}/notifications`);
  if (res.status === 401) return [];
  if (!res.ok) throw new Error("Failed to fetch notifications");
  return res.json();
}

export async function markNotificationRead(id: string): Promise<void> {
  await fetch(`${API_BASE}/notifications/${id}/read`, { method: "PATCH" });
}

export async function markAllNotificationsRead(): Promise<void> {
  await fetch(`${API_BASE}/notifications/read-all`, { method: "POST" });
}

export async function clearNotifications(): Promise<void> {
  await fetch(`${API_BASE}/notifications`, { method: "DELETE" });
}

export async function parseReceiptEntry<C extends ParseCategory>(
  category: C,
  file: File,
): Promise<ParseEntryResult<C>> {
  const formData = new FormData();
  formData.append("category", category);
  formData.append("file", file);

  const res = await fetch(`${API_BASE}/parse-entry`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    let message = "Failed to scan receipt";
    try {
      const data = await res.json();
      if (data && typeof data.error === "string" && data.error.trim()) {
        message = data.error;
      }
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(message);
  }
  return res.json();
}
