"use client";

export interface AuthorityMcqOption {
  value: string;
  label: string;
  hint: string;
}

export interface AuthorityCustomInputs {
  role_summary: string;
  target_buyer_custom: string;
  q1_focus_custom: string;
  q2_pair_custom: string;
  q3_proof_custom: string;
  q4_channel_custom: string;
  q5_hours_custom?: number;
  q6_budget_custom?: number;
  q6_horizon_custom?: number;
}

export const DEFAULT_CUSTOM_ANSWERS: AuthorityCustomInputs = {
  role_summary: "",
  target_buyer_custom: "",
  q1_focus_custom: "",
  q2_pair_custom: "",
  q3_proof_custom: "",
  q4_channel_custom: "",
};

// The API serialises unfilled optional answers as `null`, which used to leak
// into the UI (for example a "$null" badge). Normalise everything on read.
export function normalizeCustomAnswers(
  raw?: Partial<AuthorityCustomInputs> | null
): AuthorityCustomInputs {
  const merged = { ...DEFAULT_CUSTOM_ANSWERS, ...(raw ?? {}) };
  const textKeys = [
    "role_summary",
    "target_buyer_custom",
    "q1_focus_custom",
    "q2_pair_custom",
    "q3_proof_custom",
    "q4_channel_custom",
  ] as const;
  const out: AuthorityCustomInputs = { ...merged };
  for (const key of textKeys) {
    const value = merged[key];
    out[key] = typeof value === "string" ? value : "";
  }
  for (const key of ["q5_hours_custom", "q6_budget_custom", "q6_horizon_custom"] as const) {
    const value = merged[key];
    out[key] = typeof value === "number" && Number.isFinite(value) ? value : undefined;
  }
  return out;
}

export interface AuthorityMcqQuestion {
  id: string;
  pillar: "Background" | "Skills & Pairing" | "Who & Proof" | "Reach" | "Time & Budget" | "Budget & Timeline";
  question: string;
  customLabel: string;
  customPlaceholder: string;
  options: AuthorityMcqOption[];
}

export function humanCategoryLabel(category: string, customLabel?: string): string {
  if (customLabel && customLabel.trim()) return customLabel.trim();
  const map: Record<string, string> = {
    WORKFLOW_AUTOMATION: "Workflows & Practical Help",
    DATA_ETL_ANALYTICS: "Research, Data & Guides",
    COMPLIANCE_SECURITY: "Checklists, Review & Coaching",
    DEVELOPER_TOOLING: "Templates, Study Kits & Tools",
  };
  return map[category] ?? category.replace(/_/g, " ");
}

