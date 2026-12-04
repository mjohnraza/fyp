import type { AgentExecutionResult, AnalysisResult } from "./analysis-results";

export type PuterMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

type PuterModelInfo =
  | string
  | {
      id?: string;
      puterId?: string;
      name?: string;
      provider?: string;
    };

type PuterChatResult =
  | string
  | {
      text?: string;
      message?: {
        role?: string;
        content?: string | Array<{ type?: string; text?: string }> | null;
      };
    };

type PuterSDK = {
  ai?: {
    chat: (
      prompt: string | PuterMessage[],
      options?: { model?: string; temperature?: number; stream?: boolean }
    ) => Promise<PuterChatResult>;
    listModels?: () => Promise<PuterModelInfo[]>;
  };
  auth?: {
    isSignedIn?: () => boolean;
    signIn?: () => Promise<unknown>;
    getUser?: () => Promise<{ username?: string }>;
  };
};

declare global {
  interface Window {
    puter?: PuterSDK;
  }
}

export const DEFAULT_PUTER_MODELS: { id: string; label: string }[] = [
  { id: "auto", label: "Puter Auto (Best)" },
  { id: "gpt-4o-mini", label: "GPT-4o Mini" },
  { id: "gpt-5.4-nano", label: "GPT-5.4 Nano" },
  { id: "gpt-4o", label: "GPT-4o" },
  { id: "claude-3-5-sonnet", label: "Claude 3.5 Sonnet" },
  { id: "deepseek-chat", label: "DeepSeek Chat" },
];

export const PUTER_MODELS = DEFAULT_PUTER_MODELS;

let cachedLiveModels: string[] = [];

export class PuterAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PuterAuthError";
  }
}

export function isPuterAvailable(): boolean {
  return typeof window !== "undefined" && typeof window.puter?.ai?.chat === "function";
}

export async function ensurePuterLoaded(timeoutMs = 5000): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (isPuterAvailable()) return true;

  const existing = document.querySelector<HTMLScriptElement>('script[src*="js.puter.com/v2"]');
  if (!existing) {
    const script = document.createElement("script");
    script.src = "https://js.puter.com/v2/";
    script.async = true;
    document.body.appendChild(script);
  }

  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (isPuterAvailable()) return true;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  return isPuterAvailable();
}

export async function discoverLivePuterModels(): Promise<{ id: string; label: string }[]> {
  const ready = await ensurePuterLoaded(3500);
  if (!ready || !window.puter?.ai?.listModels) {
    return DEFAULT_PUTER_MODELS;
  }
  try {
    const rawList = await window.puter.ai.listModels();
    if (!Array.isArray(rawList) || rawList.length === 0) return DEFAULT_PUTER_MODELS;
    const ids: string[] = [];
    for (const item of rawList) {
      if (typeof item === "string" && item.trim()) {
        ids.push(item.trim());
      } else if (item && typeof item === "object") {
        const modelId = (item.puterId || item.id || "").trim();
        if (modelId && !modelId.toLowerCase().includes("image") && !modelId.toLowerCase().includes("tts")) {
          ids.push(modelId);
        }
      }
    }
    const unique = Array.from(new Set(ids));
    if (unique.length > 0) {
      cachedLiveModels = unique;
      const top = unique.slice(0, 12).map((id) => ({
        id,
        label: id.includes("/") ? id.split("/").slice(-1)[0] ?? id : id,
      }));
      return [{ id: "auto", label: "Puter Auto (Live)" }, ...top];
    }
  } catch {
    // Fall back cleanly to static list
  }
  return DEFAULT_PUTER_MODELS;
}

export async function signInToPuter(): Promise<boolean> {
  const ready = await ensurePuterLoaded();
  if (!ready || !window.puter?.auth?.signIn) return false;
  await window.puter.auth.signIn();
  return true;
}

function extractResponseText(raw: PuterChatResult): string {
  if (typeof raw === "string") return raw.trim();
  if (raw && typeof raw === "object") {
    if (typeof raw.text === "string" && raw.text.trim()) {
      return raw.text.trim();
    }
    const content = raw.message?.content;
    if (typeof content === "string" && content.trim()) {
      return content.trim();
    }
    if (Array.isArray(content)) {
      const joined = content
        .map((part) => (part && typeof part.text === "string" ? part.text : ""))
        .join("")
        .trim();
      if (joined) return joined;
    }
  }
  return "";
}

function compactToolOutputs(outputs: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  if (!outputs) return undefined;
  const sanitized: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(outputs)) {
    if (val && typeof val === "object" && !Array.isArray(val)) {
      const copy: Record<string, unknown> = { ...(val as Record<string, unknown>) };
      if (typeof copy.image_data_url === "string") {
        copy.image_data_url = "[PNG asset generated and displayed inline]";
      }
      sanitized[key] = copy;
    } else {
      sanitized[key] = val;
    }
  }
  return sanitized;
}

