import type { AgentExecutionResult, AnalysisResult } from "../workspace/analysis-results";

export const VAULT_STORAGE_KEY = "agentic_os_vault_v1";

export type VaultItem = {
  id: string;
  turnId: string;
  savedAt: string;
  title: string;
  mode: "pipeline" | "agent" | "chat";
  category: string;
  founderName: string;
  bio: string;
  skillsText: string;
  score?: number;
  status: string;
  summary: string;
  llmReply?: string;
  llmModel?: string;
  notes: string;
  loadedTools?: string[];
  generatedImageUrl?: string;
  generatedImagePrompt?: string;
  pipelineResult?: AnalysisResult;
  agentResult?: AgentExecutionResult;
};

export function loadVaultItems(): VaultItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as VaultItem[]) : [];
  } catch {
    return [];
  }
}

export function saveVaultItems(items: VaultItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(items.slice(0, 100)));
  } catch {
    // Ignore storage quota errors
  }
}

export function upsertVaultItem(item: VaultItem): VaultItem[] {
  const existing = loadVaultItems();
  const idx = existing.findIndex((entry) => entry.turnId === item.turnId);
  let next: VaultItem[];
  if (idx >= 0) {
    const previousNotes = existing[idx]?.notes ?? "";
    const updated = { ...item, notes: item.notes || previousNotes };
    next = [updated, ...existing.filter((_, index) => index !== idx)];
  } else {
    next = [item, ...existing];
  }
  saveVaultItems(next);
  return next;
}

export function removeVaultItem(id: string): VaultItem[] {
  const next = loadVaultItems().filter((item) => item.id !== id);
  saveVaultItems(next);
  return next;
}

export function updateVaultNotes(id: string, notes: string): VaultItem[] {
  const next = loadVaultItems().map((item) => (item.id === id ? { ...item, notes } : item));
  saveVaultItems(next);
  return next;
}

export function formatVaultMarkdown(item: VaultItem): string {
  const lines = [
    `# ${item.title}`,
    `- **Category:** ${item.category}`,
    `- **Mode:** ${item.mode === "agent" ? "MCP Agent Loop" : item.mode === "chat" ? "Puter.js Chat" : "13-Agent Pipeline"}`,
    `- **Status:** ${item.status}`,
    item.score != null ? `- **Opportunity Score:** ${item.score.toFixed(1)} / 100` : null,
    `- **Founder:** ${item.founderName}`,
    `- **Skills:** ${item.skillsText}`,
    item.loadedTools?.length ? `- **Loaded Tools:** ${item.loadedTools.map((t) => `@${t}`).join(", ")}` : null,
    "",
    "## Summary",
    item.llmReply || item.summary,
  ].filter((line): line is string => line !== null);

  if (item.pipelineResult?.founder_decision_memo) {
    const m = item.pipelineResult.founder_decision_memo;
    lines.push(
      "",
      "## Founder Decision Memo",
      `- **Target Persona:** ${m.target_persona}`,
      `- **First Validation Experiment:** ${m.first_validation_experiment}`,
      `- **Buyer Obstacle Relieved:** ${m.buyer_obstacle_relieved}`
    );
  }

  if (item.pipelineResult?.value_diagnosis) {
    lines.push(
      "",
      "## Hormozi Value Diagnosis",
      `- **Bottleneck:** ${item.pipelineResult.value_diagnosis.bottleneck_dimension}`,
      `- **Remediation:** ${item.pipelineResult.value_diagnosis.remediation_recommendation}`
    );
  }

  if (item.notes.trim()) {
    lines.push("", "## Founder Notes", item.notes.trim());
  }

  return lines.join("\n");
}