export const HUMANIZED_AUTHORITY_MCQS: AuthorityMcqQuestion[] = [
  {
    id: "q1_focus",
    pillar: "Background",
    question: "Tell us about yourself and what skills or subjects you know best",
    customLabel: "Add your own background (optional)",
    customPlaceholder: "Example: I'm a biology student who makes simple revision guides, or I teach math, or I build spreadsheets",
    options: [
      {
        value: "STUDENT",
        label: "Student or recent grad",
        hint: "Notes, study guides, coding projects, research help",
      },
      {
        value: "TEACHER_EDUCATOR",
        label: "Teacher, tutor, or mentor",
        hint: "Lessons, practice sheets, exam prep, workshops",
      },
      {
        value: "CREATOR_DESIGNER",
        label: "Designer, writer, or creator",
        hint: "Layouts, editing, copywriting, clean presentations",
      },
      {
        value: "SOFTWARE_DATA",
        label: "Tech, data, or automation builder",
        hint: "Scripts, dashboards, web apps, workflow fixes",
      },
      {
        value: "BUSINESS_OPS",
        label: "Operations, service, or organizer",
        hint: "Scheduling, checklists, client onboarding, admin help",
      },
    ],
  },
  {
    id: "q2_pair",
    pillar: "Skills & Pairing",
    question: "What second strength, tool, or habit makes your work stand out?",
    customLabel: "Add your own second strength (optional)",
    customPlaceholder: "Example: clear step-by-step explanations, Canva slides, Excel templates, calm coaching",
    options: [
      {
        value: "writing_clarity",
        label: "Explaining complex things simply",
        hint: "Turns deep knowledge into guides anyone can follow",
      },
      {
        value: "templates_kits",
        label: "Making reusable templates or checklists",
        hint: "Lets people use your method without extra meetings",
      },
      {
        value: "automation_tools",
        label: "Spreadsheets or digital tools",
        hint: "Saves hours of manual prep for you and buyers",
      },
      {
        value: "one_on_one",
        label: "Hands-on coaching and feedback",
        hint: "Helps people fix mistakes directly with you",
      },
    ],
  },
  {
    id: "q3_proof",
    pillar: "Who & Proof",
    question: "Who would you love to help, and what problem have you already solved (even once)?",
    customLabel: "Add your own proof or small win (optional)",
    customPlaceholder: "Example: helped 5 classmates pass organic chemistry or simplified weekly invoices at work",
    options: [
      {
        value: "client_work",
        label: "I already helped people, students, or clients",
        hint: "Great starting proof you can reference right away",
      },
      {
        value: "fixed_costly_bug",
        label: "I solved a frustrating problem at school or work",
        hint: "Easy story to share with others facing the same issue",
      },
      {
        value: "playbooks_audits",
        label: "I created notes, guides, or tools others use",
        hint: "Clean base for your first helpful offer",
      },
      {
        value: "skills_ready",
        label: "Starting fresh and ready to help my first person",
        hint: "Begin with one small free review to build proof fast",
      },
    ],
  },
  {
    id: "q4_channel",
    pillar: "Reach",
    question: "Where would you feel comfortable connecting with your first people?",
    customLabel: "Add your own place or community (optional)",
    customPlaceholder: "Example: university study groups, local cafés, LinkedIn, WhatsApp",
    options: [
      {
        value: "direct_outreach",
        label: "Direct messages (WhatsApp, Gmail, or LinkedIn)",
        hint: "Simple personal messages to people who need help",
      },
      {
        value: "teardowns",
        label: "Sharing helpful tips on Reddit, Substack, or socials",
        hint: "Show an example of your work openly",
      },
      {
        value: "referrals",
        label: "Friends, classmates, or coworkers",
        hint: "Warm introductions from people who already trust you",
      },
      {
        value: "starter_kit",
        label: "A small free starter checklist or sample guide",
        hint: "Let people try your approach safely first",
      },
    ],
  },
  {
    id: "q5_hours",
    pillar: "Time & Budget",
    question: "How many hours a week can you spend on this?",
    customLabel: "Type your exact weekly hours (optional)",
    customPlaceholder: "Example: 8",
    options: [
      {
        value: "5_10",
        label: "5 to 10 hours a week",
        hint: "Best kept to a small template or focused service",
      },
      {
        value: "15",
        label: "About 15 hours a week",
        hint: "Balanced weekly pace alongside study or work",
      },
      {
        value: "25_35",
        label: "25 to 35 hours a week",
        hint: "Solid room to talk to people and build quickly",
      },
      {
        value: "40_plus",
        label: "40 hours or more",
        hint: "Full-time focus",
      },
    ],
  },
  {
    id: "q6_budget",
    pillar: "Budget & Timeline",
    question: "What starting budget and timeline work best for you?",
    customLabel: "Type exact budget (USD) and months (optional)",
    customPlaceholder: "Budget USD (e.g. 50)",
    options: [
      {
        value: "lean_0_200",
        label: "$0 to $200 over 3 months",
        hint: "Zero ad spend, free tools only",
      },
      {
        value: "steady_500",
        label: "Around $500 over 6 months",
        hint: "Light budget for basic tools or domain",
      },
      {
        value: "commit_2000",
        label: "Up to $2,000 over 9 months",
        hint: "Room for wider testing",
      },
      {
        value: "scale_5000",
        label: "$5,000+ over 12 months",
        hint: "Longer growth timeline",
      },
    ],
  },
];

export const DEFAULT_MCQ_ANSWERS: Record<string, string> = {};

export interface AuthorityCluster {
  cluster_id: string;
  name: string;
  description: string;
  capabilities: string[];
  cohesion_score: number;
}

export interface AuthorityIntersection {
  intersection_id: string;
  cluster_names: string[];
  combined_capabilities: string[];
  uniqueness_score: number;
  leverage_description: string;
  defensibility_hypothesis: string;
}

export interface AuthorityContradiction {
  dimension: string;
  severity: string;
  issue: string;
  suggested_correction: string;
}

