"use client";

export interface AuthorityMcqOption {
  value: string;
  label: string;
  hint: string;
}

export interface AuthorityCustomInputs {
  q1_focus_custom: string;
  q2_pair_custom: string;
  q3_proof_custom: string;
  q4_channel_custom: string;
  q5_hours_custom?: number;
  q6_budget_custom?: number;
  q6_horizon_custom?: number;
}

export const DEFAULT_CUSTOM_ANSWERS: AuthorityCustomInputs = {
  q1_focus_custom: "",
  q2_pair_custom: "",
  q3_proof_custom: "",
  q4_channel_custom: "",
};

export interface AuthorityMcqQuestion {
  id: string;
  pillar: "Context" | "Capability Intersection" | "Evidence" | "Channel" | "Constraints";
  question: string;
  customLabel: string;
  customPlaceholder: string;
  options: AuthorityMcqOption[];
}

export const HUMANIZED_AUTHORITY_MCQS: AuthorityMcqQuestion[] = [
  {
    id: "q1_focus",
    pillar: "Context",
    question: "Which kind of work do people ask you to build most often?",
    customLabel: "Or type your own main skills",
    customPlaceholder: "Example: Next.js, Stripe billing, PostgreSQL",
    options: [
      {
        value: "WORKFLOW_AUTOMATION",
        label: "Workflow automation",
        hint: "Python, FastAPI, n8n, Docker, webhooks",
      },
      {
        value: "DATA_ETL_PIPELINES",
        label: "Data and ETL pipelines",
        hint: "SQL, dbt, Python, Airflow",
      },
      {
        value: "COMPLIANCE_SECURITY",
        label: "Compliance and security",
        hint: "SOC2, IAM, Terraform, AWS",
      },
      {
        value: "DEVELOPER_TOOLING",
        label: "Developer tooling",
        hint: "TypeScript CLI, SDKs, CI/CD",
      },
    ],
  },
  {
    id: "q2_pair",
    pillar: "Capability Intersection",
    question: "Which second skill pairs well with your main work?",
    customLabel: "Or type a second skill to pair",
    customPlaceholder: "Example: Webhooks, Slack bots, audit logs",
    options: [
      {
        value: "apis_webhooks",
        label: "Connecting APIs and background jobs",
        hint: "Helps automations recover cleanly when services go down",
      },
      {
        value: "data_reports",
        label: "Cleaning messy tables and daily reports",
        hint: "Turns raw logs and spreadsheets into clear numbers",
      },
      {
        value: "security_guardrails",
        label: "Access checks and clear audit logs",
        hint: "Gives cautious buyers safe permission boundaries",
      },
      {
        value: "self_serve_kits",
        label: "Packaging code into clean starter kits",
        hint: "Lets buyers install and test your work quickly",
      },
    ],
  },
  {
    id: "q3_proof",
    pillar: "Evidence",
    question: "What proof of your work can you show a buyer today?",
    customLabel: "Or type a specific project or win",
    customPlaceholder: "Example: Automated invoice matching for a local clinic",
    options: [
      {
        value: "client_work",
        label: "Code or systems I built at work or for clients",
        hint: "Strongest starting point for outreach",
      },
      {
        value: "fixed_costly_bug",
        label: "A specific expensive bug or slow job I already fixed",
        hint: "Easy for buyers to understand right away",
      },
      {
        value: "playbooks_audits",
        label: "Checklists, audits, or guides teammates still use",
        hint: "Turns cleanly into a starter diagnostic",
      },
      {
        value: "skills_ready",
        label: "I know the tools well and need my first buyer case",
        hint: "Start with a small free check to build proof fast",
      },
    ],
  },
  {
    id: "q4_channel",
    pillar: "Channel",
    question: "How would you rather meet your first few buyers?",
    customLabel: "Or type your preferred outreach channel",
    customPlaceholder: "Example: WhatsApp groups, cold email, Discord",
    options: [
      {
        value: "direct_outreach",
        label: "Direct messages on WhatsApp, Gmail, or LinkedIn",
        hint: "Fast replies when someone mentions a real problem",
      },
      {
        value: "teardowns",
        label: "Short posts breaking down a common fix on Reddit or Substack",
        hint: "Good if you enjoy teaching through examples",
      },
      {
        value: "referrals",
        label: "Introductions from engineers and managers you worked with",
        hint: "High trust with very little cold messaging",
      },
      {
        value: "starter_kit",
        label: "Sharing a small free diagnostic checklist or template",
        hint: "Lets buyers see how you think before a call",
      },
    ],
  },
  {
    id: "q5_hours",
    pillar: "Constraints",
    question: "How many hours each week can you put into building and talking to buyers?",
    customLabel: "Or type exact hours per week",
    customPlaceholder: "Example: 12",
    options: [
      {
        value: "5_10",
        label: "5 to 10 hours a week",
        hint: "Best kept to one small repeatable template or audit",
      },
      {
        value: "15",
        label: "About 15 hours a week",
        hint: "Good pace for a focused weekly build and outreach loop",
      },
      {
        value: "25_35",
        label: "25 to 35 hours a week",
        hint: "Enough room for custom pilot setups and quick iterations",
      },
      {
        value: "40_plus",
        label: "40 hours or more a week",
        hint: "Full focus on product delivery and buyer interviews",
      },
    ],
  },
  {
    id: "q6_budget",
    pillar: "Constraints",
    question: "What starting budget and timeline feel comfortable right now?",
    customLabel: "Or enter budget (USD) and months",
    customPlaceholder: "Budget USD (e.g. 300)",
    options: [
      {
        value: "lean_0_200",
        label: "$0 to $200 over 3 months",
        hint: "Zero ad spend, free organic channels only",
      },
      {
        value: "steady_500",
        label: "Around $500 over 6 months",
        hint: "Covers domains, basic API tests, and small tools",
      },
      {
        value: "commit_2000",
        label: "Up to $2,000 over 9 months",
        hint: "Room for hosted tools and wider customer testing",
      },
      {
        value: "scale_5000",
        label: "$5,000 or more over 12 months",
        hint: "Full runway for a multi-step product rollout",
      },
    ],
  },
];

