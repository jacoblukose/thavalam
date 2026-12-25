import { APP_CONFIG } from "@/config";
import { getStoredToken } from "@/auth/token-store";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

type UnauthorizedHandler = () => void | Promise<void>;

let onUnauthorized: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  onUnauthorized = handler;
}

export interface ApiRequestOptions extends Omit<RequestInit, "headers"> {
  headers?: Record<string, string>;
  skipAuth?: boolean;
  skipUnauthorizedHandler?: boolean;
}

export async function apiRequest(
  path: string,
  options: ApiRequestOptions = {},
): Promise<Response> {
  const { headers = {}, skipAuth = false, skipUnauthorizedHandler = false, ...rest } = options;

  const requestHeaders: Record<string, string> = { ...headers };
  if (!skipAuth) {
    const token = await getStoredToken();
    if (token) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }
  }

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const res = await fetch(`${APP_CONFIG.apiBaseUrl}${normalizedPath}`, {
    ...rest,
    headers: requestHeaders,
  });

  if (res.status === 401 && !skipUnauthorizedHandler && onUnauthorized) {
    await onUnauthorized();
  }

  return res;
}

export async function apiJson<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const res = await apiRequest(path, options);
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string; message?: string };
      message = data.error || data.message || message;
    } catch {
      // ignore non-JSON error body
    }
    throw new ApiError(message, res.status);
  }
  return res.json() as Promise<T>;
}

export async function apiVoid(path: string, options: ApiRequestOptions = {}): Promise<void> {
  const res = await apiRequest(path, options);
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string; message?: string };
      message = data.error || data.message || message;
    } catch {
      // ignore non-JSON error body
    }
    throw new ApiError(message, res.status);
  }
}