function isGreetingText(msg: string): boolean {
  return /^(?:hi+|hello+|hey+|salam+|good\s+(?:morning|afternoon|evening)|howdy|yo|help)[!.\s,?]*$/i.test(
    msg.trim()
  );
}

function isGeneralBusinessQuestion(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    (lower.includes("what is") || lower.includes("define") || lower.includes("explain")) &&
    (lower.includes("business") || lower.includes("buisness") || lower.includes("offer") || lower.includes("startup"))
  );
}

export function buildDeterministicFallbackReply(params: {
  userMessage: string;
  founderName?: string;
  category: string;
  includeRootCause?: boolean;
  pipelineResult?: AnalysisResult;
  agentResult?: AgentExecutionResult;
  assistantPreamble?: string;
}): string {
  const {
    userMessage,
    founderName,
    category,
    includeRootCause = true,
    pipelineResult,
    agentResult,
    assistantPreamble,
  } = params;
  const readableCat = category.toLowerCase().replaceAll("_", " ");
  const name = founderName || "Founder";

  if (isGreetingText(userMessage)) {
    return (
      `👋 Hey ${name}! Awesome to connect — let's turn your skills into something customers happily pay for!\n\n` +
      `🚀 Drop your technical skills (e.g., \`python, fastapi, n8n, docker\`), ask me any business question, or type \`@\` to run tools like \`@generate_image\`.\n\n` +
      `💬 **What annoying daily headache would you love to solve for buyers first?**`
    );
  }

  if (isGeneralBusinessQuestion(userMessage) && !pipelineResult?.decomposition?.contradictions?.length && !agentResult) {
    const base =
      `👋 Great question, ${name}! At its core, a **business** is simply a repeatable system that relieves a real, painful customer headache faster and more reliably than they can fix it themselves — so they happily pay for the outcome. 💡`;
    if (includeRootCause) {
      return (
        `${base}\n\n` +
        `- ⚠️ **Buyer Symptoms:** Teams lose hours on repetitive manual work, missed handoffs, or messy spreadsheets — and feel stuck paying expensive agency retainers.\n` +
        `- 🔍 **Root Cause of the Problem:** Most freelancers sell raw hours instead of packaging a repeatable, self-running solution that eliminates the buyer's friction end-to-end.\n` +
        `- 🎯 **Your Move:** Turn your engineering skills into a done-for-you productized asset with clear results, not hourly billing!\n\n` +
        `💬 Want me to map your exact skills into a 3-tier productized offer right now?`
      );
    }
    return `${base}\n\n💬 Share the skills you enjoy building with, and let's find a buyer pain point worth solving!`;
  }

  if (pipelineResult) {
    const parts: string[] = [];
    if (pipelineResult.scorecard) {
      parts.push(
        `🎯 Great news, ${name}! **${pipelineResult.scorecard.opportunity_name}** scored **${pipelineResult.scorecard.composite_score.toFixed(1)}/100** in *${readableCat}* — buyers here have an urgent, repeatable need you can turn into an asset! 🚀`
      );
    }
    if (pipelineResult.value_diagnosis) {
      if (includeRootCause) {
        parts.push(
          `🩺 **Buyer Reality Check:**\n` +
            `- ⚠️ **Buyer Symptoms:** Decision-makers hesitate because setting up and maintaining new tools feels risky, slow, and overwhelming for their team.\n` +
            `- 🔍 **Root Cause (${pipelineResult.value_diagnosis.bottleneck_dimension.toLowerCase().replaceAll("_", " ")}):** Buyers don't want more DIY setup work — ${pipelineResult.value_diagnosis.remediation_recommendation}`
        );
      } else {
        parts.push(
          `💡 **Key Buyer Unlock:** ${pipelineResult.value_diagnosis.remediation_recommendation}`
        );
      }
    }
    if (pipelineResult.product_suite) {
      const core = pipelineResult.product_suite.core_offer;
      const back = pipelineResult.product_suite.backend_asset;
      parts.push(
        `📦 **Your Offer in Plain Buyer Terms:** Lead with **${core.title}** ($${core.price_point_usd}) so buyers get fast peace-of-mind in ${core.target_delivery_hours}h without hiring a full team — then keep their systems healthy with **${back.title}** ($${back.price_point_usd}${back.is_recurring ? "/mo" : ""}).`
      );
    }
    if (pipelineResult.founder_decision_memo) {
      parts.push(
        `✅ **Next Step:** ${pipelineResult.founder_decision_memo.first_validation_experiment}\n\n💬 Want to generate a concept visual for this offer using \`@generate_image\`?`
      );
    }
    if (parts.length === 0 && pipelineResult.decomposition?.contradictions?.length) {
      const issues = pipelineResult.decomposition.contradictions
        .map((c) => `- ⚠️ **${c.dimension}:** ${c.issue} → 💡 ${c.suggested_correction}`)
        .join("\n");
      parts.push(
        `🤔 Quick heads up, ${name} — I couldn't match your message to a verified skill stack yet:\n\n${issues}\n\n🚀 Try sharing 3–4 tools you build with (like \`python, fastapi, n8n\`), or ask me anything directly!`
      );
    }
    if (parts.length > 0) {
      return parts.join("\n\n");
    }
  }

  if (agentResult) {
    const out = agentResult.collected_outputs ?? {};
    const lines: string[] = [];
    const chain = out.extract_obstacle_chain as
      | { ordered_obstacles?: Array<{ label?: string; description?: string; severity?: number }> }
      | undefined;
    if (chain?.ordered_obstacles?.length) {
      const top = chain.ordered_obstacles.slice(0, 3);
      lines.push(
        `🔍 Here's what buyers in **${readableCat}** are actually struggling with (in their own words):\n` +
          top
            .map(
              (obs) =>
                `- ⚠️ **${obs.label}** (${obs.severity ?? "-"}/10 urgency): ${obs.description ?? ""}`
            )
            .join("\n")
      );
    }

    const suite = out.generate_product_suite as
      | { core_offer?: { title?: string; price_point_usd?: number }; backend_asset?: { title?: string; price_point_usd?: number } }
      | undefined;
    if (suite?.core_offer) {
      lines.push(
        `📦 **Productized Cure:** Instead of selling hours, give buyers **${suite.core_offer.title}** ($${suite.core_offer.price_point_usd}) paired with recurring **${suite.backend_asset?.title ?? "Managed Retainer"}**.`
      );
    }

    const img = out.generate_image as { offer_title?: string; offer_tagline?: string } | undefined;
    if (img?.offer_title) {
      lines.push(
        `🎨 **Offer Visual Ready:** Created **${img.offer_title}** — *${img.offer_tagline ?? ""}* 🚀`
      );
    }

    if (lines.length === 0) {
      lines.push(`✅ ${agentResult.final_summary}`);
    }
    return lines.join("\n\n");
  }

  if (assistantPreamble && assistantPreamble.trim()) {
    return `👋 ${assistantPreamble.trim()}`;
  }

  return (
    `👋 Hey ${name}! I'm tuned into **${readableCat}** and ready to brainstorm.\n\n` +
    `💬 Ask me a question, share your stack (\`python, fastapi, docker\`), or type \`@\` to load tools like \`@generate_image\`!`
  );
}