export interface AuthorityProfileRecord {
  authority_id: string;
  user_id?: string;
  authority_title: string;
  authority_statement: string;
  founder_name: string;
  category: string;
  category_label: string;
  bio: string;
  skills_text: string;
  available_hours: number;
  budget_usd: number;
  time_horizon_months: number;
  mcq_answers: Record<string, string>;
  custom_answers?: AuthorityCustomInputs;
  intake_breakdown: {
    capability?: {
      title?: string;
      detected_skills?: string[];
      cluster_count?: number;
      intersection_count?: number;
    };
    context?: {
      title?: string;
      role?: string;
      market_category?: string;
      target_buyers?: string;
      preferred_channel?: string;
    };
    constraints?: {
      title?: string;
      hours_per_week?: number;
      budget_usd?: number;
      time_horizon_months?: number;
      feasibility_flags?: number;
    };
    evidence?: {
      title?: string;
      readiness?: string;
      verification_status?: string;
    };
  };
  capability_clusters: AuthorityCluster[];
  capability_intersections: AuthorityIntersection[];
  contradictions: AuthorityContradiction[];
  fig2_handoff_stages: Array<{ stage: string; status: string; detail: string }>;
  confidence_score: number;
  created_at?: string;
  updated_at?: string;
}

function localKeyForUser(userId?: string): string {
  return `agentic-os:authority:${userId || "anon"}`;
}

function prefillKeyForUser(userId?: string): string {
  return `agentic-os:workspace:authority-prefill:${userId || "anon"}`;
}

export function onboardingKeyForUser(userId?: string): string {
  return `agentic-os:authority:onboarding-done:${userId || "anon"}`;
}

export function loadLocalAuthority(userId?: string): AuthorityProfileRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(localKeyForUser(userId));
    if (!raw) return null;
    return JSON.parse(raw) as AuthorityProfileRecord;
  } catch {
    return null;
  }
}

export function saveLocalAuthority(record: AuthorityProfileRecord, userId?: string): void {
  if (typeof window === "undefined") return;
  const uid = userId || record.user_id;
  try {
    window.localStorage.setItem(localKeyForUser(uid), JSON.stringify(record));
    window.localStorage.setItem(
      prefillKeyForUser(uid),
      JSON.stringify({
        founder_name: record.founder_name,
        bio: record.bio,
        skills_text: record.skills_text,
        category: record.category,
        category_label: record.category_label,
        available_hours: record.available_hours,
        budget_usd: record.budget_usd,
        time_horizon_months: record.time_horizon_months,
      })
    );
  } catch {
    // Ignore storage errors
  }
}

export function loadWorkspaceAuthorityPrefill(userId?: string): {
  founder_name: string;
  bio: string;
  skills_text: string;
  category: string;
  category_label?: string;
  available_hours: number;
  budget_usd: number;
  time_horizon_months: number;
} | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(prefillKeyForUser(userId));
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function fetchLatestAuthority(userId?: string): Promise<AuthorityProfileRecord | null> {
  try {
    const res = await fetch("/api/v1/authority", {
      headers: { "X-Workspace-Request": "1" },
    });
    if (!res.ok) return loadLocalAuthority(userId);
    const data = (await res.json()) as { latest?: AuthorityProfileRecord | null };
    if (data.latest) {
      saveLocalAuthority(data.latest, userId);
      return data.latest;
    }
    // Important: when server has NO record for this signed-in user, clear any stale local cache
    if (typeof window !== "undefined") {
      if (userId) {
        window.localStorage.removeItem(localKeyForUser(userId));
        window.localStorage.removeItem(prefillKeyForUser(userId));
      }
      window.localStorage.removeItem("agentic-os:authority:anon");
      window.localStorage.removeItem("agentic-os:workspace:authority-prefill:anon");
      window.localStorage.removeItem("agentic-os:authority-profile:v1");
    }
    return null;
  } catch {
    return loadLocalAuthority(userId);
  }
}

export async function resolveSavedFounderName(userId?: string): Promise<string> {
  const authority = await fetchLatestAuthority(userId);
  const saved = authority?.founder_name?.trim();
  if (saved) return saved;
  try {
    const res = await fetch("/api/v1/auth/me", { headers: { "X-Workspace-Request": "1" } });
    if (res.ok) {
      const me = (await res.json()) as { full_name?: string };
      const accountName = me.full_name?.trim();
      if (accountName) return accountName;
    }
  } catch {
    // Fall through to an empty name so callers can keep their own default
  }
  return "";
}

export async function generateAndSaveAuthority(
  input: {
    authority_id?: string;
    founder_name?: string;
    mcq_answers: Record<string, string>;
    custom_answers?: Partial<AuthorityCustomInputs>;
    category?: string;
    bio?: string;
    skills_text?: string;
    available_hours?: number;
    budget_usd?: number;
    time_horizon_months?: number;
    evidence_note?: string;
  },
  userId?: string
): Promise<AuthorityProfileRecord> {
  const res = await fetch("/api/v1/authority/generate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Workspace-Request": "1",
    },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(`Authority generation failed (${res.status})`);
  }
  const saved = (await res.json()) as AuthorityProfileRecord;
  saveLocalAuthority(saved, userId);
  return saved;
}
