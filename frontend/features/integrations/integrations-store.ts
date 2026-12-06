import { CHANNELS_META, type ChannelId } from "../../components/channel-icons";

export type IntegrationSetting = {
  channel: ChannelId;
  enabled: boolean;
  handle: string;
  automation_mode: "manual_draft" | "future_auto";
  updated_at?: string;
};

export const INTEGRATIONS_STORAGE_KEY = "agentic_os_integrations_v1";

export function defaultIntegrations(): IntegrationSetting[] {
  return CHANNELS_META.map((ch) => ({
    channel: ch.id,
    enabled: false,
    handle: "",
    automation_mode: "future_auto",
  }));
}

export function loadLocalIntegrations(): IntegrationSetting[] {
  const defaults = defaultIntegrations();
  if (typeof window === "undefined") return defaults;
  try {
    const raw = window.localStorage.getItem(INTEGRATIONS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as IntegrationSetting[];
    if (!Array.isArray(parsed)) return defaults;
    const byCh = new Map(parsed.map((item) => [item.channel, item]));
    return defaults.map((d) => ({ ...d, ...(byCh.get(d.channel) ?? {}) }));
  } catch {
    return defaults;
  }
}

export function saveLocalIntegrations(items: IntegrationSetting[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(INTEGRATIONS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage errors
  }
}

export async function fetchAllIntegrations(): Promise<IntegrationSetting[]> {
  const local = loadLocalIntegrations();
  try {
    const res = await fetch("/api/v1/integrations", {
      headers: { "X-Workspace-Request": "1" },
    });
    if (res.ok) {
      const server = (await res.json()) as IntegrationSetting[];
      if (Array.isArray(server) && server.length > 0) {
        const byCh = new Map(server.map((item) => [item.channel, item]));
        const merged = defaultIntegrations().map((d) => ({
          ...d,
          ...(byCh.get(d.channel) ?? {}),
        }));
        saveLocalIntegrations(merged);
        return merged;
      }
    }
  } catch {
    // Keep local state cleanly if offline
  }
  return local;
}

export async function updateIntegrationSetting(
  channel: ChannelId,
  patch: Omit<IntegrationSetting, "channel">
): Promise<IntegrationSetting[]> {
  const current = loadLocalIntegrations();
  const optimistic = current.map((item) =>
    item.channel === channel ? { ...item, ...patch, updated_at: new Date().toISOString() } : item
  );
  saveLocalIntegrations(optimistic);

  try {
    const res = await fetch(`/api/v1/integrations/${channel}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Workspace-Request": "1" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const saved = (await res.json()) as IntegrationSetting;
      const synced = optimistic.map((item) => (item.channel === channel ? saved : item));
      saveLocalIntegrations(synced);
      return synced;
    }
  } catch {
    // Offline fallback stays persisted in localStorage
  }
  return optimistic;
}
