export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8081/api/v1";

function getCSRFCookie(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/(?:^|;\s*)mr420_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : "";
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  const method = (options.method || "GET").toUpperCase();
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const csrf = getCSRFCookie();
    if (csrf) headers.set("X-CSRF-Token", csrf);
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    credentials: "include",
    cache: options.cache ?? "no-store",
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function formatBDT(amount: number): string {
  const rounded = Math.round(Number(amount) || 0);
  return `৳${rounded.toLocaleString("en-US")}`;
}

export const BD_DISTRICTS = [
  "Dhaka",
  "Chattogram",
  "Sylhet",
  "Rajshahi",
  "Khulna",
  "Barishal",
  "Rangpur",
  "Mymensingh",
  "Gazipur",
  "Narayanganj",
  "Cumilla",
  "Bogura",
  "Cox's Bazar",
  "Jessore",
  "Dinajpur",
  "Tangail",
  "Narsingdi",
  "Brahmanbaria",
  "Noakhali",
  "Feni",
  "Kushtia",
  "Pabna",
  "Faridpur",
  "Savar",
];

export function isAdminRole(roles?: string[]): boolean {
  if (!roles) return false;
  return roles.some((r) =>
    ["super_admin", "admin", "order_manager", "inventory_manager", "content_manager"].includes(r)
  );
}