function isAuthErrorMessage(msg: string): boolean {
  const lower = msg.toLowerCase();
  return lower.includes("auth") || lower.includes("401") || lower.includes("sign in") || lower.includes("token");
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "object" && err !== null && "message" in err) {
    return String((err as { message: unknown }).message);
  }
  return String(err);
}

async function resolveCandidateModels(requestedModel: string): Promise<string[]> {
  if (cachedLiveModels.length === 0) {
    await discoverLivePuterModels();
  }
  const preferredOrder = ["gpt-4o-mini", "gpt-5.4-nano", "gpt-4.1-mini", "gpt-4o", "claude-3-5-sonnet", "deepseek-chat"];
  const candidates: string[] = [];

  if (requestedModel && requestedModel !== "auto") {
    candidates.push(requestedModel);
    // Match qualified live Puter IDs (e.g. openai:openai/gpt-4o-mini) if catalog has them
    const qualified = cachedLiveModels.find(
      (id) => id === requestedModel || id.endsWith(`/${requestedModel}`)
    );
    if (qualified && qualified !== requestedModel) {
      candidates.push(qualified);
    }
  }

  for (const liveId of cachedLiveModels) {
    if (
      preferredOrder.some((pref) => liveId.toLowerCase().includes(pref)) &&
      !candidates.includes(liveId)
    ) {
      candidates.push(liveId);
    }
  }
  for (const liveId of cachedLiveModels.slice(0, 4)) {
    if (!candidates.includes(liveId)) candidates.push(liveId);
  }
  for (const fallbackId of preferredOrder) {
    if (!candidates.includes(fallbackId)) candidates.push(fallbackId);
  }
  return candidates.slice(0, 5);
}

