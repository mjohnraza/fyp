export type CustomerStatus = "Discovery" | "Diagnosing" | "Serving Asset" | "Retained";
export type CustomerInterestStage = "Interested" | "Considering" | "Not Interested";

export type CustomerProfile = {
  customer_id: string;
  customer_name: string;
  company: string;
  role: string;
  contact: string;
  category: string;
  pain_point: string;
  symptoms: string;
  root_cause: string;
  solution_offer: string;
  status: CustomerStatus;
  interest_stage?: CustomerInterestStage;
  before_obstacle?: string;
  during_obstacle?: string;
  after_obstacle?: string;
  capability_relief?: string;
  notes: string;
  source_turn_id?: string | null;
  created_at?: string;
  updated_at: string;
};

export const CUSTOMERS_STORAGE_KEY = "agentic_os_customers_v1";

export function loadLocalCustomers(): CustomerProfile[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CUSTOMERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomerProfile[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalCustomers(items: CustomerProfile[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CUSTOMERS_STORAGE_KEY, JSON.stringify(items.slice(0, 200)));
  } catch {
    // Ignore storage quota errors
  }
}

export function upsertLocalCustomer(profile: CustomerProfile): CustomerProfile[] {
  const existing = loadLocalCustomers();
  const next = [profile, ...existing.filter((c) => c.customer_id !== profile.customer_id)];
  saveLocalCustomers(next);
  return next;
}

export function removeLocalCustomer(customerId: string): CustomerProfile[] {
  const next = loadLocalCustomers().filter((c) => c.customer_id !== customerId);
  saveLocalCustomers(next);
  return next;
}

export async function syncCustomerToServer(
  profile: Omit<CustomerProfile, "updated_at"> & { updated_at?: string }
): Promise<CustomerProfile> {
  const localRecord: CustomerProfile = {
    ...profile,
    updated_at: profile.updated_at ?? new Date().toISOString(),
  };
  try {
    const res = await fetch("/api/v1/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Workspace-Request": "1" },
      body: JSON.stringify(profile),
    });
    if (res.ok) {
      const saved = (await res.json()) as CustomerProfile;
      upsertLocalCustomer(saved);
      return saved;
    }
  } catch {
    // Offline or unauthenticated -> fallback to localStorage cleanly
  }
  upsertLocalCustomer(localRecord);
  return localRecord;
}

export async function fetchAllCustomers(): Promise<CustomerProfile[]> {
  const local = loadLocalCustomers();
  try {
    const res = await fetch("/api/v1/customers", { headers: { "X-Workspace-Request": "1" } });
    if (res.ok) {
      const server = (await res.json()) as CustomerProfile[];
      if (Array.isArray(server)) {
        const seen = new Set(server.map((c) => c.customer_id));
        const merged = [...server, ...local.filter((c) => !seen.has(c.customer_id))];
        saveLocalCustomers(merged);
        return merged;
      }
    }
  } catch {
    // Keep local list if unauthenticated/offline
  }
  return local;
}

export async function deleteCustomerEverywhere(customerId: string): Promise<CustomerProfile[]> {
  const next = removeLocalCustomer(customerId);
  try {
    await fetch(`/api/v1/customers/${customerId}`, {
      method: "DELETE",
      headers: { "X-Workspace-Request": "1" },
    });
  } catch {
    // Ignore backend delete failures when local-only
  }
  return next;
}

export function formatCustomerMarkdown(c: CustomerProfile): string {
  return [
    `# Customer Profile: ${c.customer_name}`,
    c.company || c.role ? `- **Company / Role:** ${[c.company, c.role].filter(Boolean).join(" · ")}` : null,
    c.contact ? `- **Contact:** ${c.contact}` : null,
    `- **Market Category:** ${c.category}`,
    `- **Status:** ${c.status}`,
    "",
    "## ❓ Core Pain Point",
    c.pain_point,
    "",
    "## ⚠️ Buyer Symptoms",
    c.symptoms || "Not recorded yet.",
    "",
    "## 🔍 Root Cause of the Problem",
    c.root_cause || "Not diagnosed yet.",
    "",
    "## 💡 Productized Asset Solution",
    c.solution_offer || "Pending offer framing.",
    c.notes ? `\n## Notes\n${c.notes}` : null,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}
