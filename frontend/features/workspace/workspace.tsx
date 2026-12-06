"use client";

import Link from "next/link";
import {
  AlertCircle,
  ArrowUp,
  ArrowUpRight,
  AtSign,
  Bot,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Compass,
  Cpu,
  Download,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  Layers,
  LoaderCircle,
  LogOut,
  MessageSquare,
  PanelLeft,
  PanelLeftClose,
  PanelRight,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  SquarePen,
  Trash2,
  Wrench,
  X,
  XCircle,
} from "lucide-react";
import { type ChangeEvent, type FormEvent, type KeyboardEvent, Fragment, useEffect, useRef, useState } from "react";
import { Brand } from "../../components/site-shell";
import { ColorHouse, ShinyHeart, ThemeToggleButton } from "../../components/theme-toggle";
import {
  type AuthorityCustomInputs,
  type AuthorityProfileRecord,
  DEFAULT_CUSTOM_ANSWERS,
  DEFAULT_MCQ_ANSWERS,
  fetchLatestAuthority,
  generateAndSaveAuthority,
  HUMANIZED_AUTHORITY_MCQS,
  humanCategoryLabel,
  loadWorkspaceAuthorityPrefill,
  normalizeCustomAnswers,
  onboardingKeyForUser,
} from "../authority/authority-store";
import { fetchAllCustomers, syncCustomerToServer, type CustomerProfile } from "../customers/customers-store";
import { loadVaultItems, upsertVaultItem, type VaultItem } from "../vault/vault-store";
import ArtifactPanel, {
  currency,
  readable,
  statusLabels,
  type AgentArtifactTab,
  type AgentExecutionResult,
  type AnalysisResult,
  type ArtifactTab,
  type SkillSummary,
  type ToolSummary,
} from "./analysis-results";
import {
  DEFAULT_PUTER_MODELS,
  PuterAuthError,
  buildDeterministicFallbackReply,
  discoverLivePuterModels,
  ensurePuterLoaded,
  generateConversationalReply,
  signInToPuter,
} from "./puter-llm";
import SignIn from "./sign-in";
import styles from "./workspace.module.css";

type User = { user_id?: string; full_name: string; scopes: string[] };
type AuthOptions = { google: boolean; sandbox: boolean };
type RunMode = "auto" | "pipeline" | "agent" | "chat";

type HarnessRoutingInfo = {
  intent: string;
  selected_harness: string;
  confidence: number;
  reason: string;
  detected_skills?: string[];
};

type HarnessRunApiResponse = {
  task_id: string;
  session_id: string;
  turn_id: string;
  status: "AWAITING_HITL" | "DECLINED" | "COMPLETED" | "CHAT_HANDOFF" | "FAILED";
  selected_harness: "puter_chat" | "mcp_react_agent" | "opportunity_pipeline";
  routing: HarnessRoutingInfo;
  requires_client_llm: boolean;
  hitl_pending_tools: { name: string; source: string; reason: string }[];
  events: { stage: string; status: string; detail: string; harness: string; latency_ms: number }[];
  assistant_preamble: string;
  beacon_context: string[];
  pipeline_result?: AnalysisResult | null;
  agent_result?: AgentExecutionResult | null;
};

type BeaconLogEntry = {
  timestamp: string;
  session_id: string;
  turn_id: string;
  harness: string;
  intent: string;
  category: string;
  tools_invoked: string[];
  hitl_decision?: string | null;
  outcome_status: string;
  latency_ms: number;
  distilled_pattern: string;
};

type Payload = {
  founder_name: string;
  bio: string;
  skills_text: string;
  category: string;
  available_hours: number;
  budget_usd: number;
  time_horizon_months: number;
};

type ConversationTurn = {
  id: string;
  mode: RunMode;
  useLlm: boolean;
  selectedTools: string[];
  checkpointApproved?: boolean;
  hitlState?: "pending" | "approved" | "declined";
  hitlDeclineNote?: string;
  userMessage?: string;
  llmReply?: string;
  llmModel?: string;
  llmError?: string;
  llmAuthRequired?: boolean;
  routing?: HarnessRoutingInfo;
  beaconContext?: string[];
  assistantPreamble?: string;
  payload: Payload;
  pipelineResult?: AnalysisResult;
  agentResult?: AgentExecutionResult;
};

type GeneratedImageOutput = {
  image_data_url?: string;
  prompt_used?: string;
  prompt_author_model?: string;
  image_model?: string;
  generator_backend?: string;
  offer_title?: string;
  offer_tagline?: string;
};

function getGeneratedImageOutput(aRes?: AgentExecutionResult): GeneratedImageOutput | undefined {
  const raw = aRes?.collected_outputs?.generate_image;
  if (!raw || typeof raw !== "object") return undefined;
  const img = raw as GeneratedImageOutput;
  return typeof img.image_data_url === "string" && img.image_data_url.startsWith("data:image/") ? img : undefined;
}

type GeneratedSalesScriptOutput = {
  experiment_title?: string;
  target_channel?: string;
  custom_emojis?: string;
  hook_variant_a?: string;
  hook_variant_b?: string;
  full_sales_script?: string;
  call_to_action?: string;
  asset_positioning?: string;
};

function getGeneratedSalesScriptOutput(aRes?: AgentExecutionResult): GeneratedSalesScriptOutput | undefined {
  const raw = aRes?.collected_outputs?.generate_sales_script;
  if (!raw || typeof raw !== "object") return undefined;
  const script = raw as GeneratedSalesScriptOutput;
  return typeof script.full_sales_script === "string" && script.full_sales_script.trim().length > 0 ? script : undefined;
}

type SessionRecord = {
  id: string;
  title: string;
  updatedAt: string;
  turns: ConversationTurn[];
};

const workspaceHeaders = { "X-Workspace-Request": "1" };
const STORAGE_KEY = "agentic_os_claude_sessions_v1";

const initialPayload: Payload = {
  founder_name: "",
  bio: "",
  skills_text: "",
  category: "WORKFLOW_AUTOMATION",
  available_hours: 15,
  budget_usd: 500,
  time_horizon_months: 6,
};

const starterPresets: {
  label: string;
  summary: string;
  category: string;
  bio: string;
  skills_text: string;
}[] = [
  {
    label: "🎓 Student",
    summary: "Notes, study guides, research & templates",
    category: "DEVELOPER_TOOLING",
    bio: "University student turning class notes and research summaries into practical guides",
    skills_text: "research summaries, study guides, templates, organization",
  },
  {
    label: "👩‍🏫 Teacher & Tutor",
    summary: "Lessons, practice packs & workshops",
    category: "WORKFLOW_AUTOMATION",
    bio: "Teacher helping students master tough topics with simple explanations and practice kits",
    skills_text: "teaching, lesson planning, practice quizzes, mentoring",
  },
  {
    label: "🎨 Design & Content",
    summary: "Visuals, writing, slides & editing",
    category: "DEVELOPER_TOOLING",
    bio: "Designer and writer helping teams present ideas clearly and build trust",
    skills_text: "graphic design, writing, editing, storytelling",
  },
  {
    label: "💻 Software & Ops",
    summary: "Automations, spreadsheets & tools",
    category: "WORKFLOW_AUTOMATION",
    bio: "Builder turning slow manual workflows into reliable systems and simple checklists",
    skills_text: "automation, scripting, spreadsheets, troubleshooting",
  },
];