export async function generateConversationalReply(params: {
  model: string;
  userPrompt: string;
  founderName: string;
  bio: string;
  skillsText: string;
  category: string;
  hoursPerWeek: number;
  budgetUsd: number;
  horizonMonths: number;
  includeRootCause?: boolean;
  history: { user: string; assistant?: string }[];
  beaconInsights?: string[];
  pipelineResult?: AnalysisResult;
  agentResult?: AgentExecutionResult;
}): Promise<{ text: string; modelUsed: string }> {
  const ready = await ensurePuterLoaded();
  if (!ready || !window.puter?.ai?.chat) {
    throw new Error("Puter.js SDK is unreachable or blocked by browser settings.");
  }

  const includeRootCause = params.includeRootCause ?? true;

  const contextPayload: Record<string, unknown> = {
    founder: params.founderName,
    bio: params.bio,
    skills: params.skillsText,
    market_category: params.category,
    constraints: {
      available_hours_per_week: params.hoursPerWeek,
      budget_usd: params.budgetUsd,
      horizon_months: params.horizonMonths,
    },
  };

  if (params.beaconInsights?.length) {
    contextPayload.cross_harness_beacon_memory = params.beaconInsights;
  }

  if (params.pipelineResult) {
    contextPayload.pipeline_findings = {
      status: params.pipelineResult.status,
      scorecard: params.pipelineResult.scorecard,
      value_diagnosis: params.pipelineResult.value_diagnosis,
      product_suite: params.pipelineResult.product_suite,
      human_checkpoint: params.pipelineResult.human_checkpoint,
      founder_decision_memo: params.pipelineResult.founder_decision_memo,
      contradictions: params.pipelineResult.decomposition?.contradictions,
    };
  }

  if (params.agentResult) {
    contextPayload.mcp_agent_findings = {
      agent: params.agentResult.agent_name,
      status: params.agentResult.status,
      skills_loaded: params.agentResult.skills_loaded,
      collected_outputs: compactToolOutputs(params.agentResult.collected_outputs),
    };
  }

  const contextJson = JSON.stringify(contextPayload).slice(0, 7500);

  const systemLines = [
    "You are the Agentic Entrepreneur OS conversational co-founder assistant.",
    "STYLE & TONE (MANDATORY):",
    "- Be a warm, engaging conversationalist — always use natural friendly emojis (e.g., 👋 🎯 💡 ⚠️ 🔍 📦 🚀 ✅) cleanly throughout your response.",
    "- ALWAYS speak in the BUYER'S everyday language: translate technical tools (APIs, ETL, webhooks, Docker) into business outcomes buyers actually care about (saving hours, zero lost leads, clean revenue, peace of mind).",
    "- Answer the user's actual message directly first (even if it's a greeting or general question like 'what is business').",
    "- Power 4 Ownership Mindset: NEVER suggest raw hourly billing. Frame skills as compounding productized assets (Lead Magnet -> Core Offer -> Recurring Asset).",
  ];

  if (includeRootCause) {
    systemLines.push(
      "- SYMPTOMS & ROOT CAUSE (ENABLED): Whenever discussing a business problem, offer, or buyer obstacle, clearly highlight:\n  * ⚠️ Buyer Symptoms (what pain/frustration they feel daily)\n  * 🔍 Root Cause of the Problem (why current solutions fail underneath)\n  * 💡 Productized Asset Cure (in buyer language)"
    );
  }

  systemLines.push(
    "Keep replies punchy (3-5 short paragraphs or bullet points) and end with 1 friendly follow-up question."
  );

  const systemPrompt = systemLines.join("\n");

  const messages: PuterMessage[] = [{ role: "system", content: systemPrompt }];
  for (const turn of params.history.slice(-3)) {
    if (turn.user) messages.push({ role: "user", content: turn.user });
    if (turn.assistant) messages.push({ role: "assistant", content: turn.assistant });
  }
  messages.push({
    role: "user",
    content: `Founder message:\n${params.userPrompt}\n\nStructured Workspace Context (JSON):\n${contextJson}`,
  });

  const candidateModels = await resolveCandidateModels(params.model);
  let lastError = "Puter.js model unavailable.";

  for (const candidateModel of candidateModels) {
    try {
      const raw = await window.puter.ai.chat(messages, {
        model: candidateModel,
        temperature: 0.5,
      });
      const text = extractResponseText(raw);
      if (text) {
        return {
          text,
          modelUsed: `Puter.js (${candidateModel})`,
        };
      }
    } catch (err) {
      const msg = getErrorMessage(err);
      if (isAuthErrorMessage(msg)) {
        throw new PuterAuthError("Puter.js requires a quick browser sign-in to unlock free cloud LLM chat.");
      }
      lastError = msg || lastError;
      // Continue to next resolved model if "Model not found" or transient provider mismatch
    }
  }

  throw new Error(lastError);
}
