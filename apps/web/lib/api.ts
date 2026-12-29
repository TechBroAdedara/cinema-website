const baseUrl =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";

const REFRESH_COOLDOWN_MS = 15_000;
const NO_REFRESH_PATHS = new Set([
  "/auth/login",
  "/auth/register",
  "/auth/refresh",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/email-verification/request",
]);

export type ApiErrorDetail = { path: string; message: string };

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly details: ApiErrorDetail[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

let refreshPromise: Promise<boolean> | null = null;
let lastRefreshFailedAt = 0;

function requestPathname(path: string): string {
  const raw = path.startsWith(baseUrl) ? path.slice(baseUrl.length) : path;
  return raw.split("?")[0].split("#")[0];
}

function canRefresh(path: string, init?: RequestInit): boolean {
  if (NO_REFRESH_PATHS.has(requestPathname(path))) return false;
  const headers = new Headers(init?.headers);
  return !headers.has("Authorization");
}

function attemptTokenRefresh(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  if (Date.now() - lastRefreshFailedAt < REFRESH_COOLDOWN_MS)
    return Promise.resolve(false);

  refreshPromise = fetch(`${baseUrl}/auth/refresh`, {
    method: "POST",
    credentials: "include",
  })
    .then((response) => response.ok)
    .catch(() => false)
    .then((ok) => {
      lastRefreshFailedAt = ok ? 0 : Date.now();
      refreshPromise = null;
      return ok;
    });

  return refreshPromise;
}

async function performRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (
    init?.body != null &&
    !(init.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });

  const payload = (await response.json().catch(() => null)) as {
    success: boolean;
    data?: T;
    error?: { code?: string; message?: string; details?: unknown };
  } | null;

  if (!response.ok || !payload?.success) {
    throw new ApiError(
      payload?.error?.message ?? "Request failed",
      response.status,
      payload?.error?.code,
      Array.isArray(payload?.error?.details)
        ? payload.error.details.filter((detail): detail is ApiErrorDetail =>
            detail != null && typeof detail.path === "string" && typeof detail.message === "string")
        : [],
    );
  }

  return payload.data as T;
}

export async function apiRequest<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const pathname = requestPathname(path);

  try {
    const result = await performRequest<T>(path, init);
    if (pathname === "/auth/login" || pathname === "/auth/register") {
      lastRefreshFailedAt = 0;
    }
    return result;
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === 401 &&
      canRefresh(path, init)
    ) {
      const refreshed = await attemptTokenRefresh();
      if (refreshed) {
        return performRequest<T>(path, init);
      }
    }
    throw error;
  }
}