class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/v1/${url}`, init);
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = body?.detail;
    throw new ApiError(
      typeof detail === "string"
        ? detail
        : Array.isArray(detail)
          ? detail.map((item) => item.msg).join(" · ")
          : `FastAPI returned HTTP ${response.status}.`,
      response.status
    );
  }
  if (body === null && response.status !== 204) {
    throw new ApiError("The server returned an unexpected response. Try again.", response.status);
  }
  return body as T;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function sessionsKeyForUser(userId?: string): string {
  return `agentic_os_sessions_${userId || "anon"}`;
}

function loadStoredSessions(userId?: string): SessionRecord[] {
  try {
    const raw = window.localStorage.getItem(sessionsKeyForUser(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveStoredSessions(sessions: SessionRecord[], userId?: string) {
  try {
    window.localStorage.setItem(sessionsKeyForUser(userId), JSON.stringify(sessions.slice(0, 20)));
  } catch {
    // Ignore storage quota errors
  }
}

function renderInlineFormatting(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return <code key={idx}>{part.slice(1, -1)}</code>;
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function FormattedProse({ text }: { text: string }) {
  const blocks = text.trim().split(/\n{2,}/);
  return (
    <div className={styles.narrativeProse}>
      {blocks.map((block, bIdx) => {
        const lines = block
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean);
        const allBullets = lines.length > 0 && lines.every((line) => /^[-*•]\s+/.test(line));
        if (allBullets) {
          return (
            <ul key={bIdx}>
              {lines.map((line, lIdx) => (
                <li key={lIdx}>{renderInlineFormatting(line.replace(/^[-*•]\s+/, ""))}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={bIdx} style={{ whiteSpace: "pre-wrap" }}>
            {renderInlineFormatting(block)}
          </p>
        );
      })}
    </div>
  );
}

function detectMentionToken(text: string, caret: number): { query: string; start: number; end: number } | null {
  const before = text.slice(0, caret);
  const match = before.match(/(?:^|\s)@([a-zA-Z0-9_-]*)$/);
  if (!match) return null;
  const query = match[1] ?? "";
  const atIndex = before.lastIndexOf("@");
  if (atIndex < 0) return null;
  return { query, start: atIndex, end: caret };
}

export default function Workspace() {
  const [authOptions, setAuthOptions] = useState<AuthOptions>();
  const [user, setUser] = useState<User>();
  const [register, setRegister] = useState(false);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [pipelineError, setPipelineError] = useState("");

  const [categories, setCategories] = useState<string[]>([]);
  const [categoryError, setCategoryError] = useState("");
  const [categoryAttempt, setCategoryAttempt] = useState(0);

  const [profile, setProfile] = useState<Payload>(initialPayload);
  const [mode, setMode] = useState<RunMode>("auto");
  const [useLlm, setUseLlm] = useState(false);
  const [puterEnabled, setPuterEnabled] = useState(true);
  const [puterModel, setPuterModel] = useState("auto");
  const [puterModelsList, setPuterModelsList] = useState<{ id: string; label: string }[]>(DEFAULT_PUTER_MODELS);
  const [includeRootCause, setIncludeRootCause] = useState(true);
  const [puterReady, setPuterReady] = useState(false);
  const [puterNeedsAuth, setPuterNeedsAuth] = useState(false);
  const [beaconOpen, setBeaconOpen] = useState(false);
  const [beaconEntries, setBeaconEntries] = useState<BeaconLogEntry[]>([]);
  const [beaconInsights, setBeaconInsights] = useState<string[]>([]);
  const [beaconBusy, setBeaconBusy] = useState(false);
  const [selectedTools, setSelectedTools] = useState<string[]>([]);
  const [running, setRunning] = useState<"analysis" | "memo" | "agent" | "llm">();

  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>();
  const [selectedTurnId, setSelectedTurnId] = useState<string>();
  const [vaultItems, setVaultItems] = useState<VaultItem[]>([]);
  const [customersList, setCustomersList] = useState<CustomerProfile[]>([]);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [recentsVisible, setRecentsVisible] = useState(false);
  const [artifactOpen, setArtifactOpen] = useState(true);
  const [artifactTab, setArtifactTab] = useState<ArtifactTab>("overview");
  const [agentArtifactTab, setAgentArtifactTab] = useState<AgentArtifactTab>("outputs");

  const [constraintsOpen, setConstraintsOpen] = useState(false);
  const [userAuthority, setUserAuthority] = useState<AuthorityProfileRecord | null>(null);
  const [authorityGateOpen, setAuthorityGateOpen] = useState(false);
  const [authorityStepIdx, setAuthorityStepIdx] = useState(0);
  const [authorityAnswers, setAuthorityAnswers] = useState<Record<string, string>>(DEFAULT_MCQ_ANSWERS);
  const [authorityCustom, setAuthorityCustom] = useState<AuthorityCustomInputs>(DEFAULT_CUSTOM_ANSWERS);
  const [authoritySaving, setAuthoritySaving] = useState(false);
  // The pre-workspace questionnaire saves as you go, like the Authority page.
  const [authoritySaveState, setAuthoritySaveState] = useState<"idle" | "saving" | "saved" | "error">(
    "idle"
  );
  const authorityDraftRef = useRef({ answers: DEFAULT_MCQ_ANSWERS, custom: DEFAULT_CUSTOM_ANSWERS });
  const authoritySaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const authoritySaveSeq = useRef(0);
  const authorityPersistRef = useRef(persistAuthorityDraft);
  const [connectorsOpen, setConnectorsOpen] = useState(false);
  const [skillsList, setSkillsList] = useState<SkillSummary[]>([]);
  const [toolsList, setToolsList] = useState<ToolSummary[]>([]);
  const [connectorsBusy, setConnectorsBusy] = useState(false);
  const [mcpAttached, setMcpAttached] = useState(false);

  // @ Mention Tool Picker state
  const [mentionOpen, setMentionOpen] = useState(false);
  const [mentionQuery, setMentionQuery] = useState("");
  const [mentionRange, setMentionRange] = useState<{ start: number; end: number } | null>(null);
  const [mentionFilter, setMentionFilter] = useState<"all" | "hitl">("all");
  const [mentionIndex, setMentionIndex] = useState(0);

  const threadEndRef = useRef<HTMLDivElement>(null);
  const composerWrapRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const busy = running !== undefined;
  const signedIn = Boolean(user);

  useEffect(() => {
    authorityDraftRef.current = { answers: authorityAnswers, custom: authorityCustom };
  }, [authorityAnswers, authorityCustom]);

  useEffect(() => {
    authorityPersistRef.current = persistAuthorityDraft;
  });

  useEffect(
    () => () => {
      if (authoritySaveTimer.current) clearTimeout(authoritySaveTimer.current);
    },
    []
  );

  async function persistAuthorityDraft(
    answers: Record<string, string>,
    custom: AuthorityCustomInputs
  ) {
    const seq = ++authoritySaveSeq.current;
    setAuthoritySaveState("saving");
    try {
      const generated = await generateAndSaveAuthority(
        {
          authority_id: userAuthority?.authority_id,
          founder_name: profile.founder_name || user?.full_name || "Founder",
          mcq_answers: answers,
          custom_answers: custom,
        },
        user?.user_id
      );
      if (seq !== authoritySaveSeq.current) return;
      setUserAuthority(generated);
      setProfile((prev) => ({
        ...prev,
        founder_name: generated.founder_name || prev.founder_name,
        bio: generated.bio || prev.bio,
        skills_text: generated.skills_text || prev.skills_text,
        category: generated.category || prev.category,
        available_hours: generated.available_hours || prev.available_hours,
        budget_usd: generated.budget_usd ?? prev.budget_usd,
        time_horizon_months: generated.time_horizon_months || prev.time_horizon_months,
      }));
      setAuthoritySaveState("saved");
    } catch {
      if (seq === authoritySaveSeq.current) setAuthoritySaveState("error");
    }
  }

  // Debounced so quick successive picks and typing produce one profile update.
  function scheduleAuthoritySave(delay: number) {
    if (authoritySaveTimer.current) clearTimeout(authoritySaveTimer.current);
    authoritySaveTimer.current = setTimeout(() => {
      authoritySaveTimer.current = null;
      const draft = authorityDraftRef.current;
      void authorityPersistRef.current(draft.answers, draft.custom);
    }, delay);
  }

  function updateAuthorityDraft(
    patch: Partial<typeof authorityDraftRef.current>,
    delay: number
  ) {
    authorityDraftRef.current = { ...authorityDraftRef.current, ...patch };
    scheduleAuthoritySave(delay);
  }

  function updateAuthorityCustom(patch: Partial<AuthorityCustomInputs>, delay = 900) {
    const next = { ...authorityDraftRef.current.custom, ...patch } as AuthorityCustomInputs;
    setAuthorityCustom(next);
    updateAuthorityDraft({ custom: next }, delay);
  }

  function flushAuthoritySave() {
    if (!authoritySaveTimer.current) return;
    clearTimeout(authoritySaveTimer.current);
    authoritySaveTimer.current = null;
    const draft = authorityDraftRef.current;
    void authorityPersistRef.current(draft.answers, draft.custom);
  }

  // The intake questionnaire and the Authority page read the same saved record,
  // so opening it fills the draft from what is already stored.
  function openAuthorityGate(record: AuthorityProfileRecord | null) {
    const answers = { ...(record?.mcq_answers ?? {}) };
    const custom = normalizeCustomAnswers(record?.custom_answers);
    // Drop any queued save from a previous visit so it cannot overwrite the record we just loaded.
    if (authoritySaveTimer.current) clearTimeout(authoritySaveTimer.current);
    authoritySaveTimer.current = null;
    authorityDraftRef.current = { answers, custom };
    setAuthorityStepIdx(0);
    setAuthorityAnswers(answers);
    setAuthorityCustom(custom);
    setAuthoritySaveState("idle");
    setAuthorityGateOpen(true);
  }

  // Pull the newest record first so edits made on the Authority page show up here.
  async function openAuthorityGateLatest(fallback: AuthorityProfileRecord | null) {
    const uid = user?.user_id;
    const latest = uid ? await fetchLatestAuthority(uid) : null;
    openAuthorityGate(latest ?? fallback);
  }

  const activeSession = sessions.find((s) => s.id === activeSessionId);
  const turns = activeSession?.turns ?? [];
  const activeTurn = turns.find((t) => t.id === selectedTurnId) ?? turns[turns.length - 1];
  const hasConversation = turns.length > 0 || running !== undefined;

  function openSession(current: User, isNewAccount = false) {
    setUser(current);
    setProfile({
      ...initialPayload,
      founder_name: current.full_name,
    });
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEY);
      if (isNewAccount && current.user_id) {
        window.localStorage.removeItem(onboardingKeyForUser(current.user_id));
      }
    }
    const local = isNewAccount ? [] : loadStoredSessions(current.user_id);
    setSessions(local);
    setVaultItems(loadVaultItems());
    void fetchAllCustomers().then((custs) => setCustomersList(custs));

    void api<
      {
        session_id: string;
        title: string;
        category: string;
        skills_context: string;
        updated_at: string;
        turns: {
          turn_id: string;
          user_message: string;
          selected_harness: string;
          status: string;
          routing: HarnessRoutingInfo;
          selected_tools: string[];
          hitl_decision?: string | null;
          pipeline_result?: AnalysisResult | null;
          agent_result?: AgentExecutionResult | null;
          assistant_reply?: string;
          llm_model?: string;
        }[];
      }[]
    >("harness/sessions")
      .then((serverRows) => {
        if (!Array.isArray(serverRows) || serverRows.length === 0) return;
        const mapped: SessionRecord[] = serverRows.map((row) => ({
          id: row.session_id,
          title: row.title,
          updatedAt: row.updated_at,
          turns: row.turns.map((t) => ({
            id: t.turn_id,
            mode:
              t.selected_harness === "mcp_react_agent"
                ? "agent"
                : t.selected_harness === "puter_chat"
                  ? "chat"
                  : "pipeline",
            useLlm: false,
            selectedTools: t.selected_tools ?? [],
            checkpointApproved: t.hitl_decision === "approve",
            hitlState:
              t.status === "AWAITING_HITL"
                ? "pending"
                : t.hitl_decision === "decline"
                  ? "declined"
                  : t.hitl_decision === "approve"
                    ? "approved"
                    : undefined,
            userMessage: t.user_message,
            llmReply: t.assistant_reply || undefined,
            llmModel: t.llm_model || undefined,
            routing: t.routing,
            payload: {
              founder_name: current.full_name,
              bio: "Exploring productized solutions built from real skills",
              skills_text: row.skills_context || t.user_message,
              category: row.category || "WORKFLOW_AUTOMATION",
              available_hours: 15,
              budget_usd: 500,
              time_horizon_months: 6,
            },
            pipelineResult: t.pipeline_result ?? undefined,
            agentResult: t.agent_result ?? undefined,
          })),
        }));
        setSessions((prev) => {
          const seen = new Set(prev.map((s) => s.id));
          const merged = [...prev, ...mapped.filter((s) => !seen.has(s.id))];
          saveStoredSessions(merged, current.user_id);
          return merged;
        });
      })
      .catch(() => {});
  }

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 860) {
      setSidebarOpen(false);
    }
    void ensurePuterLoaded(6000).then(async (loaded) => {
      setPuterReady(loaded);
      if (loaded) {
        const models = await discoverLivePuterModels();
        setPuterModelsList(models);
      }
    });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const url = new URL(window.location.href);
    const oauthError = url.searchParams.get("auth_error");
    if (oauthError) {
      setAuthError(
        oauthError === "account_exists"
          ? "This email already has an account. Sign in with your original method."
          : "Sign-in could not be completed. Please try again."
      );
      url.searchParams.delete("auth_error");
      window.history.replaceState(null, "", url);
    }
    void api<User>("auth/me", { signal: controller.signal })
      .then((current) => {
        if (!controller.signal.aborted) openSession(current);
      })
      .catch((error: Error) => {
        if (!controller.signal.aborted && !(error instanceof ApiError && error.status === 401)) {
          setAuthError(error.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setSessionChecked(true);
      });
    void api<AuthOptions>("auth/options", { signal: controller.signal })
      .then((options) => {
        if (!controller.signal.aborted) setAuthOptions(options);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    setCategoryError("");
    void api<string[]>("corpus/categories", { signal: controller.signal })
      .then((items) => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(items) || items.length === 0 || items.some((item) => typeof item !== "string")) {
          throw new Error("Market categories are unavailable.");
        }
        setCategories(items);
        setProfile((value) => (items.includes(value.category) ? value : { ...value, category: items[0] ?? "" }));
      })
      .catch(() => {
        if (!controller.signal.aborted) setCategoryError("Could not load market categories. Try again.");
      });

    // Preload tools (with live MCP tools & HITL flags) for @ mentions in chat
    void api<ToolSummary[]>("agent/tools?attach_mcp=true", { signal: controller.signal })
      .then((tools) => {
        if (!controller.signal.aborted && Array.isArray(tools)) {
          setToolsList(tools);
          setMcpAttached(true);
        }
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        void api<ToolSummary[]>("agent/tools?attach_mcp=false", { signal: controller.signal })
          .then((tools) => {
            if (!controller.signal.aborted && Array.isArray(tools)) setToolsList(tools);
          })
          .catch(() => {});
      });

    return () => controller.abort();
  }, [categoryAttempt, signedIn]);

  useEffect(() => {
    if (!signedIn || !user?.user_id) return;
    const uid = user.user_id;
    const prefill = loadWorkspaceAuthorityPrefill(uid);
    const url = new URL(window.location.href);
    const fromAuthority = url.searchParams.get("from") === "authority";

    if (fromAuthority && prefill) {
      setProfile((prev) => ({
        ...prev,
        founder_name: prefill.founder_name || user.full_name,
        bio: prefill.bio || "",
        skills_text: prefill.skills_text || "",
        category: prefill.category || prev.category,
        available_hours: prefill.available_hours || prev.available_hours,
        budget_usd: prefill.budget_usd ?? prev.budget_usd,
        time_horizon_months: prefill.time_horizon_months || prev.time_horizon_months,
      }));
      url.searchParams.delete("from");
      window.history.replaceState(null, "", url);
    }

    // Reset profile baseline for this user cleanly before loading their server Authority record
    void fetchLatestAuthority(uid).then((latest) => {
      if (latest) {
        setUserAuthority(latest);
        window.localStorage.setItem(onboardingKeyForUser(uid), "1");
        setProfile((prev) => ({
          ...prev,
          founder_name: latest.founder_name || user.full_name,
          bio: latest.bio || "",
          skills_text: latest.skills_text || "",
          category: latest.category || prev.category,
          available_hours: latest.available_hours || prev.available_hours,
          budget_usd: latest.budget_usd ?? prev.budget_usd,
          time_horizon_months: latest.time_horizon_months || prev.time_horizon_months,
        }));
      } else {
        setUserAuthority(null);
        setProfile({
          ...initialPayload,
          founder_name: user.full_name || "",
        });
        const doneFlag = window.localStorage.getItem(onboardingKeyForUser(uid));
        if (doneFlag !== "1") {
          openAuthorityGate(null);
        }
      }
    });
  }, [signedIn, user?.user_id]);

  useEffect(() => {
    if (!constraintsOpen && !connectorsOpen && !mentionOpen) return;
    function onPointerDown(event: MouseEvent) {
      if (composerWrapRef.current && !composerWrapRef.current.contains(event.target as Node)) {
        setConstraintsOpen(false);
        setMentionOpen(false);
      }
    }
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        setConstraintsOpen(false);
        setConnectorsOpen(false);
        setMentionOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [constraintsOpen, connectorsOpen, mentionOpen]);

  useEffect(() => {
    if (turns.length > 0) {
      threadEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [turns.length, running]);

  async function authenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    setAuthBusy(true);
    setAuthError("");
    try {
      const current = await api<User>(register ? "auth/session/register" : "auth/session/login", {
        method: "POST",
        headers: {
          ...workspaceHeaders,
          "Content-Type": register ? "application/json" : "application/x-www-form-urlencoded",
        },
        body: register
          ? JSON.stringify({ email, password, full_name: String(form.get("full_name") ?? "").trim() })
          : new URLSearchParams({ username: email, password }),
      });
      openSession(current, register);
      if (register) {
        setUserAuthority(null);
        openAuthorityGate(null);
      }
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Sign-in failed.");
    } finally {
      setAuthBusy(false);
    }
  }

  function clearWorkspace() {
    setUser(undefined);
    setRegister(false);
    setUserAuthority(null);
    setAuthorityGateOpen(false);
    setSessions([]);
    setProfile({ ...initialPayload });
    setActiveSessionId(undefined);
    setSelectedTurnId(undefined);
    setSelectedTools([]);
    setCategories([]);
    setCategoryError("");
    setPipelineError("");
  }

  async function signOut() {
    setAuthBusy(true);
    setAuthError("");
    setPipelineError("");
    try {
      await api<void>("auth/session/logout", { method: "POST", headers: workspaceHeaders });
      clearWorkspace();
    } catch (error) {
      setPipelineError(error instanceof Error ? error.message : "Sign-out failed.");
    } finally {
      setAuthBusy(false);
    }
  }

  function update<K extends keyof Payload>(key: K, value: Payload[K]) {
    setProfile((previous) => ({ ...previous, [key]: value }));
  }

  function persistSessions(nextSessions: SessionRecord[]) {
    setSessions(nextSessions);
    saveStoredSessions(nextSessions, user?.user_id);
  }

  function startNewSession() {
    setActiveSessionId(undefined);
    setSelectedTurnId(undefined);
    setSelectedTools([]);
    setPipelineError("");
    setConstraintsOpen(false);
    setMentionOpen(false);
    setProfile((prev) => ({
      ...initialPayload,
      founder_name: prev.founder_name || user?.full_name || "",
      category: categories[0] ?? prev.category,
    }));
    if (typeof window !== "undefined" && window.innerWidth < 860) {
      setSidebarOpen(false);
    }
  }

  function selectRecentSession(session: SessionRecord) {
    setActiveSessionId(session.id);
    const lastTurn = session.turns[session.turns.length - 1];
    setSelectedTurnId(lastTurn?.id);
    if (lastTurn) {
      setProfile({ ...lastTurn.payload, skills_text: "" });
      setMode(lastTurn.mode);
      setUseLlm(lastTurn.useLlm);
      setSelectedTools(lastTurn.selectedTools ?? []);
      setArtifactOpen(Boolean(lastTurn.pipelineResult || lastTurn.agentResult));
      setArtifactTab("overview");
      setAgentArtifactTab("outputs");
    }
    setPipelineError("");
    if (typeof window !== "undefined" && window.innerWidth < 860) {
      setSidebarOpen(false);
    }
  }

  function deleteSession(id: string) {
    const next = sessions.filter((s) => s.id !== id);
    persistSessions(next);
    void api(`harness/sessions/${id}`, { method: "DELETE", headers: workspaceHeaders }).catch(() => {});
    if (activeSessionId === id) {
      startNewSession();
    }
  }

  async function loadConnectors(attachMcp = mcpAttached) {
    setConnectorsOpen(true);
    setConnectorsBusy(true);
    try {
      const [skills, tools] = await Promise.all([
        api<SkillSummary[]>("agent/skills"),
        api<ToolSummary[]>(`agent/tools?attach_mcp=${attachMcp}`),
      ]);
      setSkillsList(skills);
      setToolsList(tools);
      setMcpAttached(attachMcp);
    } catch {
      // Keep modal visible even if tools inspect partially fails
    } finally {
      setConnectorsBusy(false);
    }
  }

  // @ Mention Filtering
  const hitlToolsCatalog = toolsList.filter((tool) => tool.requires_human_in_the_loop);
  const filteredMentionTools = toolsList.filter((tool) => {
    if (mentionFilter === "hitl" && !tool.requires_human_in_the_loop) return false;
    if (!mentionQuery.trim()) return true;
    const q = mentionQuery.toLowerCase();
    return (
      tool.name.toLowerCase().includes(q) ||
      tool.description.toLowerCase().includes(q) ||
      tool.source.toLowerCase().includes(q)
    );
  });

  const loadedHitlTools = selectedTools
    .map((name) => toolsList.find((t) => t.name === name))
    .filter((t): t is ToolSummary => Boolean(t?.requires_human_in_the_loop));

  function openMentionManually() {
    setConstraintsOpen(false);
    setMentionQuery("");
    setMentionRange(null);
    setMentionIndex(0);
    setMentionOpen((prev) => !prev);
  }

  function selectToolFromMention(tool: ToolSummary) {
    if (mentionRange) {
      const current = profile.skills_text;
      const cleaned = (current.slice(0, mentionRange.start) + current.slice(mentionRange.end)).replace(/\s{2,}/g, " ");
      update("skills_text", cleaned.trimStart());
    }
    setSelectedTools((prev) => (prev.includes(tool.name) ? prev : [...prev, tool.name]));
    setMode("agent");
    setMentionOpen(false);
    setMentionQuery("");
    setMentionRange(null);
    requestAnimationFrame(() => textareaRef.current?.focus());
  }

  function removeLoadedTool(toolName: string) {
    setSelectedTools((prev) => prev.filter((name) => name !== toolName));
  }

  function handleSkillsChange(event: ChangeEvent<HTMLTextAreaElement>) {
    const value = event.target.value;
    const caret = event.target.selectionStart ?? value.length;
    update("skills_text", value);

    const detected = detectMentionToken(value, caret);
    if (detected) {
      setMentionOpen(true);
      setMentionQuery(detected.query);
      setMentionRange({ start: detected.start, end: detected.end });
      setMentionIndex(0);
      setConstraintsOpen(false);
    } else if (mentionRange !== null) {
      setMentionOpen(false);
      setMentionRange(null);
    }
  }

  async function loadBeaconTelemetry() {
    setBeaconOpen(true);
    setBeaconBusy(true);
    try {
      const data = await api<{ entries: BeaconLogEntry[]; insights: string[] }>("harness/beacon");
      setBeaconEntries(data.entries ?? []);
      setBeaconInsights(data.insights ?? []);
    } catch {
      // Keep modal open cleanly
    } finally {
      setBeaconBusy(false);
    }
  }

  function saveTurnToVault(turn: ConversationTurn) {
    const pRes = turn.pipelineResult;
    const aRes = turn.agentResult;
    if (!pRes && !aRes && !turn.llmReply) return;
    const imgOut = getGeneratedImageOutput(aRes);

    const vaultMode: "pipeline" | "agent" | "chat" =
      turn.mode === "agent" ? "agent" : turn.mode === "chat" ? "chat" : pRes ? "pipeline" : aRes ? "agent" : "chat";

    const title = pRes
      ? pRes.scorecard?.opportunity_name ??
        pRes.founder_decision_memo?.primary_opportunity_title ??
        readable(turn.payload.category)
      : aRes
        ? `${aRes.agent_name} · ${readable(turn.payload.category)}`
        : `${turn.userMessage?.slice(0, 48) || readable(turn.payload.category)}`;

    const summary = pRes
      ? pRes.scorecard
        ? `Scored ${pRes.scorecard.composite_score.toFixed(1)}/100. ${pRes.scorecard.recommendation}${
            pRes.value_diagnosis ? ` Bottleneck: ${readable(pRes.value_diagnosis.bottleneck_dimension)}.` : ""
          }`
        : `Status: ${statusLabels[pRes.status] ?? readable(pRes.status)}`
      : aRes
        ? aRes.final_summary
        : (turn.llmReply ?? "").slice(0, 220);

    const nextVault = upsertVaultItem({
      id: `vault-${turn.id}`,
      turnId: turn.id,
      savedAt: new Date().toISOString(),
      title,
      mode: vaultMode,
      category: turn.payload.category,
      founderName: turn.payload.founder_name,
      bio: turn.payload.bio,
      skillsText: turn.payload.skills_text,
      score: pRes?.scorecard?.composite_score,
      status: pRes ? pRes.status : aRes?.status ?? "COMPLETED",
      summary,
      llmReply: turn.llmReply,
      llmModel: turn.llmModel,
      notes: "",
      loadedTools: turn.selectedTools,
      generatedImageUrl: imgOut?.image_data_url,
      generatedImagePrompt: imgOut?.prompt_used,
      pipelineResult: pRes,
      agentResult: aRes,
    });
    setVaultItems(nextVault);
  }

  async function saveTurnToCustomers(turn: ConversationTurn) {
    const pRes = turn.pipelineResult;
    const aRes = turn.agentResult;
    const chain = (aRes?.collected_outputs?.extract_obstacle_chain as
      | { ordered_obstacles?: Array<{ label?: string; description?: string; failure_mode?: string }> }
      | undefined)?.ordered_obstacles;

    const customerName =
      pRes?.founder_decision_memo?.target_persona ??
      pRes?.scorecard?.opportunity_name ??
      `${readable(turn.payload.category)} Buyer`;

    const painPoint =
      pRes?.founder_decision_memo?.buyer_obstacle_relieved ??
      chain?.[0]?.description ??
      turn.userMessage ??
      turn.payload.skills_text;

    const symptoms = chain?.length
      ? chain
          .slice(0, 2)
          .map((o) => `• ${o.label}: ${o.failure_mode ?? o.description ?? ""}`)
          .join("\n")
      : pRes?.value_diagnosis?.remediation_recommendation ??
        "Manual workflows, delayed responses, and fragile ad-hoc tools causing customer churn.";

    const rootCause =
      pRes?.value_diagnosis
        ? `${readable(pRes.value_diagnosis.bottleneck_dimension)} bottleneck — ${pRes.value_diagnosis.remediation_recommendation}`
        : chain?.[0]?.label
          ? `Root cause: ${chain[0].label} — ${chain[0].description ?? ""}`
          : turn.llmReply?.slice(0, 320) ?? "Lacks repeatable automated system in buyer terms.";

    const solutionOffer =
      pRes?.product_suite
        ? `${pRes.product_suite.core_offer.title} ($${pRes.product_suite.core_offer.price_point_usd}) + ${pRes.product_suite.backend_asset.title} ($${pRes.product_suite.backend_asset.price_point_usd}/mo)`
        : (turn.llmReply ?? "").slice(0, 240);

    const saved = await syncCustomerToServer({
      customer_id: `cust-${turn.id}`,
      customer_name: customerName,
      company: readable(turn.payload.category),
      role: pRes?.founder_decision_memo?.target_persona ?? "Target Buyer",
      contact: "",
      category: turn.payload.category,
      pain_point: painPoint,
      symptoms,
      root_cause: rootCause,
      solution_offer: solutionOffer,
      status: pRes?.founder_decision_memo ? "Serving Asset" : "Diagnosing",
      notes: turn.llmReply ?? "",
      source_turn_id: turn.id,
    });
    setCustomersList((prev) => [saved, ...prev.filter((c) => c.customer_id !== saved.customer_id)]);
  }

  function upsertSessionTurn(
    title: string,
    turn: ConversationTurn,
    replaceTurn: boolean,
    explicitSessionId?: string
  ): string {
    const now = new Date().toISOString();
    const targetId = explicitSessionId ?? activeSessionId ?? `sess-${Date.now()}`;
    setSessions((prev) => {
      const exists = prev.some((s) => s.id === targetId);
      let ordered: SessionRecord[];
      if (exists) {
        const nextSessions = prev.map((session) => {
          if (session.id !== targetId) return session;
          const updatedTurns = replaceTurn
            ? session.turns.map((item) => (item.id === turn.id ? turn : item))
            : [...session.turns, turn];
          return {
            ...session,
            title,
            updatedAt: now,
            turns: updatedTurns,
          };
        });
        const target = nextSessions.find((s) => s.id === targetId);
        ordered = target ? [target, ...nextSessions.filter((s) => s.id !== targetId)] : nextSessions;
      } else {
        const newSession: SessionRecord = {
          id: targetId,
          title,
          updatedAt: now,
          turns: [turn],
        };
        ordered = [newSession, ...prev];
      }
      saveStoredSessions(ordered);
      return ordered;
    });
    if (!activeSessionId || activeSessionId !== targetId) {
      setActiveSessionId(targetId);
    }
    return targetId;
  }

  function patchTurnInSession(sessionId: string, turnId: string, patch: Partial<ConversationTurn>) {
    const now = new Date().toISOString();
    setSessions((prev) => {
      const next = prev.map((session) => {
        if (session.id !== sessionId) return session;
        return {
          ...session,
          updatedAt: now,
          turns: session.turns.map((t) => (t.id === turnId ? { ...t, ...patch } : t)),
        };
      });
      saveStoredSessions(next);
      return next;
    });
  }

  function persistReplyToHarnessDb(sessionId: string, turnId: string, assistantReply: string, llmModel: string) {
    void api(`harness/sessions/${sessionId}/turns/${turnId}/reply`, {
      method: "POST",
      headers: { ...workspaceHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({ assistant_reply: assistantReply, llm_model: llmModel }),
    }).catch(() => {});
  }

  async function synthesizePuterForTurn(
    sessionId: string,
    turn: ConversationTurn,
    history: { user: string; assistant?: string }[]
  ) {
    const promptText = turn.userMessage ?? turn.payload.skills_text;
    if (!puterEnabled) {
      const fallback = buildDeterministicFallbackReply({
        userMessage: promptText,
        founderName: turn.payload.founder_name,
        category: turn.payload.category,
        includeRootCause,
        pipelineResult: turn.pipelineResult,
        agentResult: turn.agentResult,
        assistantPreamble: turn.assistantPreamble,
      });
      patchTurnInSession(sessionId, turn.id, {
        llmReply: fallback,
        llmModel: "Structured Summary (Puter LLM Off)",
        llmError: undefined,
      });
      persistReplyToHarnessDb(sessionId, turn.id, fallback, "Structured Summary (Puter LLM Off)");
      return;
    }

    setRunning("llm");
    try {
      const reply = await generateConversationalReply({
        model: puterModel,
        userPrompt: promptText,
        founderName: turn.payload.founder_name,
        bio: turn.payload.bio,
        skillsText: turn.payload.skills_text,
        category: turn.payload.category,
        hoursPerWeek: turn.payload.available_hours,
        budgetUsd: turn.payload.budget_usd,
        horizonMonths: turn.payload.time_horizon_months,
        includeRootCause,
        history,
        beaconInsights: turn.beaconContext,
        pipelineResult: turn.pipelineResult,
        agentResult: turn.agentResult,
      });
      setPuterReady(true);
      setPuterNeedsAuth(false);
      patchTurnInSession(sessionId, turn.id, {
        llmReply: reply.text,
        llmModel: reply.modelUsed,
        llmError: undefined,
        llmAuthRequired: false,
      });
      persistReplyToHarnessDb(sessionId, turn.id, reply.text, reply.modelUsed);
    } catch (err) {
      const authNeeded = err instanceof PuterAuthError;
      const errMsg = err instanceof Error ? err.message : "Puter.js LLM call failed.";
      if (authNeeded) setPuterNeedsAuth(true);
      const fallback = buildDeterministicFallbackReply({
        userMessage: promptText,
        founderName: turn.payload.founder_name,
        category: turn.payload.category,
        includeRootCause,
        pipelineResult: turn.pipelineResult,
        agentResult: turn.agentResult,
        assistantPreamble: turn.assistantPreamble,
      });
      const label = authNeeded ? "Puter Sign-In Required (Fallback shown)" : "Harness Fallback";
      patchTurnInSession(sessionId, turn.id, {
        llmReply: fallback,
        llmModel: label,
        llmError: errMsg,
        llmAuthRequired: authNeeded,
      });
      persistReplyToHarnessDb(sessionId, turn.id, fallback, label);
    } finally {
      setRunning(undefined);
    }
  }

  async function connectPuterAndRetry(turn: ConversationTurn) {
    try {
      if (turn.llmAuthRequired) {
        await signInToPuter();
      }
      setPuterNeedsAuth(false);
      setPuterReady(true);
      const sid = activeSessionId;
      if (sid) {
        const hist = turns
          .filter((t) => t.id !== turn.id)
          .map((t) => ({ user: t.userMessage ?? t.payload.skills_text, assistant: t.llmReply }));
        await synthesizePuterForTurn(sid, turn, hist);
      }
    } catch (error) {
      setPipelineError(error instanceof Error ? error.message : "Could not connect Puter.js.");
    }
  }

  async function executeDiscovery(
    payload: Payload,
    runMode: RunMode,
    confirmCheckpoint = false,
    existingTurnId?: string,
    toolsOverride?: string[],
    userPromptText?: string
  ) {
    const toolsToUse = toolsOverride ?? selectedTools;
    const promptForChat = userPromptText ?? payload.skills_text;
    const priorHistory = turns
      .filter((t) => t.id !== existingTurnId)
      .map((t) => ({ user: t.userMessage ?? t.payload.skills_text, assistant: t.llmReply }));
    const latestPipeline = [...turns].reverse().find((t) => t.pipelineResult)?.pipelineResult;
    const latestAgent = [...turns].reverse().find((t) => t.agentResult)?.agentResult;

    setPipelineError("");
    setConstraintsOpen(false);
    setMentionOpen(false);

    const targetHarness =
      runMode === "agent"
        ? "mcp_react_agent"
        : runMode === "pipeline"
          ? "opportunity_pipeline"
          : runMode === "chat"
            ? "puter_chat"
            : "auto";

    const runKind = runMode === "chat" ? "llm" : runMode === "agent" ? "agent" : confirmCheckpoint ? "memo" : "analysis";
    setRunning(runKind);

    try {
      const turnId = existingTurnId ?? `turn-${Date.now()}`;
      const sessionId = activeSessionId ?? `sess-${Date.now()}`;
      const harnessRes = await api<HarnessRunApiResponse>("harness/run", {
        method: "POST",
        headers: { ...workspaceHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: sessionId,
          turn_id: turnId,
          message: promptForChat,
          founder_name: payload.founder_name,
          bio: payload.bio,
          skills_text: payload.skills_text,
          category: payload.category,
          available_hours: payload.available_hours,
          budget_usd: payload.budget_usd,
          time_horizon_months: payload.time_horizon_months,
          target_harness: targetHarness,
          selected_tools: toolsToUse,
          confirm_checkpoint: confirmCheckpoint,
          hitl_decision: confirmCheckpoint ? "approve" : undefined,
          use_llm: useLlm,
          attach_mcp: true,
        }),
      });

      const resolvedMode: RunMode =
        harnessRes.selected_harness === "mcp_react_agent"
          ? "agent"
          : harnessRes.selected_harness === "puter_chat"
            ? "chat"
            : "pipeline";

      if (harnessRes.status === "AWAITING_HITL") {
        const pendingTurn: ConversationTurn = {
          id: harnessRes.turn_id,
          mode: resolvedMode,
          useLlm,
          selectedTools: toolsToUse,
          checkpointApproved: false,
          hitlState: "pending",
          userMessage: promptForChat,
          routing: harnessRes.routing,
          beaconContext: harnessRes.beacon_context,
          assistantPreamble: harnessRes.assistant_preamble,
          payload,
        };
        const title = `${readable(payload.category)} · HITL Approval`;
        upsertSessionTurn(title, pendingTurn, Boolean(existingTurnId), harnessRes.session_id);
        setSelectedTurnId(harnessRes.turn_id);
        setProfile((prev) => ({ ...prev, skills_text: "" }));
        setRunning(undefined);
        return;
      }

      const newTurn: ConversationTurn = {
        id: harnessRes.turn_id,
        mode: resolvedMode,
        useLlm,
        selectedTools: toolsToUse,
        checkpointApproved: confirmCheckpoint,
        hitlState: confirmCheckpoint ? "approved" : undefined,
        userMessage: promptForChat,
        routing: harnessRes.routing,
        beaconContext: harnessRes.beacon_context,
        assistantPreamble: harnessRes.assistant_preamble,
        payload,
        pipelineResult: harnessRes.pipeline_result ?? undefined,
        agentResult: harnessRes.agent_result ?? undefined,
      };

      const title =
        harnessRes.pipeline_result?.scorecard?.opportunity_name ??
        harnessRes.pipeline_result?.founder_decision_memo?.primary_opportunity_title ??
        (harnessRes.selected_harness === "mcp_react_agent"
          ? `${readable(payload.category)} · MCP Agent`
          : `${promptForChat.slice(0, 38)}${promptForChat.length > 38 ? "..." : ""}`);

      const sid = upsertSessionTurn(title, newTurn, Boolean(existingTurnId), harnessRes.session_id);
      setSelectedTurnId(harnessRes.turn_id);
      if (harnessRes.pipeline_result) {
        setArtifactTab("overview");
        setArtifactOpen(true);
      } else if (harnessRes.agent_result) {
        setAgentArtifactTab("outputs");
        setArtifactOpen(true);
      }
      setProfile((prev) => ({ ...prev, skills_text: "" }));

      // For chat turns without a new artifact, include prior artifact context for grounded Puter answers
      await synthesizePuterForTurn(
        sid,
        {
          ...newTurn,
          pipelineResult: newTurn.pipelineResult ?? latestPipeline,
          agentResult: newTurn.agentResult ?? latestAgent,
        },
        priorHistory
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        clearWorkspace();
        setAuthError("Your session expired. Sign in to continue.");
      } else {
        setPipelineError(error instanceof Error ? error.message : "Could not run the analysis.");
      }
      setRunning(undefined);
    }
  }

  function declineTurn(turnId: string, note: string) {
    const targetTurn = turns.find((t) => t.id === turnId);
    const now = new Date().toISOString();
    const nextSessions = sessions.map((session) => {
      if (session.id !== activeSessionId) return session;
      return {
        ...session,
        updatedAt: now,
        turns: session.turns.map((item) =>
          item.id === turnId
            ? {
                ...item,
                checkpointApproved: false,
                hitlState: "declined" as const,
                hitlDeclineNote: note,
              }
            : item
        ),
      };
    });
    persistSessions(nextSessions);

    if (activeSessionId && targetTurn) {
      void api("harness/run", {
        method: "POST",
        headers: { ...workspaceHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: activeSessionId,
          turn_id: turnId,
          message: targetTurn.userMessage ?? targetTurn.payload.skills_text,
          founder_name: targetTurn.payload.founder_name,
          bio: targetTurn.payload.bio,
          skills_text: targetTurn.payload.skills_text,
          category: targetTurn.payload.category,
          available_hours: targetTurn.payload.available_hours,
          budget_usd: targetTurn.payload.budget_usd,
          time_horizon_months: targetTurn.payload.time_horizon_months,
          target_harness: targetTurn.mode === "agent" ? "mcp_react_agent" : "auto",
          selected_tools: targetTurn.selectedTools,
          hitl_decision: "decline",
        }),
      }).catch(() => {});
    }
  }

  function submitComposer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const founderName = (profile.founder_name || user?.full_name || "Founder").trim();
    const cleanedMessage = profile.skills_text.replace(/(?:^|\s)@[a-zA-Z0-9_-]*$/, "").trim();
    const priorSkills = turns[turns.length - 1]?.payload.skills_text ?? "";
    const effectiveSkills =
      mode === "chat"
        ? priorSkills || cleanedMessage || "teaching, problem solving, guides"
        : cleanedMessage || priorSkills || (selectedTools.length > 0 ? "problem solving, guides, checklists" : "");
    const userPrompt = cleanedMessage || effectiveSkills;
    const bio =
      profile.bio.trim() ||
      userAuthority?.bio ||
      turns[turns.length - 1]?.payload.bio ||
      "Independent builder turning real skills into helpful assets";

    if (!userPrompt) {
      setPipelineError("Write a message, describe your skills, or load a tool with @ before sending.");
      return;
    }

    const submittedPayload: Payload = {
      ...profile,
      founder_name: founderName,
      bio,
      skills_text: effectiveSkills,
    };

    void executeDiscovery(submittedPayload, mode, false, undefined, undefined, userPrompt);
  }

  function handleTextareaKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (mentionOpen && filteredMentionTools.length > 0) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setMentionIndex((idx) => (idx + 1) % filteredMentionTools.length);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setMentionIndex((idx) => (idx - 1 + filteredMentionTools.length) % filteredMentionTools.length);
        return;
      }
      if ((event.key === "Enter" || event.key === "Tab") && !event.shiftKey) {
        event.preventDefault();
        const picked = filteredMentionTools[mentionIndex] ?? filteredMentionTools[0];
        if (picked) selectToolFromMention(picked);
        return;
      }
    }

    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (!busy && categories.length > 0) {
        event.currentTarget.form?.requestSubmit();
      }
    }
  }

  function applyPreset(preset: (typeof starterPresets)[number]) {
    setProfile((prev) => ({
      ...prev,
      founder_name: prev.founder_name || user?.full_name || "Founder",
      category: categories.includes(preset.category) ? preset.category : prev.category,
      bio: preset.bio,
      skills_text: preset.skills_text,
    }));
    setPipelineError("");
  }

  if (!sessionChecked) {
    return (
      <main className={styles.sessionCheck}>
        <div role="status">
          <LoaderCircle size={19} aria-hidden="true" /> Opening workspace...
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <SignIn
        register={register}
        busy={authBusy}
        error={authError}
        options={authOptions}
        onSubmit={authenticate}
        onModeChange={() => {
          setRegister(!register);
          setAuthError("");
        }}
      />
    );
  }

  // The Authority profile is the source of truth for the display name so edits made on the
  // Authority page show up everywhere in the workspace, not just in the composer payload.
  const displayName =
    (userAuthority?.founder_name || profile.founder_name || user.full_name || "").trim() || "Founder";
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
  const firstName = displayName.split(/\s+/)[0] || "Founder";
  const canApprove = user.scopes.includes("memo:approve");
  const showArtifactPane = Boolean(activeTurn && artifactOpen && (activeTurn.pipelineResult || activeTurn.agentResult));
  const activeTurnSaved = activeTurn ? vaultItems.some((item) => item.turnId === activeTurn.id) : false;

  function renderLlmFooter(turn: ConversationTurn, icon: "bot" | "chat" = "bot") {
    return (
      <div className={styles.turnActionsRow} style={{ marginTop: "8px" }}>
        {turn.routing && (
          <span className={styles.llmSourceTag} title={turn.routing.reason}>
            <Compass size={12} aria-hidden="true" />
            <span>
              Switch: {turn.routing.intent} → {turn.routing.selected_harness}
            </span>
          </span>
        )}
        {turn.llmModel && (
          <span className={styles.llmSourceTag}>
            {icon === "chat" ? <MessageSquare size={12} aria-hidden="true" /> : <Bot size={12} aria-hidden="true" />}
            <span>{turn.llmModel}</span>
          </span>
        )}
        {turn.llmError && (
          <span style={{ fontSize: "0.75rem", color: "#8c2841" }} title={turn.llmError}>
            ({turn.llmError})
          </span>
        )}
        {(turn.llmAuthRequired || turn.llmError) && (
          <button
            type="button"
            className="button button-outline"
            style={{ minHeight: "28px", padding: "2px 10px", fontSize: "0.75rem" }}
            onClick={() => void connectPuterAndRetry(turn)}
          >
            {turn.llmAuthRequired ? "Connect Puter.js for AI Reply" : "Retry Puter.js"}
          </button>
        )}
      </div>
    );
  }

  function renderComposer(docked: boolean) {
    return (
      <div className={styles.composerForm} ref={composerWrapRef}>
        {mentionOpen && (
          <div
            className={`${styles.mentionPopover} ${!docked ? styles.mentionPopoverDown : ""}`}
            role="listbox"
            aria-label="Load tools into chat"
          >
            <div className={styles.mentionHeader}>
              <span className={styles.mentionTitle}>
                <AtSign size={14} aria-hidden="true" />
                <span>Load tools into chat {mentionQuery ? `· "${mentionQuery}"` : ""}</span>
              </span>
              <div className={styles.mentionTabs} role="group" aria-label="Filter tools">
                <button
                  type="button"
                  className={mentionFilter === "all" ? styles.mentionTabActive : styles.mentionTab}
                  onClick={() => {
                    setMentionFilter("all");
                    setMentionIndex(0);
                  }}
                >
                  All ({toolsList.length})
                </button>
                <button
                  type="button"
                  className={mentionFilter === "hitl" ? styles.mentionTabActive : styles.mentionTab}
                  onClick={() => {
                    setMentionFilter("hitl");
                    setMentionIndex(0);
                  }}
                >
                  Human-in-the-Loop ({hitlToolsCatalog.length})
                </button>
              </div>
            </div>

            <div className={styles.mentionList}>
              {filteredMentionTools.length === 0 ? (
                <p className={styles.recentsEmpty}>No matching tools found.</p>
              ) : (
                filteredMentionTools.map((tool, idx) => {
                  const isSelected = idx === mentionIndex;
                  const alreadyLoaded = selectedTools.includes(tool.name);
                  return (
                    <button
                      key={`${tool.source}-${tool.name}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={isSelected ? styles.mentionOptionActive : styles.mentionOption}
                      onClick={() => selectToolFromMention(tool)}
                    >
                      <div className={styles.mentionOptionTop}>
                        <strong>@{tool.name}</strong>
                        <span className={styles.mentionSourceTag}>{tool.source}</span>
                        {tool.requires_human_in_the_loop && (
                          <span className={styles.hitlBadge}>
                            <ShieldAlert size={11} aria-hidden="true" />
                            Human-in-the-Loop
                          </span>
                        )}
                        {alreadyLoaded && <span className={styles.mentionSourceTag}>Loaded</span>}
                      </div>
                      <span className={styles.mentionDesc}>{tool.description}</span>
                      {tool.requires_human_in_the_loop && tool.hitl_reason && (
                        <span className={styles.mentionHitlNote}>Requires approval: {tool.hitl_reason}</span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        {constraintsOpen && (
          <div className={styles.constraintsPopover} role="dialog" aria-label="Founder constraints">
            <div className={styles.popoverHeader}>
              <strong>Founder constraints &amp; identity</strong>
              <button
                type="button"
                className={styles.iconButton}
                onClick={() => setConstraintsOpen(false)}
                aria-label="Close constraints"
              >
                <X size={15} />
              </button>
            </div>
            <div className={styles.popoverGrid}>
              <label className={styles.popoverField}>
                Founder name
                <input
                  required
                  maxLength={100}
                  value={profile.founder_name}
                  onChange={(e) => update("founder_name", e.target.value)}
                />
              </label>
              <label className={styles.popoverField}>
                Hours / week
                <input
                  required
                  type="number"
                  min={1}
                  max={100}
                  step="any"
                  value={Number.isNaN(profile.available_hours) ? "" : profile.available_hours}
                  onChange={(e) => update("available_hours", e.target.valueAsNumber)}
                />
              </label>
              <label className={styles.popoverField}>
                Budget (USD)
                <input
                  required
                  type="number"
                  min={0}
                  step="any"
                  value={Number.isNaN(profile.budget_usd) ? "" : profile.budget_usd}
                  onChange={(e) => update("budget_usd", e.target.valueAsNumber)}
                />
              </label>
              <label className={styles.popoverField}>
                Horizon (months)
                <input
                  required
                  type="number"
                  min={1}
                  max={60}
                  step={1}
                  value={Number.isNaN(profile.time_horizon_months) ? "" : profile.time_horizon_months}
                  onChange={(e) => update("time_horizon_months", e.target.valueAsNumber)}
                />
              </label>
            </div>
          </div>
        )}

        <form className={styles.composerCard} onSubmit={submitComposer} aria-label="Opportunity discovery composer">
          <div className={styles.bioRow}>
            <label htmlFor={docked ? "bio-docked" : "bio-home"} className={styles.bioLabel}>
              Background
            </label>
            <input
              id={docked ? "bio-docked" : "bio-home"}
              className={styles.bioInput}
              disabled={busy}
              value={profile.bio}
              placeholder="e.g. Senior Python engineer experienced in B2B automation and APIs"
              onChange={(e) => update("bio", e.target.value)}
            />
          </div>

          <textarea
            ref={textareaRef}
            className={`${styles.promptTextarea} ${docked ? styles.promptTextareaDocked : ""}`}
            disabled={busy}
            value={profile.skills_text}
            onKeyDown={handleTextareaKeyDown}
            placeholder="Describe your skills or type @ to load tools into chat (e.g. @generate_sales_script, @generate_image, @generate_founder_decision_memo)..."
            onChange={handleSkillsChange}
          />

          {selectedTools.length > 0 && (
            <div className={styles.loadedToolsBar} aria-label="Loaded tools">
              {selectedTools.map((toolName) => {
                const toolMeta = toolsList.find((t) => t.name === toolName);
                const isHitl = Boolean(toolMeta?.requires_human_in_the_loop);
                return (
                  <span
                    key={toolName}
                    className={isHitl ? styles.loadedToolPillHitl : styles.loadedToolPill}
                    title={toolMeta?.hitl_reason ?? toolMeta?.description ?? toolName}
                  >
                    {isHitl ? <ShieldAlert size={12} aria-hidden="true" /> : <Wrench size={12} aria-hidden="true" />}
                    <span>@{toolName}</span>
                    {isHitl && <small>(HITL)</small>}
                    <button
                      type="button"
                      className={styles.loadedToolRemove}
                      aria-label={`Remove ${toolName}`}
                      onClick={() => removeLoadedTool(toolName)}
                    >
                      <X size={11} />
                    </button>
                  </span>
                );
              })}
            </div>
          )}

          {loadedHitlTools.length > 0 && (
            <div className={styles.hitlComposerBanner} role="note">
              <div className={styles.hitlComposerTitle}>
                <ShieldAlert size={14} aria-hidden="true" />
                <span>Tools requiring Human-in-the-Loop ({loadedHitlTools.length})</span>
              </div>
              <ul className={styles.hitlComposerList}>
                {loadedHitlTools.map((tool) => (
                  <li key={tool.name}>
                    <code>@{tool.name}</code> — {tool.hitl_reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className={styles.composerToolbar}>
            <div className={styles.composerChips}>
              <button
                type="button"
                className={`${styles.chipButton} ${mentionOpen ? styles.chipButtonActive : ""}`}
                onClick={openMentionManually}
                disabled={busy}
                title="Load tools or inspect Human-in-the-Loop tools (@)"
              >
                <AtSign size={13} aria-hidden="true" />
                <span>
                  Tools{selectedTools.length > 0 ? ` (${selectedTools.length})` : ""}
                  {hitlToolsCatalog.length > 0 ? ` · ${hitlToolsCatalog.length} HITL` : ""}
                </span>
              </button>

              <label className={styles.chipSelectWrap} title="Focus domain">
                <Layers size={13} aria-hidden="true" />
                <select
                  className={styles.chipSelect}
                  aria-label="Focus domain"
                  disabled={busy}
                  value={categories.includes(profile.category) ? profile.category : ""}
                  onChange={(e) => update("category", e.target.value)}
                >
                  {categories.length === 0 && (
                    <option value="">{categoryError ? "Unavailable" : "Loading..."}</option>
                  )}
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {userAuthority && userAuthority.category === cat
                        ? `👑 ${userAuthority.category_label}`
                        : humanCategoryLabel(cat)}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                className={`${styles.chipButton} ${constraintsOpen ? styles.chipButtonActive : ""}`}
                onClick={() => {
                  setMentionOpen(false);
                  setConstraintsOpen((open) => !open);
                }}
                disabled={busy}
                title="Adjust hours, budget, horizon, and founder name"
              >
                <SlidersHorizontal size={13} aria-hidden="true" />
                <span>
                  {Number.isFinite(profile.available_hours) ? `${profile.available_hours}h` : "?h"} ·{" "}
                  {Number.isFinite(profile.budget_usd) ? currency.format(profile.budget_usd) : "$?"} ·{" "}
                  {Number.isFinite(profile.time_horizon_months) ? `${profile.time_horizon_months}mo` : "?mo"}
                </span>
              </button>

              <div className={styles.modeSegment} role="group" aria-label="Execution harness">
                <div className={styles.hoverTipWrap}>
                  <button
                    type="button"
                    aria-pressed={mode === "auto"}
                    disabled={busy}
                    title="Auto (Switch Router): Picks Puter Chat for greetings/Q&A, MCP Agent for @tools, or 13-Agent Pipeline for skills."
                    onClick={() => setMode("auto")}
                  >
                    Auto
                  </button>
                  <div className={styles.hoverTip} role="tooltip">
                    <strong>Auto (Switch Intent Router)</strong>
                    Automatically picks Chat for greetings/questions, MCP Agent for @tools, or the 13-Agent Pipeline when you list skills.
                  </div>
                </div>
                <div className={styles.hoverTipWrap}>
                  <button
                    type="button"
                    aria-pressed={mode === "pipeline"}
                    disabled={busy}
                    title="Pipeline: Runs the 13-agent deterministic scorecard, dual evidence graph, Hormozi offers, and Founder Memo."
                    onClick={() => setMode("pipeline")}
                  >
                    Pipeline
                  </button>
                  <div className={styles.hoverTip} role="tooltip">
                    <strong>13-Agent Discovery Pipeline</strong>
                    Triangulates evidence, builds dual obstacle-capability graphs, scores 10 dimensions, and builds a 3-tier offer.
                  </div>
                </div>
                <div className={styles.hoverTipWrap}>
                  <button
                    type="button"
                    aria-pressed={mode === "agent"}
                    disabled={busy}
                    title="MCP Agent: Runs @-loaded native & MCP tools step-by-step with Human-in-the-Loop gating."
                    onClick={() => setMode("agent")}
                  >
                    MCP Agent
                  </button>
                  <div className={styles.hoverTip} role="tooltip">
                    <strong>Live MCP ReAct Agent</strong>
                    Runs @-loaded tools step-by-step (like @extract_obstacle_chain or @generate_image) with HITL Approve/Decline.
                  </div>
                </div>
                <div className={styles.hoverTipWrap}>
                  <button
                    type="button"
                    aria-pressed={mode === "chat"}
                    disabled={busy}
                    title="Chat: Talk directly with Puter.js LLM in buyer language using your session context & Beacon memory."
                    onClick={() => setMode("chat")}
                  >
                    Chat
                  </button>
                  <div className={styles.hoverTip} role="tooltip">
                    <strong>Conversational Puter.js Chat</strong>
                    Back-and-forth co-founder dialogue in plain buyer language grounded in your session artifacts and Beacon memory.
                  </div>
                </div>
              </div>

              <label
                className={`${styles.chipSelectWrap} ${
                  !puterEnabled
                    ? ""
                    : puterNeedsAuth
                      ? styles.puterChipAuth
                      : puterReady
                        ? styles.puterChipReady
                        : ""
                }`}
                title="Puter.js client LLM model for conversational responses"
              >
                <Bot size={13} aria-hidden="true" />
                <select
                  className={styles.chipSelect}
                  aria-label="Puter.js LLM model"
                  disabled={busy}
                  value={puterEnabled ? puterModel : "off"}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "off") {
                      setPuterEnabled(false);
                    } else {
                      setPuterEnabled(true);
                      setPuterModel(val);
                    }
                  }}
                >
                  {puterModelsList.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                  <option value="off">Puter LLM: Off</option>
                </select>
              </label>

              <div className={styles.hoverTipWrap}>
                <button
                  type="button"
                  className={`${styles.chipButton} ${includeRootCause ? styles.chipButtonActive : ""}`}
                  onClick={() => setIncludeRootCause((v) => !v)}
                  disabled={busy}
                  title="Optional: 🔍❓ Find Root & Symptoms of the problem in buyer language"
                >
                  <span>
                    {includeRootCause
                      ? "🔍❓ Find Root & Symptoms: On"
                      : "🔍❓ Find Root & Symptoms: Off"}
                  </span>
                </button>
                <div className={styles.hoverTip} role="tooltip">
                  <strong>🔍❓ Find Root &amp; Symptoms</strong>
                  When On, responses diagnose buyer symptoms and the underlying root cause in everyday buyer language.
                </div>
              </div>

              {mode === "agent" && (
                <button
                  type="button"
                  className={`${styles.chipButton} ${useLlm ? styles.chipButtonActive : ""}`}
                  onClick={() => setUseLlm((v) => !v)}
                  disabled={busy}
                  title="Toggle local Ollama LLM reasoning inside backend MCP loop"
                >
                  <Cpu size={13} aria-hidden="true" />
                  <span>{useLlm ? "Ollama: On" : "Ollama: Off"}</span>
                </button>
              )}
            </div>

            <button
              className={styles.sendBtn}
              type="submit"
              disabled={busy || categories.length === 0}
              aria-label={busy ? "Running analysis" : "Run discovery"}
              title="Run discovery (Enter)"
            >
              {busy ? (
                <LoaderCircle size={16} className={styles.spin} aria-hidden="true" />
              ) : (
                <ArrowUp size={16} aria-hidden="true" />
              )}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className={styles.shellApp}>
      <a href="#workspace-main" className="skip-link">
        Skip to workspace
      </a>

      {sidebarOpen && (
        <div
          className={styles.sidebarBackdrop}
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Collapsible Sidebar */}
      <aside
        className={`${styles.sidebar} ${!sidebarOpen ? styles.sidebarCollapsed : ""}`}
        aria-label="Workspace navigation and history"
      >
        <div className={styles.sidebarTop}>
          <Brand />
          <button
            type="button"
            className={styles.iconButton}
            onClick={() => setSidebarOpen(false)}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <PanelLeftClose size={17} />
          </button>
        </div>

        <button
          type="button"
          className={styles.newChatBtn}
          onClick={startNewSession}
          disabled={busy}
        >
          <SquarePen size={16} aria-hidden="true" />
          <span>New discovery</span>
        </button>

        <nav className={styles.sidebarLinks} aria-label="Workspace destinations">
          <Link href="/vault" className={styles.sidebarNavLink}>
            <span aria-hidden="true">🎁</span>
            <span>Vault</span>
            {vaultItems.length > 0 && <span className={styles.sidebarBadge}>{vaultItems.length}</span>}
          </Link>
          <Link href="/customers" className={styles.sidebarNavLink}>
            <ShinyHeart size={15} />
            <span>Serve Your Customers</span>
            {customersList.length > 0 && <span className={styles.sidebarBadge}>{customersList.length}</span>}
          </Link>
          <Link href="/integrations" className={styles.sidebarNavLink}>
            <span aria-hidden="true">🔌</span>
            <span>Integrations</span>
          </Link>
          <Link href="/authority" className={styles.sidebarNavLink}>
            <span aria-hidden="true">👑</span>
            <span>Authority</span>
          </Link>
          <Link href="/sales-lab" className={styles.sidebarNavLink}>
            <span aria-hidden="true">🎯</span>
            <span>Sales Page Lab</span>
          </Link>
          <Link href="/learning" className={styles.sidebarNavLink}>
            <span aria-hidden="true">📓</span>
            <span>Learning module</span>
          </Link>
          <Link href="/" className={styles.sidebarNavLink}>
            <ColorHouse size={15} />
            <span>Landing overview</span>
          </Link>
        </nav>

        <div className={styles.recentsSection}>
          <button
            type="button"
            className={styles.recentsToggleBtn}
            onClick={() => setRecentsVisible((v) => !v)}
            aria-expanded={recentsVisible}
          >
            <span className={styles.recentsHeading}>
              Recents {sessions.length > 0 ? `(${sessions.length})` : ""}
            </span>
            <span className={styles.recentsToggleMeta}>
              {recentsVisible ? <EyeOff size={13} aria-hidden="true" /> : <Eye size={13} aria-hidden="true" />}
              <span>{recentsVisible ? "Hide" : "Show"}</span>
              {recentsVisible ? (
                <ChevronDown size={13} aria-hidden="true" />
              ) : (
                <ChevronRight size={13} aria-hidden="true" />
              )}
            </span>
          </button>
          {recentsVisible && (
            <div className={styles.recentsList}>
              {sessions.length === 0 ? (
                <p className={styles.recentsEmpty}>
                  Your opportunity analyses and MCP agent traces appear here.
                </p>
              ) : (
                sessions.map((session) => {
                  const lastTurn = session.turns[session.turns.length - 1];
                  const score = lastTurn?.pipelineResult?.scorecard?.composite_score;
                  const isActive = session.id === activeSessionId;
                  return (
                    <div
                      key={session.id}
                      className={`${styles.recentItem} ${isActive ? styles.recentItemActive : ""}`}
                    >
                      <button
                        type="button"
                        className={styles.recentSelect}
                        onClick={() => selectRecentSession(session)}
                      >
                        <span className={styles.recentTitle}>{session.title}</span>
                        <span className={styles.recentMeta}>
                          <span>
                            {lastTurn?.mode === "agent"
                              ? "MCP Agent"
                              : lastTurn?.mode === "chat"
                                ? "Puter Chat"
                                : "Pipeline"}
                          </span>
                          {typeof score === "number" && <span>· {score.toFixed(0)}/100</span>}
                        </span>
                      </button>
                      <button
                        type="button"
                        className={styles.recentDelete}
                        aria-label={`Delete ${session.title}`}
                        onClick={() => deleteSession(session.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        <div className={styles.sidebarFooter}>
          <div className={styles.accountChip}>
            <span className={styles.avatar} aria-hidden="true">
              {initials}
            </span>
            <div className={styles.accountMeta}>
              <span className={styles.accountName}>{displayName}</span>
              <span className={styles.accountRole}>Founder workspace</span>
            </div>
          </div>
          <button
            type="button"
            className={styles.signOutBtn}
            disabled={busy || authBusy}
            onClick={signOut}
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      {/* Main Conversational Stage + Right Artifact Split Pane */}
      <div className={styles.workspaceSplit}>
        <main id="workspace-main" className={styles.stage}>
          <header className={styles.topBar}>
            <div className={styles.topBarLeft}>
              {!sidebarOpen && (
                <button
                  type="button"
                  className={styles.iconButton}
                  onClick={() => setSidebarOpen(true)}
                  aria-label="Open sidebar"
                  title="Open sidebar"
                >
                  <PanelLeft size={17} />
                </button>
              )}
              <div className={styles.sessionTitleWrap}>
                <span className={styles.sessionTitle}>
                  {activeSession?.title ?? "New discovery"}
                </span>
                <span className={styles.modeBadge}>
                  {mode === "auto"
                    ? "Harness Router (Switch)"
                    : mode === "agent"
                      ? "MCP ReAct Agent"
                      : mode === "chat"
                        ? "Puter.js LLM Chat"
                        : "13-Agent Pipeline"}
                </span>
              </div>
            </div>

            <div className={styles.topBarRight}>
              <Link href="/vault" className={styles.topBarBtn} title="Open Gift Opportunity Vault">
                <span aria-hidden="true">🎁</span>
                <span>Vault{vaultItems.length > 0 ? ` (${vaultItems.length})` : ""}</span>
              </Link>
              <Link href="/customers" className={styles.topBarBtn} title="Store customer profiles, pain points, symptoms & root causes">
                <ShinyHeart size={14} />
                <span>Serve Your Customers{customersList.length > 0 ? ` (${customersList.length})` : ""}</span>
              </Link>
              <Link href="/integrations" className={styles.topBarBtn} title="Toggle WhatsApp, Instagram, Telegram, Gmail, Substack, Reddit & LinkedIn">
                <span aria-hidden="true">🔌</span>
                <span>Integrations</span>
              </Link>
              <Link href="/authority" className={styles.topBarBtn} title="Set up founder authority, intake breakdown & capability intersections">
                <span aria-hidden="true">👑</span>
                <span>Authority</span>
              </Link>
              <Link href="/sales-lab" className={styles.topBarBtn} title="Refine Sales Emoji Experiments & generate compounding-asset sales scripts">
                <span aria-hidden="true">🎯</span>
                <span>Sales Page Lab</span>
              </Link>
              <button
                type="button"
                className={styles.topBarBtn}
                onClick={() => void loadBeaconTelemetry()}
                title="View Switch routing & Agent-Beacon cross-harness memory"
              >
                <Sparkles size={14} aria-hidden="true" />
                <span>Beacon</span>
              </button>
              <button
                type="button"
                className={styles.topBarBtn}
                onClick={() => void loadConnectors(mcpAttached)}
              >
                <Wrench size={14} aria-hidden="true" />
                <span>Skills &amp; MCP</span>
              </button>
              <ThemeToggleButton className={styles.topBarBtn} />
              {activeTurn && (
                <button
                  type="button"
                  className={`${styles.topBarBtn} ${showArtifactPane ? styles.topBarBtnActive : ""}`}
                  onClick={() => setArtifactOpen((open) => !open)}
                >
                  <PanelRight size={14} aria-hidden="true" />
                  <span>Artifact</span>
                </button>
              )}
            </div>
          </header>

          {categoryError && (
            <div style={{ padding: "10px 20px 0" }}>
              <div className={styles.error} role="alert">
                <AlertCircle size={16} />
                <span>{categoryError}</span>
                <button
                  type="button"
                  className="button button-outline"
                  style={{ marginLeft: "auto", minHeight: "30px", padding: "3px 10px" }}
                  onClick={() => setCategoryAttempt((a) => a + 1)}
                >
                  Retry
                </button>
              </div>
            </div>
          )}

          {!hasConversation ? (
            <section className={styles.emptyStage} aria-label="Start a new opportunity discovery">
              <div className={styles.emptyInner}>
                <div className={styles.greetingRow}>
                  <span className={styles.greetingMark} aria-hidden="true">
                    <Compass size={21} />
                  </span>
                  <h1>
                    {getGreeting()}, {firstName}
                  </h1>
                  <p>
                    Explore buyer friction, type <code>@</code> to load tools into chat, and save findings
                    to your Vault.
                  </p>
                </div>

                {pipelineError && (
                  <p role="alert" className={styles.error} style={{ width: "100%", marginBottom: "12px" }}>
                    <AlertCircle size={16} />
                    <span>{pipelineError}</span>
                  </p>
                )}

                {renderComposer(false)}

                {userAuthority ? (
                  <div className={styles.starterRow} aria-label="Your personalized authority setup">
                    <button
                      type="button"
                      className={styles.starterChip}
                      onClick={() =>
                        setProfile((prev) => ({
                          ...prev,
                          founder_name: userAuthority.founder_name || prev.founder_name,
                          bio: userAuthority.bio || prev.bio,
                          skills_text: userAuthority.skills_text || prev.skills_text,
                          category: userAuthority.category || prev.category,
                          available_hours: userAuthority.available_hours || prev.available_hours,
                          budget_usd: userAuthority.budget_usd ?? prev.budget_usd,
                          time_horizon_months: userAuthority.time_horizon_months || prev.time_horizon_months,
                        }))
                      }
                    >
                      <span aria-hidden="true">👑</span>
                      <div>
                        <strong>
                          {userAuthority.founder_name || displayName} · {userAuthority.authority_title}
                        </strong>
                        <span>{userAuthority.skills_text}</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      className={styles.starterChip}
                      onClick={() => void openAuthorityGateLatest(userAuthority)}
                    >
                      <SquarePen size={15} aria-hidden="true" />
                      <div>
                        <strong>Edit setup answers</strong>
                        <span>Reopen the questionnaire, filled in from your Authority page</span>
                      </div>
                    </button>
                    <Link href="/authority" className={styles.starterChip}>
                      <Sparkles size={15} aria-hidden="true" />
                      <div>
                        <strong>Edit my Authority breakdown</strong>
                        <span>Update your background, skills &amp; intersections</span>
                      </div>
                    </Link>
                  </div>
                ) : (
                  <div className={styles.starterRow} aria-label="Set up your workspace">
                    <button
                      type="button"
                      className={styles.starterChip}
                      onClick={() => void openAuthorityGateLatest(userAuthority)}
                    >
                      <span aria-hidden="true">👑</span>
                      <div>
                        <strong>Answer Setup Questionnaire</strong>
                        <span>Builds your Authority &amp; tailors the workspace to you</span>
                      </div>
                    </button>
                    {starterPresets.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        className={styles.starterChip}
                        onClick={() => applyPreset(preset)}
                      >
                        <Sparkles size={15} aria-hidden="true" />
                        <div>
                          <strong>{preset.label}</strong>
                          <span>{preset.summary}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>
          ) : (
            <div className={styles.threadArea}>
              <div className={styles.threadScroll}>
                <div className={styles.threadRail}>
                  {turns.map((turn) => {
                    const pRes = turn.pipelineResult;
                    const aRes = turn.agentResult;
                    const generatedImage = getGeneratedImageOutput(aRes);
                    const generatedSalesScript = getGeneratedSalesScriptOutput(aRes);
                    const isTurnSelected = activeTurn?.id === turn.id && showArtifactPane;
                    const isSaved = vaultItems.some((item) => item.turnId === turn.id);

                    const turnUsedToolNames = aRes
                      ? Array.from(
                          new Set([
                            ...turn.selectedTools,
                            ...aRes.traces.map((t) => t.tool_name).filter((n): n is string => Boolean(n)),
                          ])
                        )
                      : turn.selectedTools;

                    const turnHitlTools = turnUsedToolNames
                      .map((name) => toolsList.find((t) => t.name === name))
                      .filter((t): t is ToolSummary => Boolean(t?.requires_human_in_the_loop));

                    return (
                      <div key={turn.id} style={{ display: "grid", gap: "18px" }}>
                        {/* User Prompt Bubble */}
                        <div className={styles.userTurn}>
                          <div className={styles.userBubble}>
                            <div className={styles.userBubbleHeader}>
                              <span>{turn.payload.founder_name}</span>
                              <span>·</span>
                              <span>{readable(turn.payload.category)}</span>
                            </div>
                            <p>{turn.userMessage ?? turn.payload.skills_text}</p>
                            <div className={styles.userBubbleBio}>{turn.payload.bio}</div>
                            <div className={styles.userTagRow}>
                              <span className={styles.userTag}>
                                {turn.payload.available_hours} h/wk
                              </span>
                              <span className={styles.userTag}>
                                {currency.format(turn.payload.budget_usd)} budget
                              </span>
                              <span className={styles.userTag}>
                                {turn.payload.time_horizon_months} mo horizon
                              </span>
                              <span className={styles.userTag}>
                                {turn.mode === "agent"
                                  ? "MCP Agent"
                                  : turn.mode === "chat"
                                    ? "Puter Chat"
                                    : "Pipeline"}
                              </span>
                              {turn.selectedTools.map((toolName) => (
                                <span key={toolName} className={styles.userTag}>
                                  @{toolName}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Assistant Execution Turn */}
                        <div className={styles.assistantTurn}>
                          <span className={styles.assistantAvatar} aria-hidden="true">
                            <Compass size={16} />
                          </span>
                          <div className={styles.assistantBody}>
                            {/* Pre-execution Human-in-the-Loop Approve or Decline Gate */}
                            {!pRes && !aRes && turn.hitlState === "pending" && (
                              <div className={styles.chatCallout}>
                                <div className={styles.chatCalloutHeader}>
                                  <strong>
                                    <ShieldAlert size={16} aria-hidden="true" />
                                    Human-in-the-Loop Approval Required Before Processing
                                  </strong>
                                </div>
                                <p style={{ fontSize: "0.87rem", color: "#523326" }}>
                                  This request includes Human-in-the-Loop tool(s). Approve to execute the{" "}
                                  {turn.mode === "agent" ? "MCP ReAct Agent" : "13-Agent Pipeline"}, or decline to stop.
                                </p>
                                <ul className={styles.checkList}>
                                  {(turnHitlTools.length > 0
                                    ? turnHitlTools
                                    : turn.selectedTools.map((name) => ({
                                        name,
                                        source: "selected",
                                        hitl_reason: "Requires explicit founder confirmation before running.",
                                      }))
                                  ).map((tool) => (
                                    <li key={tool.name}>
                                      <ShieldAlert size={14} aria-hidden="true" />
                                      <span>
                                        <code>@{tool.name}</code> ({tool.source}) —{" "}
                                        {tool.hitl_reason ?? "Requires explicit founder confirmation."}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                                {canApprove ? (
                                  <div className={styles.hitlBtnRow}>
                                    <button
                                      type="button"
                                      className="button button-primary"
                                      disabled={busy}
                                      onClick={() =>
                                        void executeDiscovery(
                                          turn.payload,
                                          turn.mode,
                                          true,
                                          turn.id,
                                          turn.selectedTools
                                        )
                                      }
                                    >
                                      Approve &amp; Process
                                      <ArrowUpRight size={15} aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      className={styles.declineBtn}
                                      disabled={busy}
                                      onClick={() =>
                                        declineTurn(
                                          turn.id,
                                          "Declined by founder before processing. No HITL tools were executed."
                                        )
                                      }
                                    >
                                      <XCircle size={15} aria-hidden="true" />
                                      Decline
                                    </button>
                                  </div>
                                ) : (
                                  <p className={styles.muted}>
                                    Your account does not have permission (`memo:approve`) to approve HITL execution.
                                  </p>
                                )}
                              </div>
                            )}

                            {!pRes && !aRes && turn.hitlState === "declined" && (
                              <div className={`${styles.chatCallout} ${styles.chatCalloutDeclined}`}>
                                <div className={styles.chatCalloutHeader}>
                                  <strong>
                                    <XCircle size={16} aria-hidden="true" />
                                    Execution Declined
                                  </strong>
                                </div>
                                <p style={{ fontSize: "0.86rem", color: "#732338" }}>
                                  {turn.hitlDeclineNote ??
                                    "Declined at Human-in-the-Loop checkpoint. No actions were processed."}
                                </p>
                              </div>
                            )}
                            {/* Pipeline Execution Accordion */}
                            {pRes && (
                              <>
                                {Array.isArray(pRes.run_log) && pRes.run_log.length > 0 && (
                                  <details className={styles.traceBox}>
                                    <summary>
                                      <span className={styles.traceSummaryLeft}>
                                        <Sparkles size={14} aria-hidden="true" />
                                        <span>
                                          Ran {pRes.run_log.length} pipeline stages
                                          {pRes.from_cache ? " · Cached" : ""}
                                        </span>
                                      </span>
                                      <ChevronDown size={15} aria-hidden="true" />
                                    </summary>
                                    <div className={styles.traceList}>
                                      {pRes.run_log.map((entry, idx) => (
                                        <div key={idx} className={styles.traceLogLine}>
                                          <code>{String(idx + 1).padStart(2, "0")}</code>
                                          <span>{String(entry)}</span>
                                        </div>
                                      ))}
                                    </div>
                                  </details>
                                )}

                                <div className={styles.narrativeBlock}>
                                  <h3>
                                    {pRes.scorecard?.opportunity_name ??
                                      pRes.founder_decision_memo?.primary_opportunity_title ??
                                      "Opportunity analysis"}
                                  </h3>
                                  {turn.llmReply ? (
                                    <>
                                      <FormattedProse text={turn.llmReply} />
                                      {renderLlmFooter(turn, "bot")}
                                    </>
                                  ) : (
                                    <p>
                                      {pRes.scorecard
                                        ? `Scored ${pRes.scorecard.composite_score.toFixed(1)} / 100 (${statusLabels[pRes.status] ?? readable(pRes.status)}). ${pRes.scorecard.recommendation}`
                                        : `Pipeline finished with status: ${statusLabels[pRes.status] ?? readable(pRes.status)}.`}
                                      {pRes.value_diagnosis
                                        ? ` Primary offer bottleneck: ${readable(pRes.value_diagnosis.bottleneck_dimension)}.`
                                        : ""}
                                    </p>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  className={`${styles.inlineArtifactCard} ${isTurnSelected ? styles.inlineArtifactCardActive : ""}`}
                                  onClick={() => {
                                    setSelectedTurnId(turn.id);
                                    setArtifactOpen(true);
                                  }}
                                >
                                  <div className={styles.inlineArtifactLeft}>
                                    <span className={styles.inlineArtifactIcon}>
                                      <FileText size={18} aria-hidden="true" />
                                    </span>
                                    <div className={styles.inlineArtifactText}>
                                      <strong>
                                        {pRes.scorecard?.opportunity_name ??
                                          pRes.founder_decision_memo?.primary_opportunity_title ??
                                          "Opportunity Artifact"}
                                      </strong>
                                      <span>
                                        Scorecard, Value Equation &amp; 3-Tier Funnel ·{" "}
                                        {statusLabels[pRes.status] ?? readable(pRes.status)}
                                      </span>
                                    </div>
                                  </div>
                                  <span className={styles.inlineArtifactPill}>
                                    {isTurnSelected ? "Viewing" : "Open artifact"}
                                  </span>
                                </button>

                                {pRes.founder_decision_memo ? (
                                  <div className={`${styles.chatCallout} ${styles.chatCalloutReady}`}>
                                    <div className={styles.chatCalloutHeader}>
                                      <strong>
                                        <Check size={16} aria-hidden="true" />
                                        Founder Decision Memo unlocked
                                      </strong>
                                      <button
                                        type="button"
                                        className="button button-outline"
                                        onClick={() => {
                                          setSelectedTurnId(turn.id);
                                          setArtifactTab("overview");
                                          setArtifactOpen(true);
                                        }}
                                      >
                                        View memo
                                      </button>
                                    </div>
                                    <p style={{ fontSize: "0.87rem", color: "#2f4e31" }}>
                                      <strong>First validation experiment:</strong>{" "}
                                      {pRes.founder_decision_memo.first_validation_experiment}
                                    </p>
                                  </div>
                                ) : (
                                  pRes.human_checkpoint &&
                                    (turn.hitlState === "declined" ? (
                                      <div className={`${styles.chatCallout} ${styles.chatCalloutDeclined}`}>
                                        <div className={styles.chatCalloutHeader}>
                                          <strong>
                                            <XCircle size={16} aria-hidden="true" />
                                            Human Checkpoint Declined
                                          </strong>
                                        </div>
                                        <p style={{ fontSize: "0.86rem", color: "#732338" }}>
                                          {turn.hitlDeclineNote ??
                                            "Checkpoint declined — Founder Decision Memo remains locked."}
                                        </p>
                                      </div>
                                    ) : (
                                      <div className={styles.chatCallout}>
                                        <div className={styles.chatCalloutHeader}>
                                          <strong>
                                            <ClipboardList size={16} aria-hidden="true" />
                                            Human-in-the-Loop Checkpoint awaiting approval
                                          </strong>
                                        </div>
                                        <ul className={styles.checkList}>
                                          {pRes.human_checkpoint.key_assumptions_to_verify.map((item, idx) => (
                                            <li key={idx}>
                                              <Check size={14} aria-hidden="true" />
                                              <span>{item}</span>
                                            </li>
                                          ))}
                                        </ul>
                                        {hitlToolsCatalog.length > 0 && (
                                          <p style={{ fontSize: "0.8rem", color: "#6b4331" }}>
                                            <strong>HITL-gated tools:</strong>{" "}
                                            {hitlToolsCatalog.map((t) => `@${t.name}`).join(", ")}
                                          </p>
                                        )}
                                        {canApprove ? (
                                          <div className={styles.hitlBtnRow}>
                                            <button
                                              type="button"
                                              className="button button-primary"
                                              disabled={busy}
                                              onClick={() =>
                                                void executeDiscovery(
                                                  turn.payload,
                                                  "pipeline",
                                                  true,
                                                  turn.id,
                                                  turn.selectedTools
                                                )
                                              }
                                            >
                                              Approve &amp; unlock decision memo
                                              <ArrowUpRight size={15} aria-hidden="true" />
                                            </button>
                                            <button
                                              type="button"
                                              className={styles.declineBtn}
                                              disabled={busy}
                                              onClick={() =>
                                                declineTurn(
                                                  turn.id,
                                                  "Human checkpoint declined — Founder Decision Memo remains locked."
                                                )
                                              }
                                            >
                                              <XCircle size={15} aria-hidden="true" />
                                              Decline
                                            </button>
                                          </div>
                                        ) : (
                                          <p className={styles.muted}>
                                            Your account does not have permission to approve checkpoints.
                                          </p>
                                        )}
                                      </div>
                                    ))
                                )}
                              </>
                            )}

                            {/* Live MCP Agent Loop Turn */}
                            {aRes && (
                              <>
                                <details className={styles.traceBox}>
                                  <summary>
                                    <span className={styles.traceSummaryLeft}>
                                      <Cpu size={14} aria-hidden="true" />
                                      <span>
                                        {aRes.agent_name} · {aRes.iterations_used} iterations (
                                        {aRes.traces.length} tool steps)
                                      </span>
                                    </span>
                                    <ChevronDown size={15} aria-hidden="true" />
                                  </summary>
                                  <div className={styles.traceList}>
                                    {aRes.traces.map((tr) => (
                                      <div key={tr.iteration} className={styles.traceLogLine}>
                                        <code>{tr.tool_name ?? tr.action_type}</code>
                                        <span>
                                          {tr.thought}
                                          {tr.observation_summary ? ` → ${tr.observation_summary}` : ""}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                </details>

                                <div className={styles.narrativeBlock}>
                                  <h3>{aRes.agent_name}</h3>
                                  {turn.llmReply ? (
                                    <>
                                      <FormattedProse text={turn.llmReply} />
                                      {renderLlmFooter(turn, "bot")}
                                    </>
                                  ) : (
                                    <p>{aRes.final_summary}</p>
                                  )}
                                </div>

                                {generatedImage?.image_data_url && (
                                  <div className={styles.generatedImageCard}>
                                    <div className={styles.chatCalloutHeader}>
                                      <strong>
                                        <ImageIcon size={16} aria-hidden="true" />
                                        {generatedImage.offer_title ?? "Generated Offer Visual (@generate_image)"}
                                      </strong>
                                      <a
                                        href={generatedImage.image_data_url}
                                        download="offer-visual.png"
                                        className="button button-outline"
                                        style={{ minHeight: "30px", padding: "3px 10px", fontSize: "0.78rem" }}
                                      >
                                        <Download size={13} aria-hidden="true" />
                                        Download PNG
                                      </a>
                                    </div>
                                    <img
                                      src={generatedImage.image_data_url}
                                      alt={generatedImage.offer_title ?? "Generated offer visual"}
                                      className={styles.generatedImg}
                                    />
                                    <div className={styles.generatedImageMeta}>
                                      <span>
                                        Prompt: {generatedImage.prompt_author_model ?? "SmolLM-135M"} · Render:{" "}
                                        {generatedImage.image_model ?? "Smol Concept Renderer"}
                                      </span>
                                    </div>
                                    {generatedImage.prompt_used && (
                                      <p style={{ fontSize: "0.79rem", color: "var(--muted)", lineHeight: 1.45 }}>
                                        <strong>Visual prompt:</strong> {generatedImage.prompt_used}
                                      </p>
                                    )}
                                  </div>
                                )}

                                {generatedSalesScript?.full_sales_script && (
                                  <div className={styles.generatedImageCard}>
                                    <div className={styles.chatCalloutHeader}>
                                      <strong>
                                        <Sparkles size={16} aria-hidden="true" />
                                        {generatedSalesScript.experiment_title ?? "Sales Script Artifact (@generate_sales_script)"}
                                      </strong>
                                      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                                        <Link
                                          href="/sales-lab"
                                          className="button button-primary"
                                          style={{ minHeight: "30px", padding: "3px 10px", fontSize: "0.78rem" }}
                                        >
                                          🎯 Refine in Sales Page Lab
                                        </Link>
                                        <Link
                                          href="/customers"
                                          className="button button-outline"
                                          style={{ minHeight: "30px", padding: "3px 10px", fontSize: "0.78rem" }}
                                        >
                                          💖 Serve Customers
                                        </Link>
                                      </div>
                                    </div>
                                    <div style={{ fontSize: "0.79rem", color: "var(--muted)" }}>
                                      <strong>Emoji Experiment:</strong> {generatedSalesScript.custom_emojis ?? "🎯 ⚡ 🛠️"} ·{" "}
                                      <strong>Channel:</strong> {generatedSalesScript.target_channel ?? "whatsapp"}
                                    </div>
                                    {generatedSalesScript.hook_variant_a && (
                                      <p style={{ fontSize: "0.82rem", margin: 0 }}>
                                        <strong>Variant A:</strong> {generatedSalesScript.hook_variant_a}
                                      </p>
                                    )}
                                    {generatedSalesScript.hook_variant_b && (
                                      <p style={{ fontSize: "0.82rem", margin: 0 }}>
                                        <strong>Variant B:</strong> {generatedSalesScript.hook_variant_b}
                                      </p>
                                    )}
                                    <pre
                                      style={{
                                        whiteSpace: "pre-wrap",
                                        fontFamily: "inherit",
                                        fontSize: "0.83rem",
                                        lineHeight: 1.48,
                                        padding: "10px 12px",
                                        borderRadius: "10px",
                                        border: "1px solid var(--line)",
                                        background: "var(--surface)",
                                        margin: 0,
                                      }}
                                    >
                                      {generatedSalesScript.full_sales_script}
                                    </pre>
                                  </div>
                                )}

                                {turnHitlTools.length > 0 &&
                                  (turn.hitlState === "declined" ? (
                                    <div className={`${styles.chatCallout} ${styles.chatCalloutDeclined}`}>
                                      <div className={styles.chatCalloutHeader}>
                                        <strong>
                                          <XCircle size={16} aria-hidden="true" />
                                          HITL Confirmation Declined
                                        </strong>
                                      </div>
                                      <p style={{ fontSize: "0.86rem", color: "#732338" }}>
                                        {turn.hitlDeclineNote ?? "Founder declined further HITL execution."}
                                      </p>
                                    </div>
                                  ) : (
                                    <div
                                      className={`${styles.chatCallout} ${
                                        turn.checkpointApproved ? styles.chatCalloutReady : ""
                                      }`}
                                    >
                                      <div className={styles.chatCalloutHeader}>
                                        <strong>
                                          <ShieldAlert size={16} aria-hidden="true" />
                                          {turn.checkpointApproved
                                            ? "Human-in-the-Loop Tools Approved"
                                            : "Tools requiring Human-in-the-Loop"}
                                        </strong>
                                      </div>
                                      <ul className={styles.checkList}>
                                        {turnHitlTools.map((tool) => (
                                          <li key={tool.name}>
                                            <ShieldAlert size={14} aria-hidden="true" />
                                            <span>
                                              <code>@{tool.name}</code> ({tool.source}) —{" "}
                                              {tool.hitl_reason ?? "Requires explicit founder confirmation."}
                                            </span>
                                          </li>
                                        ))}
                                      </ul>
                                      {!turn.checkpointApproved && canApprove && (
                                        <div className={styles.hitlBtnRow}>
                                          <button
                                            type="button"
                                            className="button button-primary"
                                            disabled={busy}
                                            onClick={() =>
                                              void executeDiscovery(
                                                turn.payload,
                                                "agent",
                                                true,
                                                turn.id,
                                                turn.selectedTools
                                              )
                                            }
                                          >
                                            Approve &amp; re-run with confirmation
                                            <ArrowUpRight size={15} aria-hidden="true" />
                                          </button>
                                          <button
                                            type="button"
                                            className={styles.declineBtn}
                                            disabled={busy}
                                            onClick={() =>
                                              declineTurn(
                                                turn.id,
                                                "HITL confirmation declined for this run."
                                              )
                                            }
                                          >
                                            <XCircle size={15} aria-hidden="true" />
                                            Decline
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  ))}

                                <button
                                  type="button"
                                  className={`${styles.inlineArtifactCard} ${isTurnSelected ? styles.inlineArtifactCardActive : ""}`}
                                  onClick={() => {
                                    setSelectedTurnId(turn.id);
                                    setArtifactOpen(true);
                                  }}
                                >
                                  <div className={styles.inlineArtifactLeft}>
                                    <span className={styles.inlineArtifactIcon}>
                                      <Cpu size={18} aria-hidden="true" />
                                    </span>
                                    <div className={styles.inlineArtifactText}>
                                      <strong>{aRes.agent_name} Execution Artifact</strong>
                                      <span>
                                        {aRes.skills_loaded.length} skills · {aRes.traces.length} MCP/native
                                        tool calls
                                      </span>
                                    </div>
                                  </div>
                                  <span className={styles.inlineArtifactPill}>
                                    {isTurnSelected ? "Viewing" : "Inspect trace"}
                                  </span>
                                </button>
                              </>
                            )}

                            {/* Direct Puter.js Conversational Chat Turn */}
                            {turn.mode === "chat" && !pRes && !aRes && turn.hitlState !== "pending" && turn.hitlState !== "declined" && (
                              <div className={styles.narrativeBlock}>
                                {turn.llmReply ? (
                                  <>
                                    <FormattedProse text={turn.llmReply} />
                                    {renderLlmFooter(turn, "chat")}
                                  </>
                                ) : (
                                  <p style={{ color: "var(--muted)" }}>Thinking with Puter.js...</p>
                                )}
                              </div>
                            )}

                            {/* Save Response to Vault & Serve Customer Actions */}
                            {(pRes || aRes || turn.llmReply) && (() => {
                              const isCustomerSaved = customersList.some((c) => c.source_turn_id === turn.id);
                              return (
                                <div className={styles.turnActionsRow}>
                                  <button
                                    type="button"
                                    className={isSaved ? styles.vaultBtnSaved : styles.vaultBtn}
                                    onClick={() => saveTurnToVault(turn)}
                                  >
                                    {isSaved ? (
                                      <>
                                        <span aria-hidden="true">🎁</span>
                                        <span>Saved to Vault</span>
                                      </>
                                    ) : (
                                      <>
                                        <span aria-hidden="true">🎁</span>
                                        <span>Save to Vault</span>
                                      </>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    className={isCustomerSaved ? styles.vaultBtnSaved : styles.vaultBtn}
                                    onClick={() => void saveTurnToCustomers(turn)}
                                  >
                                    <ShinyHeart size={14} />
                                    <span>{isCustomerSaved ? "Saved to Customers" : "Serve Customer"}</span>
                                  </button>
                                  {isSaved && (
                                    <Link href="/vault" className={styles.vaultInlineLink}>
                                      🎁 Open Vault →
                                    </Link>
                                  )}
                                  {isCustomerSaved && (
                                    <Link href="/customers" className={styles.vaultInlineLink}>
                                      💖 Open Customers →
                                    </Link>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {running && (
                    <div className={styles.assistantTurn}>
                      <span className={styles.assistantAvatar} aria-hidden="true">
                        <Compass size={16} />
                      </span>
                      <div className={styles.assistantBody}>
                        <div className={styles.progress} role="status">
                          <LoaderCircle size={18} aria-hidden="true" />
                          <div>
                            <strong>
                              {running === "memo"
                                ? "Generating Founder Decision Memo"
                                : running === "agent"
                                  ? "Executing live MCP ReAct agent loop"
                                  : running === "llm"
                                    ? "Thinking & writing conversational reply with Puter.js"
                                    : "Running 13-agent opportunity pipeline"}
                            </strong>
                            <p style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
                              {running === "memo"
                                ? "Recording checkpoint approval and unlocking first validation experiment."
                                : running === "agent"
                                  ? "Loading SKILL.md playbooks and invoking selected tools..."
                                  : running === "llm"
                                    ? "Synthesizing grounded obstacles, Hormozi offers, and next steps..."
                                    : "Triangulating buyer evidence, building dual graph, and scoring Hormozi offers..."}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {pipelineError && (
                    <div role="alert" className={styles.error}>
                      <AlertCircle size={16} />
                      <span>{pipelineError}</span>
                    </div>
                  )}

                  <div ref={threadEndRef} />
                </div>
              </div>

              {/* Sticky Bottom Composer */}
              <div className={styles.dockedComposerWrap}>
                <div className={styles.dockedComposerInner}>{renderComposer(true)}</div>
              </div>
            </div>
          )}
        </main>

        {/* Right Split Artifact Pane */}
        {showArtifactPane && activeTurn && (
          <ArtifactPanel
            mode={activeTurn.mode === "agent" ? "agent" : "pipeline"}
            result={activeTurn.pipelineResult}
            agentResult={activeTurn.agentResult}
            category={readable(activeTurn.payload.category)}
            busy={busy}
            canApprove={canApprove}
            isSavedInVault={activeTurnSaved}
            activeTab={artifactTab}
            activeAgentTab={agentArtifactTab}
            onTabChange={setArtifactTab}
            onAgentTabChange={setAgentArtifactTab}
            onApprove={() =>
              void executeDiscovery(
                activeTurn.payload,
                "pipeline",
                true,
                activeTurn.id,
                activeTurn.selectedTools
              )
            }
            onDecline={() =>
              declineTurn(
                activeTurn.id,
                "Human checkpoint declined — Founder Decision Memo remains locked."
              )
            }
            onSaveToVault={() => saveTurnToVault(activeTurn)}
            onEdit={() => {
              setProfile(activeTurn.payload);
              setSelectedTools(activeTurn.selectedTools ?? []);
              setArtifactOpen(false);
            }}
            onClose={() => setArtifactOpen(false)}
          />
        )}
      </div>

      {/* Skills & MCP Connectors Modal */}
      {connectorsOpen && (
        <div
          className={styles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-labelledby="connectors-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConnectorsOpen(false);
          }}
        >
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h2 id="connectors-title">Loaded SKILL.md Playbooks &amp; MCP Tools</h2>
              <button
                type="button"
                className={styles.iconButton}
                onClick={() => setConnectorsOpen(false)}
                aria-label="Close skills and tools modal"
              >
                <X size={16} />
              </button>
            </div>
            <div className={styles.modalBody}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                <span style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
                  {skillsList.length} skills · {toolsList.length} tools ({hitlToolsCatalog.length} HITL ·{" "}
                  {mcpAttached ? "with live MCP" : "native registry"})
                </span>
                {!mcpAttached && (
                  <button
                    type="button"
                    className="button button-outline"
                    style={{ minHeight: "32px", fontSize: "0.79rem" }}
                    disabled={connectorsBusy}
                    onClick={() => void loadConnectors(true)}
                  >
                    Attach live MCP server
                  </button>
                )}
              </div>

              {connectorsBusy ? (
                <div className={styles.progress}>
                  <LoaderCircle size={16} />
                  <span>Inspecting skills and MCP registry...</span>
                </div>
              ) : (
                <>
                  <div style={{ display: "grid", gap: "8px" }}>
                    <strong style={{ fontSize: "0.8rem", textTransform: "uppercase", color: "var(--muted)" }}>
                      Skills (.agents/skills/*/SKILL.md)
                    </strong>
                    {skillsList.map((skill) => (
                      <div key={skill.name} className={styles.connectorItem}>
                        <div className={styles.connectorTop}>
                          <strong>{skill.name}</strong>
                          <span className={styles.connectorSource}>SKILL.md</span>
                        </div>
                        <p>{skill.description}</p>
                      </div>
                    ))}
                  </div>

                  <div style={{ display: "grid", gap: "8px" }}>
                    <strong style={{ fontSize: "0.8rem", textTransform: "uppercase", color: "var(--muted)" }}>
                      Registered Tools (Type @ in chat to load)
                    </strong>
                    {toolsList.map((tool) => (
                      <div key={`${tool.source}-${tool.name}`} className={styles.connectorItem}>
                        <div className={styles.connectorTop}>
                          <strong>@{tool.name}</strong>
                          <div style={{ display: "flex", gap: "5px", alignItems: "center" }}>
                            {tool.requires_human_in_the_loop && (
                              <span className={styles.hitlBadge}>
                                <ShieldAlert size={11} aria-hidden="true" />
                                HITL
                              </span>
                            )}
                            <span className={styles.connectorSource}>{tool.source}</span>
                          </div>
                        </div>
                        <p>{tool.description}</p>
                        {tool.requires_human_in_the_loop && tool.hitl_reason && (
                          <p style={{ color: "#843d22", marginTop: "4px", fontSize: "0.77rem" }}>
                            <strong>Human-in-the-Loop:</strong> {tool.hitl_reason}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Agent-Beacon Cross-Harness Telemetry & Memory Modal */}
      {beaconOpen && (
        <div
          className={styles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-labelledby="beacon-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setBeaconOpen(false);
          }}
        >
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h2 id="beacon-title">Harness Router &amp; Agent-Beacon Telemetry</h2>
              <button
                type="button"
                className={styles.iconButton}
                onClick={() => setBeaconOpen(false)}
                aria-label="Close telemetry modal"
              >
                <X size={16} />
              </button>
            </div>
            <div className={styles.modalBody}>
              {beaconBusy ? (
                <div className={styles.progress}>
                  <LoaderCircle size={16} />
                  <span>Loading cross-harness telemetry &amp; distilled insights...</span>
                </div>
              ) : (
                <>
                  <div style={{ display: "grid", gap: "8px" }}>
                    <strong style={{ fontSize: "0.8rem", textTransform: "uppercase", color: "var(--muted)" }}>
                      Distilled Cross-Harness Insights ({beaconInsights.length})
                    </strong>
                    {beaconInsights.length === 0 ? (
                      <p className={styles.recentsEmpty}>No Beacon insights recorded yet. Run any prompt to log telemetry.</p>
                    ) : (
                      beaconInsights.map((insight, idx) => (
                        <div key={idx} className={styles.connectorItem}>
                          <p>{insight}</p>
                        </div>
                      ))
                    )}
                  </div>

                  <div style={{ display: "grid", gap: "8px" }}>
                    <strong style={{ fontSize: "0.8rem", textTransform: "uppercase", color: "var(--muted)" }}>
                      Recent UHP Harness Traces ({beaconEntries.length})
                    </strong>
                    {beaconEntries.map((entry) => (
                      <div key={`${entry.session_id}-${entry.turn_id}-${entry.timestamp}`} className={styles.connectorItem}>
                        <div className={styles.connectorTop}>
                          <strong>
                            {entry.harness} · {entry.intent}
                          </strong>
                          <span className={styles.connectorSource}>
                            {entry.outcome_status} ({entry.latency_ms}ms)
                          </span>
                        </div>
                        <p>{entry.distilled_pattern}</p>
                        {entry.tools_invoked.length > 0 && (
                          <p style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: "4px" }}>
                            Tools: {entry.tools_invoked.map((t) => `@${t}`).join(", ")}
                            {entry.hitl_decision ? ` · HITL: ${entry.hitl_decision}` : ""}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Initial Pre-Workspace Authority Setup Questionnaire (Written-First + Open MCQs) */}
      {authorityGateOpen && (
        <div
          className={styles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-labelledby="authority-gate-title"
        >
          <div className={styles.modalCard} style={{ maxWidth: "580px" }}>
            <div className={styles.modalHeader}>
              <h2 id="authority-gate-title">👑 Tell us about you before starting</h2>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                {authoritySaveState !== "idle" && (
                  <span
                    className={`${styles.authoritySavePill} ${
                      authoritySaveState === "saving"
                        ? styles.authoritySavePillSaving
                        : authoritySaveState === "saved"
                          ? styles.authoritySavePillSaved
                          : styles.authoritySavePillError
                    }`}
                    role="status"
                    aria-live="polite"
                  >
                    <span className={styles.authoritySaveDot} aria-hidden="true" />
                    {authoritySaveState === "saving" ? "Saving…" : authoritySaveState === "saved" ? "Saved" : "Not saved"}
                  </span>
                )}
                <button
                  type="button"
                  className={styles.iconButton}
                  onClick={() => {
                    flushAuthoritySave();
                    window.localStorage.setItem(onboardingKeyForUser(user?.user_id), "1");
                    setAuthorityGateOpen(false);
                  }}
                  aria-label="Skip setup for now"
                  title="Skip for now"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className={styles.modalBody} style={{ display: "grid", gap: "14px" }}>
              <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--muted)" }}>
                Share what you know in your own words (whether you are a student, teacher, designer, or anything else).
                This builds your Authority page and pre-fills your workspace.
              </p>

              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {HUMANIZED_AUTHORITY_MCQS.map((q, idx) => (
                  <button
                    key={q.id}
                    type="button"
                    className={`${styles.chipButton} ${authorityStepIdx === idx ? styles.chipButtonActive : ""}`}
                    onClick={() => setAuthorityStepIdx(idx)}
                  >
                    {idx + 1}. {q.pillar}
                  </button>
                ))}
              </div>

              {(() => {
                const q = HUMANIZED_AUTHORITY_MCQS[authorityStepIdx] ?? HUMANIZED_AUTHORITY_MCQS[0];
                const chosen = authorityAnswers[q.id];
                const customKey = `${q.id}_custom` as keyof AuthorityCustomInputs;
                return (
                  <div style={{ display: "grid", gap: "10px" }}>
                    <div style={{ fontSize: "0.76rem", fontWeight: 700, color: "#9e3d28" }}>
                      Question {authorityStepIdx + 1} of {HUMANIZED_AUTHORITY_MCQS.length} · {q.pillar}
                    </div>
                    <strong style={{ fontSize: "1rem" }}>{q.question}</strong>

                    {authorityStepIdx === 0 && (
                      <div style={{ display: "grid", gap: "5px" }}>
                        <label htmlFor="ws-auth-role" style={{ fontSize: "0.78rem", fontWeight: 650, color: "var(--muted)" }}>
                          Your role or background
                        </label>
                        <input
                          id="ws-auth-role"
                          placeholder="e.g. Math Teacher, University Student, Graphic Designer"
                          value={authorityCustom.role_summary}
                          onChange={(e) => updateAuthorityCustom({ role_summary: e.target.value })}
                          onBlur={() => scheduleAuthoritySave(0)}
                          style={{
                            width: "100%",
                            padding: "9px 11px",
                            borderRadius: "10px",
                            border: "1px solid var(--line)",
                            background: "var(--surface)",
                            color: "var(--text)",
                            font: "inherit",
                            fontSize: "0.86rem",
                          }}
                        />
                      </div>
                    )}

                    {authorityStepIdx === 2 && (
                      <div style={{ display: "grid", gap: "5px" }}>
                        <label htmlFor="ws-auth-buyer" style={{ fontSize: "0.78rem", fontWeight: 650, color: "var(--muted)" }}>
                          Who do you want to help?
                        </label>
                        <input
                          id="ws-auth-buyer"
                          placeholder="e.g. exam students, small cafés, busy freelancers"
                          value={authorityCustom.target_buyer_custom}
                          onChange={(e) => updateAuthorityCustom({ target_buyer_custom: e.target.value })}
                          onBlur={() => scheduleAuthoritySave(0)}
                          style={{
                            width: "100%",
                            padding: "9px 11px",
                            borderRadius: "10px",
                            border: "1px solid var(--line)",
                            background: "var(--surface)",
                            color: "var(--text)",
                            font: "inherit",
                            fontSize: "0.86rem",
                          }}
                        />
                      </div>
                    )}

                    {/* Written Input First */}
                    <div style={{ display: "grid", gap: "4px" }}>
                      <label htmlFor={`ws-auth-custom-${q.id}`} style={{ fontSize: "0.78rem", fontWeight: 650, color: "var(--muted)" }}>
                        {q.customLabel}
                      </label>
                      {q.id === "q5_hours" ? (
                        <input
                          id={`ws-auth-custom-${q.id}`}
                          type="number"
                          min={1}
                          max={100}
                          placeholder={q.customPlaceholder}
                          value={authorityCustom.q5_hours_custom ?? ""}
                          onChange={(e) =>
                            updateAuthorityCustom({
                              q5_hours_custom: e.target.value ? Number(e.target.value) : undefined,
                            })
                          }
                          onBlur={() => scheduleAuthoritySave(0)}
                          style={{
                            width: "100%",
                            padding: "9px 11px",
                            borderRadius: "10px",
                            border: "1px solid var(--line)",
                            background: "var(--surface)",
                            color: "var(--text)",
                            font: "inherit",
                            fontSize: "0.86rem",
                          }}
                        />
                      ) : q.id === "q6_budget" ? (
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                          <input
                            id={`ws-auth-custom-${q.id}`}
                            type="number"
                            min={0}
                            max={1000000}
                            placeholder="Budget USD (e.g. 50)"
                            value={authorityCustom.q6_budget_custom ?? ""}
                            onChange={(e) =>
                              updateAuthorityCustom({
                                q6_budget_custom: e.target.value ? Number(e.target.value) : undefined,
                              })
                            }
                            onBlur={() => scheduleAuthoritySave(0)}
                            style={{
                              width: "100%",
                              padding: "9px 11px",
                              borderRadius: "10px",
                              border: "1px solid var(--line)",
                              background: "var(--surface)",
                              color: "var(--text)",
                              font: "inherit",
                              fontSize: "0.86rem",
                            }}
                          />
                          <input
                            type="number"
                            min={1}
                            max={60}
                            placeholder="Months (e.g. 3)"
                            value={authorityCustom.q6_horizon_custom ?? ""}
                            onChange={(e) =>
                              updateAuthorityCustom({
                                q6_horizon_custom: e.target.value ? Number(e.target.value) : undefined,
                              })
                            }
                            onBlur={() => scheduleAuthoritySave(0)}
                            style={{
                              width: "100%",
                              padding: "9px 11px",
                              borderRadius: "10px",
                              border: "1px solid var(--line)",
                              background: "var(--surface)",
                              color: "var(--text)",
                              font: "inherit",
                              fontSize: "0.86rem",
                            }}
                          />
                        </div>
                      ) : (
                        <textarea
                          id={`ws-auth-custom-${q.id}`}
                          rows={2}
                          placeholder={q.customPlaceholder}
                          value={String(authorityCustom[customKey] ?? "")}
                          onChange={(e) =>
                            updateAuthorityCustom({ [`${q.id}_custom`]: e.target.value } as Partial<AuthorityCustomInputs>)
                          }
                          onBlur={() => scheduleAuthoritySave(0)}
                          style={{
                            width: "100%",
                            padding: "9px 11px",
                            borderRadius: "10px",
                            border: "1px solid var(--line)",
                            background: "var(--surface)",
                            color: "var(--text)",
                            font: "inherit",
                            fontSize: "0.86rem",
                            resize: "vertical",
                            minHeight: "66px",
                          }}
                        />
                      )}
                    </div>

                    <div style={{ display: "grid", gap: "7px" }}>
                      <span style={{ fontSize: "0.75rem", color: "var(--muted)" }}>
                        Options (click to select):
                      </span>
                      {q.options.map((opt) => {
                        const isSelected = chosen === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            className={`${styles.authorityOptionBtn} ${isSelected ? styles.authorityOptionBtnSelected : ""}`}
                            aria-pressed={isSelected}
                            onClick={() => {
                              if (authorityDraftRef.current.answers[q.id] === opt.value) return;
                              const next = { ...authorityDraftRef.current.answers, [q.id]: opt.value };
                              setAuthorityAnswers(next);
                              updateAuthorityDraft({ answers: next }, 400);
                            }}
                          >
                            <span className={styles.authorityOptionTop}>
                              <strong style={{ fontSize: "0.86rem" }}>{opt.label}</strong>
                              <span
                                className={`${styles.authorityOptionMark} ${isSelected ? styles.authorityOptionMarkActive : ""}`}
                                aria-hidden="true"
                              >
                                {isSelected ? <Check size={12} strokeWidth={3} /> : null}
                              </span>
                            </span>
                            <span style={{ fontSize: "0.76rem", color: "var(--muted)" }}>{opt.hint}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap", paddingTop: "6px" }}>
                <button
                  type="button"
                  className="button button-outline"
                  style={{ minHeight: "36px" }}
                  onClick={() => {
                    flushAuthoritySave();
                    window.localStorage.setItem(onboardingKeyForUser(user?.user_id), "1");
                    setAuthorityGateOpen(false);
                  }}
                >
                  Skip for now
                </button>

                <div style={{ display: "flex", gap: "8px" }}>
                  {authorityStepIdx > 0 && (
                    <button
                      type="button"
                      className="button button-outline"
                      style={{ minHeight: "36px" }}
                      onClick={() => setAuthorityStepIdx((i) => i - 1)}
                    >
                      Previous
                    </button>
                  )}
                  {authorityStepIdx < HUMANIZED_AUTHORITY_MCQS.length - 1 ? (
                    <button
                      type="button"
                      className="button button-primary"
                      style={{ minHeight: "36px" }}
                      onClick={() => setAuthorityStepIdx((i) => i + 1)}
                    >
                      Next question
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="button button-primary"
                      style={{ minHeight: "36px" }}
                      disabled={authoritySaving}
                      onClick={async () => {
                        // The debounced save for the latest edit is already covered here.
                        if (authoritySaveTimer.current) {
                          clearTimeout(authoritySaveTimer.current);
                          authoritySaveTimer.current = null;
                        }
                        setAuthoritySaving(true);
                        setAuthoritySaveState("saving");
                        try {
                          const generated = await generateAndSaveAuthority(
                            {
                              founder_name: profile.founder_name || user?.full_name || "Founder",
                              mcq_answers: authorityAnswers,
                              custom_answers: authorityCustom,
                            },
                            user?.user_id
                          );
                          setUserAuthority(generated);
                          setProfile((prev) => ({
                            ...prev,
                            founder_name: generated.founder_name || prev.founder_name,
                            bio: generated.bio || prev.bio,
                            skills_text: generated.skills_text || prev.skills_text,
                            category: generated.category || prev.category,
                            available_hours: generated.available_hours || prev.available_hours,
                            budget_usd: generated.budget_usd ?? prev.budget_usd,
                            time_horizon_months: generated.time_horizon_months || prev.time_horizon_months,
                          }));
                          setAuthoritySaveState("saved");
                        } catch {
                          setAuthoritySaveState("error");
                          // Even offline, save flag cleanly so user enters workspace
                        } finally {
                          window.localStorage.setItem(onboardingKeyForUser(user?.user_id), "1");
                          setAuthoritySaving(false);
                          setAuthorityGateOpen(false);
                        }
                      }}
                    >
                      {authoritySaving ? "Building..." : "👑 Build My Authority & Enter Workspace"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
