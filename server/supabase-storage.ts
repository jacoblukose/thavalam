function getSupabaseUrl(): string {
  const url = process.env.SUPABASE_URL;
  if (!url) {
    throw new Error("SUPABASE_URL not set");
  }
  return url.replace(/\/+$/, "");
}

const BUCKET = "vehicle-documents";

function getServiceKey(): string {
  const key = process.env.SUPABASE_SERVICE_KEY;
  if (!key) {
    throw new Error("SUPABASE_SERVICE_KEY not set");
  }
  return key;
}

/**
 * Extracts the storage object path inside `vehicle-documents` from either:
 * - A raw object path (new private-bucket format: `userId/vehicleId/file.pdf`)
 * - A legacy Supabase public URL (`/storage/v1/object/public/vehicle-documents/...`)
 * - A Supabase signed URL (`/storage/v1/object/sign/vehicle-documents/...`)
 */
export function extractObjectPath(fileUrlOrPath: string): string | null {
  if (!fileUrlOrPath) return null;

  const trimmed = fileUrlOrPath.trim();
  if (!trimmed) return null;

  const publicMarker = `/storage/v1/object/public/${BUCKET}/`;
  const signMarker = `/storage/v1/object/sign/${BUCKET}/`;

  if (trimmed.includes(publicMarker)) {
    const idx = trimmed.indexOf(publicMarker) + publicMarker.length;
    const rawPath = trimmed.slice(idx).split("?")[0];
    return isSafeObjectPath(rawPath) ? rawPath : null;
  }

  if (trimmed.includes(signMarker)) {
    const idx = trimmed.indexOf(signMarker) + signMarker.length;
    const rawPath = trimmed.slice(idx).split("?")[0];
    return isSafeObjectPath(rawPath) ? rawPath : null;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return null;
  }

  return isSafeObjectPath(trimmed) ? trimmed : null;
}

function isSafeObjectPath(objectPath: string): boolean {
  if (!objectPath || objectPath.startsWith("/") || objectPath.includes("..")) {
    return false;
  }
  return true;
}

export function normalizeSignedUrl(supabaseUrl: string, signedUrl: string): string {
  const base = supabaseUrl.replace(/\/+$/, "");
  if (/^https?:\/\//i.test(signedUrl)) {
    return signedUrl;
  }
  if (signedUrl.startsWith("/storage/v1/")) {
    return `${base}${signedUrl}`;
  }
  if (signedUrl.startsWith("/")) {
    return `${base}/storage/v1${signedUrl}`;
  }
  return `${base}/storage/v1/${signedUrl}`;
}

export async function uploadToSupabase(
  buffer: Buffer,
  path: string,
  contentType: string,
): Promise<string> {
  if (!isSafeObjectPath(path)) {
    throw new Error("Invalid storage object path");
  }

  const res = await fetch(
    `${getSupabaseUrl()}/storage/v1/object/${BUCKET}/${path}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${getServiceKey()}`,
        "Content-Type": contentType,
        "x-upsert": "true",
      },
      body: buffer,
    },
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase upload failed: ${text}`);
  }

  // Store the private object path rather than a public URL.
  return path;
}

export async function createSignedUrl(
  fileUrlOrPath: string,
  expiresInSeconds = 300,
): Promise<string> {
  const objectPath = extractObjectPath(fileUrlOrPath);
  if (!objectPath) {
    throw new Error("Invalid document storage path");
  }

  const supabaseUrl = getSupabaseUrl();
  const res = await fetch(
    `${supabaseUrl}/storage/v1/object/sign/${BUCKET}/${objectPath}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${getServiceKey()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ expiresIn: expiresInSeconds }),
    },
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase signed URL creation failed: ${text}`);
  }

  const data = (await res.json()) as { signedURL?: string; signedUrl?: string };
  const rawSignedUrl = data.signedURL ?? data.signedUrl;
  if (!rawSignedUrl) {
    throw new Error("Supabase did not return a signed URL");
  }

  return normalizeSignedUrl(supabaseUrl, rawSignedUrl);
}

export async function downloadFromSupabase(
  fileUrlOrPath: string,
): Promise<{ buffer: Buffer; contentType: string }> {
  const objectPath = extractObjectPath(fileUrlOrPath);
  if (!objectPath) {
    throw new Error("Invalid document storage path");
  }

  const res = await fetch(
    `${getSupabaseUrl()}/storage/v1/object/${BUCKET}/${objectPath}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${getServiceKey()}`,
      },
    },
  );

  if (!res.ok) {
    throw new Error(`Supabase download failed (${res.status})`);
  }

  const buffer = Buffer.from(await res.arrayBuffer());
  const contentType = res.headers.get("content-type")?.split(";")[0]?.trim() || "application/octet-stream";
  return { buffer, contentType };
}

export async function deleteFromSupabase(fileUrlOrPath: string): Promise<void> {
  const objectPath = extractObjectPath(fileUrlOrPath);
  if (!objectPath) return;

  const res = await fetch(`${getSupabaseUrl()}/storage/v1/object/${BUCKET}/${objectPath}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${getServiceKey()}`,
    },
  });

  if (!res.ok && res.status !== 404) {
    throw new Error(`Supabase delete failed (${res.status})`);
  }
}