export const DEFAULT_MCQ_ANSWERS: Record<string, string> = {
  q1_focus: "WORKFLOW_AUTOMATION",
  q2_pair: "apis_webhooks",
  q3_proof: "client_work",
  q4_channel: "direct_outreach",
  q5_hours: "15",
  q6_budget: "steady_500",
};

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

const LOCAL_AUTHORITY_KEY = "agentic-os:authority:latest";
const LOCAL_WORKSPACE_PREFILL_KEY = "agentic-os:workspace:authority-prefill";

export function loadLocalAuthority(): AuthorityProfileRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_AUTHORITY_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthorityProfileRecord;
  } catch {
    return null;
  }
}

export function saveLocalAuthority(record: AuthorityProfileRecord): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_AUTHORITY_KEY, JSON.stringify(record));
    window.localStorage.setItem(
      LOCAL_WORKSPACE_PREFILL_KEY,
      JSON.stringify({
        founder_name: record.founder_name,
        bio: record.bio,
        skills_text: record.skills_text,
        category: record.category,
        available_hours: record.available_hours,
        budget_usd: record.budget_usd,
        time_horizon_months: record.time_horizon_months,
      })
    );
  } catch {
    // Ignore storage errors
  }
}

export function loadWorkspaceAuthorityPrefill(): {
  founder_name: string;
  bio: string;
  skills_text: string;
  category: string;
  available_hours: number;
  budget_usd: number;
  time_horizon_months: number;
} | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_WORKSPACE_PREFILL_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function fetchLatestAuthority(): Promise<AuthorityProfileRecord | null> {
  const local = loadLocalAuthority();
  try {
    const res = await fetch("/api/v1/authority", {
      headers: { "X-Workspace-Request": "1" },
    });
    if (!res.ok) return local;
    const data = (await res.json()) as { latest?: AuthorityProfileRecord | null };
    if (data.latest) {
      saveLocalAuthority(data.latest);
      return data.latest;
    }
    return local;
  } catch {
    return local;
  }
}

export async function generateAndSaveAuthority(input: {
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
}): Promise<AuthorityProfileRecord> {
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
  saveLocalAuthority(saved);
  return saved;
}
