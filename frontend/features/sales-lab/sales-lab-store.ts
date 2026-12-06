"use client";

import { stripDecorativeEmoji } from "../../lib/display-text";
import type { ChannelId } from "../../components/channel-icons";

const LOCAL_KEY = "agentic-os:sales-lab:experiments";
const WORKSPACE_HEADERS = {
  "Content-Type": "application/json",
  "X-Workspace-Request": "1",
};

export type EmojiPresetKey =
  | "pain_mirror"
  | "founder_story"
  | "social_proof"
  | "curiosity_spark"
  | "heart_service";

export const EMOJI_PRESET_OPTIONS: Array<{
  key: EmojiPresetKey;
  label: string;
  vibe: string;
}> = [
  { key: "pain_mirror", label: "Pain Mirror", vibe: "Direct symptom-first diagnostic" },
  { key: "founder_story", label: "Founder Story", vibe: "Builder note + asset reveal" },
  { key: "social_proof", label: "Outcome Proof", vibe: "Margin / metric proof hook" },
  { key: "curiosity_spark", label: "Curiosity Spark", vibe: "Zero-fluff peer question" },
  { key: "heart_service", label: "Serve & Gift", vibe: "Warm gift-first relationship" },
];

export interface SalesExperimentRecord {
  experiment_id: string;
  experiment_title: string;
  customer_id?: string | null;
  customer_name: string;
  company: string;
  category: string;
  target_channel: ChannelId;
  emoji_preset: string;
  custom_emojis: string;
  active_variant: "A" | "B";
  hook_variant_a: string;
  hook_variant_b: string;
  full_sales_script: string;
  call_to_action: string;
  objection_handlers: Record<string, string>;
  asset_positioning: string;
  channel_fit_note: string;
  recommended_tone: string;
  linked_customer_status?: string;
  skills_used: string[];
  created_at?: string;
  updated_at?: string;
}

export function loadLocalSalesExperiments(): SalesExperimentRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalSalesExperiments(items: SalesExperimentRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchSalesExperiments(): Promise<SalesExperimentRecord[]> {
  const local = loadLocalSalesExperiments();
  try {
    const res = await fetch("/api/v1/sales-lab/experiments", {
      headers: { "X-Workspace-Request": "1" },
    });
    if (!res.ok) return local;
    const remote = (await res.json()) as SalesExperimentRecord[];
    saveLocalSalesExperiments(remote);
    return remote;
  } catch {
    return local;
  }
}

export async function generateSalesScriptDraft(input: {
  founder_name?: string;
  customer_id?: string | null;
  customer_name?: string;
  company?: string;
  category?: string;
  pain_point?: string;
  symptoms?: string;
  root_cause?: string;
  solution_offer?: string;
  skills_text?: string;
  target_channel: ChannelId;
  emoji_preset: string;
  custom_emojis?: string;
}): Promise<Omit<SalesExperimentRecord, "experiment_id">> {
  const res = await fetch("/api/v1/sales-lab/generate", {
    method: "POST",
    headers: WORKSPACE_HEADERS,
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(`Sales script generation failed (${res.status})`);
  }
  const draft = (await res.json()) as Omit<SalesExperimentRecord, "experiment_id">;
  return {
    ...draft,
    custom_emojis: "",
    experiment_title: stripDecorativeEmoji(draft.experiment_title),
    hook_variant_a: stripDecorativeEmoji(draft.hook_variant_a),
    hook_variant_b: stripDecorativeEmoji(draft.hook_variant_b),
    full_sales_script: stripDecorativeEmoji(draft.full_sales_script),
    call_to_action: stripDecorativeEmoji(draft.call_to_action),
    objection_handlers: Object.fromEntries(
      Object.entries(draft.objection_handlers).map(([key, reply]) => [key, stripDecorativeEmoji(reply)]),
    ),
  };
}

export async function saveSalesExperimentEverywhere(
  payload: Omit<SalesExperimentRecord, "experiment_id" | "created_at" | "updated_at"> & {
    experiment_id?: string;
  }
): Promise<SalesExperimentRecord> {
  try {
    const res = await fetch("/api/v1/sales-lab/experiments", {
      method: "POST",
      headers: WORKSPACE_HEADERS,
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const saved = (await res.json()) as SalesExperimentRecord;
      const prev = loadLocalSalesExperiments().filter((x) => x.experiment_id !== saved.experiment_id);
      saveLocalSalesExperiments([saved, ...prev]);
      return saved;
    }
  } catch {
    // Fallback to localStorage
  }

  const fallback: SalesExperimentRecord = {
    ...payload,
    experiment_id: payload.experiment_id || `exp-local-${Date.now()}`,
    updated_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
  };
  const prev = loadLocalSalesExperiments().filter((x) => x.experiment_id !== fallback.experiment_id);
  saveLocalSalesExperiments([fallback, ...prev]);
  return fallback;
}

export async function deleteSalesExperimentEverywhere(experimentId: string): Promise<SalesExperimentRecord[]> {
  const nextLocal = loadLocalSalesExperiments().filter((x) => x.experiment_id !== experimentId);
  saveLocalSalesExperiments(nextLocal);
  try {
    await fetch(`/api/v1/sales-lab/experiments/${encodeURIComponent(experimentId)}`, {
      method: "DELETE",
      headers: { "X-Workspace-Request": "1" },
    });
  } catch {
    // Local update already succeeded
  }
  return nextLocal;
}
