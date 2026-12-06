import { stripDecorativeEmoji } from "../../lib/display-text";
import {
  AlertCircle,
  ArrowUpRight,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  ChevronDown,
  ClipboardList,
  Copy,
  Cpu,
  Download,
  FileText,
  Image as ImageIcon,
  Layers,
  Package,
  Sparkles,
  Target,
  Wrench,
  X,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import styles from "./workspace.module.css";

const dimensions = {
  buyer_pain: "Buyer pain",
  evidence_strength: "Evidence strength",
  capability_fit: "Capability fit",
  multiplicative_potential: "Multiplicative potential",
  opportunity_surface_area: "Opportunity surface area",
  defensibility: "Defensibility",
  ai_leverage: "AI leverage",
  recurring_revenue_potential: "Recurring revenue potential",
  asset_accumulation_potential: "Asset accumulation",
  risk_validation_cost: "Validation feasibility",
};

export type Scorecard = Record<keyof typeof dimensions, number> & {
  opportunity_name: string;
  composite_score: number;
  recommendation: string;
  score_provenance: Record<string, string>;
};

export type Checkpoint = {
  invitation_message: string;
  key_assumptions_to_verify: string[];
  potential_regret_statement: string;
  kelly_sizing_advice: string;
  user_confirmed: boolean;
};

export type Memo = {
  primary_opportunity_title: string;
  target_persona: string;
  first_validation_experiment: string;
  buyer_obstacle_relieved: string;
  evidence_backing: string[];
};

export type Offer = {
  title: string;
  tagline: string;
  target_delivery_hours: number;
  price_point_usd: number;
  is_recurring: boolean;
  deliverables: string[];
};

export type ValueDiagnosis = {
  bottleneck_dimension: string;
  remediation_recommendation: string;
};

export type AnalysisResult = {
  status: string;
  from_cache?: boolean;
  scorecard?: Scorecard | null;
  human_checkpoint?: Checkpoint | null;
  founder_decision_memo?: Memo | null;
  value_diagnosis?: ValueDiagnosis | null;
  product_suite?: { lead_magnet: Offer; core_offer: Offer; backend_asset: Offer } | null;
  profile?: unknown;
  decomposition?: { contradictions?: { dimension: string; issue: string; suggested_correction: string }[] } | null;
  run_log?: string[] | unknown;
  optimization_audit?: Record<string, unknown> | unknown;
};

export type AgentTrace = {
  iteration: number;
  thought: string;
  action_type: string;
  tool_name?: string | null;
  tool_source?: string | null;
  tool_args: Record<string, unknown>;
  observation_summary?: string | null;
  cache_hit: boolean;
  latency_ms: number;
};

export type AgentExecutionResult = {
  agent_name: string;
  skills_loaded: string[];
  status: string;
  iterations_used: number;
  traces: AgentTrace[];
  collected_outputs: Record<string, unknown>;
  final_summary: string;
};

export type SkillSummary = {
  name: string;
  description: string;
  instructions: string;
  source_path: string;
};

export type ToolSummary = {
  name: string;
  description: string;
  source: string;
  requires_human_in_the_loop?: boolean;
  hitl_reason?: string | null;
};

export type ArtifactTab = "overview" | "scorecard" | "offers" | "diagnostics";
export type AgentArtifactTab = "outputs" | "traces" | "skills";

export const statusLabels: Record<string, string> = {
  COMPLETED: "Memo ready",
  AWAITING_HUMAN_CHECKPOINT: "Awaiting your review",
  EARLY_EXIT_PARTIAL: "Partial analysis",
  LOW_CONFIDENCE_ESCALATED: "Low confidence",
  EARLY_EXIT: "Early exit",
  GUARDRAIL_HALTED: "Guardrail halted",
};

const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
export const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

export function readable(value: string) {
  return value.toLowerCase().replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase());
}

export function DetailValue({ value }: { value: unknown }) {
  if (value == null) return null;
  if (typeof value === "string" && value.startsWith("data:image/")) {
    return (
      <img
        src={value}
        alt="Generated offer visual"
        style={{ maxWidth: "100%", borderRadius: "10px", border: "1px solid #e5d8d0", marginTop: "6px" }}
      />
    );
  }
  if (Array.isArray(value)) {
    return value.length ? (
      <ul>
        {value.map((item, index) => (
          <li key={index}>
            <DetailValue value={item} />
          </li>
        ))}
      </ul>
    ) : (
      <span>None</span>
    );
  }
  if (typeof value === "object") {
    const entries = Object.entries(value).filter(([, item]) => item != null);
    return entries.length ? (
      <dl>
        {entries.map(([key, item]) => (
          <div key={key}>
            <dt>{readable(key)}</dt>
            <dd>
              <DetailValue value={item} />
            </dd>
          </div>
        ))}
      </dl>
    ) : (
      <span>None</span>
    );
  }
  return <>{typeof value === "boolean" ? (value ? "Yes" : "No") : String(value)}</>;
}

function ScoreBreakdown({ score }: { score: Scorecard }) {
  return (
    <section className={styles.card} aria-labelledby="score-heading">
      <div className={styles.sectionHeading}>
        <Target size={18} aria-hidden="true" />
        <div>
          <h3 id="score-heading">10-Dimension Scorecard</h3>
          <p>Evidence-grounded opportunity viability scored on 0–10.</p>
        </div>
      </div>
      <div className={styles.dimensionGrid}>
        {(Object.keys(dimensions) as (keyof typeof dimensions)[]).map((key) => (
          <div className={styles.dimension} key={key}>
            <div>
              <span>{dimensions[key]}</span>
              <strong>
                {numberFormat.format(score[key])}
                <small> / 10</small>
              </strong>
            </div>
            <meter min={0} max={10} value={score[key]} aria-label={dimensions[key]} />
            {score.score_provenance?.[key] && <p>{score.score_provenance[key]}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}

type ArtifactProps = {
  mode: "pipeline" | "agent";
  result?: AnalysisResult | null;
  agentResult?: AgentExecutionResult | null;
  category: string;
  busy: boolean;
  canApprove: boolean;
  isSavedInVault?: boolean;
  activeTab: ArtifactTab;
  activeAgentTab: AgentArtifactTab;
  onTabChange: (tab: ArtifactTab) => void;
  onAgentTabChange: (tab: AgentArtifactTab) => void;
  onApprove: () => void;
  onDecline?: () => void;
  onSaveToVault?: () => void;
  onEdit: () => void;
  onClose: () => void;
};

export default function ArtifactPanel({
  mode,
  result,
  agentResult,
  category,
  busy,
  canApprove,
  isSavedInVault = false,
  activeTab,
  activeAgentTab,
  onTabChange,
  onAgentTabChange,
  onApprove,
  onDecline,
  onSaveToVault,
  onEdit,
  onClose,
}: ArtifactProps) {
  const [copied, setCopied] = useState(false);

  async function copyArtifact() {
    const payload = mode === "agent" ? agentResult : result;
    if (!payload) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  if (mode === "agent" && agentResult) {
    const agentTabs: { id: AgentArtifactTab; label: string }[] = [
      { id: "outputs", label: "Outputs" },
      { id: "traces", label: `Traces (${agentResult.traces.length})` },
      { id: "skills", label: `Skills (${agentResult.skills_loaded.length})` },
    ];

    return (
      <aside className={styles.artifactPane} aria-label="Agent Execution Artifact">
        <div className={styles.artifactHeader}>
          <div className={styles.artifactTitleGroup}>
            <span className={styles.artifactIcon}>
              <Cpu size={16} aria-hidden="true" />
            </span>
            <div className={styles.artifactTitleMeta}>
              <strong>{agentResult.agent_name}</strong>
              <span>
                {category} · {agentResult.iterations_used} iterations · {agentResult.status}
              </span>
            </div>
          </div>
          <div className={styles.artifactHeaderActions}>
            {onSaveToVault && (
              <button
                type="button"
                className={styles.iconButton}
                onClick={onSaveToVault}
                title={isSavedInVault ? "Saved in Vault" : "Save to Vault"}
                aria-label={isSavedInVault ? "Saved in Vault" : "Save to Vault"}
              >
                {isSavedInVault ? <BookmarkCheck size={15} /> : <BookmarkPlus size={15} />}
              </button>
            )}
            <button
              type="button"
              className={styles.iconButton}
              onClick={copyArtifact}
              title="Copy artifact JSON"
              aria-label="Copy artifact JSON"
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
            </button>
            <button
              type="button"
              className={styles.iconButton}
              onClick={onClose}
              title="Close artifact panel"
              aria-label="Close artifact panel"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className={styles.artifactTabs} role="tablist" aria-label="Agent artifact views">
          {agentTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeAgentTab === tab.id}
              className={activeAgentTab === tab.id ? styles.artifactTabActive : styles.artifactTab}
              onClick={() => onAgentTabChange(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className={styles.artifactBody}>
          {activeAgentTab === "outputs" && (
            <div className={styles.resultStack}>
              <section className={styles.summary}>
                <div>
                  <span className={styles.status} data-state={agentResult.status === "COMPLETED" ? "ready" : "attention"}>
                    <Sparkles size={13} aria-hidden="true" />
                    {readable(agentResult.status)}
                  </span>
                  <h2>{agentResult.agent_name}</h2>
                  <p className={styles.category}>{agentResult.final_summary}</p>
                </div>
              </section>

              {(() => {
                const imgOut = agentResult.collected_outputs?.generate_image as
                  | {
                      offer_title?: string;
                      offer_tagline?: string;
                      image_data_url?: string;
                      image_model?: string;
                      prompt_author_model?: string;
                      prompt_used?: string;
                    }
                  | undefined;
                if (!imgOut?.image_data_url) return null;
                return (
                  <section className={styles.card}>
                    <div className={styles.sectionHeading}>
                      <ImageIcon size={18} aria-hidden="true" />
                      <div>
                        <h3>Generated Offer Visual</h3>
                        <p>
                          {imgOut.image_model ?? "Small Hugging Face Model"} · {imgOut.prompt_author_model}
                        </p>
                      </div>
                    </div>
                    <img
                      src={imgOut.image_data_url}
                      alt={imgOut.offer_title ?? "Generated offer visual"}
                      className={styles.generatedImg}
                    />
                    {imgOut.prompt_used && (
                      <p style={{ fontSize: "0.79rem", color: "var(--muted)", marginTop: "8px" }}>
                        <strong>Prompt:</strong> {imgOut.prompt_used}
                      </p>
                    )}
                    <div style={{ marginTop: "10px" }}>
                      <a
                        href={imgOut.image_data_url}
                        download={`${(imgOut.offer_title || "offer-visual").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`}
                        className="button button-outline"
                        style={{ minHeight: "34px", fontSize: "0.8rem" }}
                      >
                        <Download size={14} aria-hidden="true" />
                        <span>Download PNG</span>
                      </a>
                    </div>
                  </section>
                );
              })()}

              {(() => {
                const salesOut = agentResult.collected_outputs?.generate_sales_script as
                  | {
                      experiment_title?: string;
                      target_channel?: string;
                      hook_variant_a?: string;
                      hook_variant_b?: string;
                      full_sales_script?: string;
                      call_to_action?: string;
                      asset_positioning?: string;
                    }
                  | undefined;
                if (!salesOut?.full_sales_script) return null;
                return (
                  <section className={styles.card}>
                    <div className={styles.sectionHeading}>
                      <Sparkles size={18} aria-hidden="true" />
                      <div>
                        <h3>{stripDecorativeEmoji(salesOut.experiment_title ?? "Generated Sales Script Artifact")}</h3>
                        <p>
                          Channel: {salesOut.target_channel ?? "whatsapp"}
                        </p>
                      </div>
                    </div>
                    {salesOut.hook_variant_a && (
                      <p style={{ fontSize: "0.83rem", marginBottom: "6px" }}>
                        <strong>Hook A:</strong> {stripDecorativeEmoji(salesOut.hook_variant_a)}
                      </p>
                    )}
                    {salesOut.hook_variant_b && (
                      <p style={{ fontSize: "0.83rem", marginBottom: "10px" }}>
                        <strong>Hook B:</strong> {stripDecorativeEmoji(salesOut.hook_variant_b)}
                      </p>
                    )}
                    <pre
                      style={{
                        whiteSpace: "pre-wrap",
                        fontFamily: "inherit",
                        fontSize: "0.84rem",
                        lineHeight: 1.5,
                        padding: "12px",
                        borderRadius: "10px",
                        border: "1px solid var(--line)",
                        background: "var(--surface)",
                        margin: 0,
                      }}
                    >
                      {stripDecorativeEmoji(salesOut.full_sales_script)}
                    </pre>
                    {salesOut.call_to_action && (
                      <p style={{ fontSize: "0.82rem", color: "var(--muted)", marginTop: "8px" }}>
                        <strong>CTA:</strong> {stripDecorativeEmoji(salesOut.call_to_action)}
                      </p>
                    )}
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "10px" }}>
                      <Link
                        href="/sales-lab"
                        className="button button-primary"
                        style={{ minHeight: "34px", fontSize: "0.8rem" }}
                      >
                        <span>Refine in Sales Page Lab</span>
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </Link>
                      <Link
                        href="/customers"
                        className="button button-outline"
                        style={{ minHeight: "34px", fontSize: "0.8rem" }}
                      >
                        <span>Serve Your Customers</span>
                      </Link>
                    </div>
                  </section>
                );
              })()}

              <section className={styles.card}>
                <div className={styles.sectionHeading}>
                  <Layers size={18} aria-hidden="true" />
                  <div>
                    <h3>Collected MCP &amp; Tool Outputs</h3>
                    <p>Structured artifacts returned across the ReAct loop.</p>
                  </div>
                </div>
                {Object.entries(agentResult.collected_outputs).map(([toolKey, val]) => (
                  <details key={toolKey} className={styles.disclosure} open>
                    <summary>
                      <span>{toolKey}</span>
                      <ChevronDown size={15} aria-hidden="true" />
                    </summary>
                    <div className={styles.rawDetails}>
                      <DetailValue value={val} />
                    </div>
                  </details>
                ))}
              </section>
            </div>
          )}

          {activeAgentTab === "traces" && (
            <div className={styles.resultStack}>
              {agentResult.traces.map((trace) => (
                <section className={styles.card} key={trace.iteration}>
                  <div className={styles.traceCardTop}>
                    <span className={styles.traceStepBadge}>Step {trace.iteration}</span>
                    {trace.tool_name && (
                      <span className={styles.traceToolPill}>
                        <Wrench size={12} aria-hidden="true" />
                        {trace.tool_name}
                        {trace.tool_source ? ` · ${trace.tool_source}` : ""}
                      </span>
                    )}
                    <span className={styles.traceLatency}>
                      {trace.cache_hit ? "cache hit · " : ""}
                      {trace.latency_ms.toFixed(1)} ms
                    </span>
                  </div>
                  <p className={styles.traceThought}>{trace.thought}</p>
                  {trace.observation_summary && (
                    <div className={styles.traceObservation}>
                      <strong>Observation</strong>
                      <p>{trace.observation_summary}</p>
                    </div>
                  )}
                  {Object.keys(trace.tool_args || {}).length > 0 && (
                    <details className={styles.disclosure}>
                      <summary>
                        Tool arguments
                        <ChevronDown size={14} aria-hidden="true" />
                      </summary>
                      <div className={styles.rawDetails}>
                        <DetailValue value={trace.tool_args} />
                      </div>
                    </details>
                  )}
                </section>
              ))}
            </div>
          )}

          {activeAgentTab === "skills" && (
            <section className={styles.card}>
              <div className={styles.sectionHeading}>
                <FileText size={18} aria-hidden="true" />
                <div>
                  <h3>Loaded SKILL.md Playbooks</h3>
                  <p>Domain rules injected into the coordinator system prompt.</p>
                </div>
              </div>
              <ul className={styles.checkList}>
                {agentResult.skills_loaded.map((skill) => (
                  <li key={skill}>
                    <Check size={15} aria-hidden="true" />
                    <code>{skill}</code>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </aside>
    );
  }

  if (!result) return null;

  const {
    scorecard,
    human_checkpoint: checkpoint,
    founder_decision_memo: memo,
    product_suite: offers,
    value_diagnosis: diagnosis,
  } = result;

  const status = statusLabels[result.status] ?? readable(result.status);
  const [recommendation, ...reason] = scorecard?.recommendation.split(" - ") ?? [];
  const partial = result.status === "EARLY_EXIT_PARTIAL" || result.status === "LOW_CONFIDENCE_ESCALATED";
  const details = [
    ["Founder profile", result.profile],
    ["Skills analysis", result.decomposition],
    ["Value diagnosis", diagnosis],
    ["Product suite data", offers],
    ["Checkpoint data", checkpoint],
    ["Memo data", memo],
    ["Run log", result.run_log],
    ["Optimization audit", result.optimization_audit],
  ] as const;

  const tabs: { id: ArtifactTab; label: string; disabled?: boolean }[] = [
    { id: "overview", label: "Overview" },
    { id: "scorecard", label: "Scorecard", disabled: !scorecard },
    { id: "offers", label: "Offers", disabled: !offers },
    { id: "diagnostics", label: "Diagnostics" },
  ];

  return (
    <aside className={styles.artifactPane} aria-label="Opportunity Artifact">
      <div className={styles.artifactHeader}>
        <div className={styles.artifactTitleGroup}>
          <span className={styles.artifactIcon}>
            <FileText size={16} aria-hidden="true" />
          </span>
          <div className={styles.artifactTitleMeta}>
            <strong>{scorecard?.opportunity_name ?? memo?.primary_opportunity_title ?? "Opportunity Artifact"}</strong>
            <span>
              {category}
              {result.from_cache ? " · Cached" : ""}
              {" · "}
              {status}
            </span>
          </div>
        </div>
        <div className={styles.artifactHeaderActions}>
          <button
            type="button"
            className={styles.iconButton}
            onClick={copyArtifact}
            title="Copy artifact JSON"
            aria-label="Copy artifact JSON"
          >
            {copied ? <Check size={15} /> : <Copy size={15} />}
          </button>
          <button
            type="button"
            className={styles.iconButton}
            onClick={onClose}
            title="Close artifact panel"
            aria-label="Close artifact panel"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      <div className={styles.artifactTabs} role="tablist" aria-label="Artifact sections">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            disabled={tab.disabled}
            aria-selected={activeTab === tab.id}
            className={activeTab === tab.id ? styles.artifactTabActive : styles.artifactTab}
            onClick={() => onTabChange(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className={styles.artifactBody}>
        {activeTab === "overview" && (
          <div className={styles.resultStack}>
            <section className={styles.summary} aria-labelledby="results-title">
              <div>
                <span
                  className={styles.status}
                  role="status"
                  data-state={partial ? "attention" : memo ? "ready" : "review"}
                >
                  {memo ? <Check size={14} aria-hidden="true" /> : <ClipboardList size={14} aria-hidden="true" />}
                  {status}
                </span>
                <h2 id="results-title">
                  {scorecard?.opportunity_name ?? memo?.primary_opportunity_title ?? "Analysis results"}
                </h2>
                <p className={styles.category}>
                  {category}
                  {result.from_cache && " · Cached result"}
                </p>
                {recommendation && (
                  <div className={styles.recommendation}>
                    <strong>{readable(recommendation)}</strong>
                    {reason.length > 0 && <p>{reason.join(" - ")}</p>}
                  </div>
                )}
                {partial && (
                  <p className={styles.partial}>
                    This run stopped before producing a full opportunity assessment.{" "}
                    {result.status === "LOW_CONFIDENCE_ESCALATED"
                      ? "Review the issues below before running it again."
                      : "You can inspect the available details in Diagnostics."}
                  </p>
                )}
              </div>
              {scorecard && (
                <div className={styles.score}>
                  <span>Opportunity score</span>
                  <strong>
                    {numberFormat.format(scorecard.composite_score)}
                    <small> / 100</small>
                  </strong>
                  <meter min={0} max={100} value={scorecard.composite_score} aria-label="Overall opportunity score" />
                </div>
              )}
            </section>

            {result.status === "LOW_CONFIDENCE_ESCALATED" && !!result.decomposition?.contradictions?.length && (
              <section className={styles.nextCard} aria-labelledby="constraint-issues-title">
                <div className={styles.sectionHeading}>
                  <AlertCircle size={18} aria-hidden="true" />
                  <div>
                    <h3 id="constraint-issues-title">Constraint contradictions detected</h3>
                  </div>
                </div>
                <div className={styles.dimensionGrid}>
                  {result.decomposition.contradictions.map((item) => (
                    <div className={styles.dimension} key={item.dimension}>
                      <strong>{item.dimension}</strong>
                      <p>{item.issue}</p>
                      <p>{item.suggested_correction}</p>
                    </div>
                  ))}
                </div>
                <button className="button button-primary" type="button" onClick={onEdit} disabled={busy}>
                  Load into composer to revise
                </button>
              </section>
            )}

            {memo ? (
              <section className={styles.nextCard} aria-labelledby="memo-title">
                <div className={styles.sectionHeading}>
                  <FileText size={18} aria-hidden="true" />
                  <div>
                    <h3 id="memo-title">Founder Decision Memo</h3>
                    <p>{memo.target_persona}</p>
                  </div>
                </div>
                <div className={styles.nextAction}>
                  <strong>First validation experiment</strong>
                  <p>{memo.first_validation_experiment}</p>
                </div>
                <p>{memo.buyer_obstacle_relieved}</p>
                {memo.evidence_backing.length > 0 && (
                  <details className={styles.disclosure} open>
                    <summary>
                      Supporting evidence
                      <ChevronDown size={15} aria-hidden="true" />
                    </summary>
                    <ul className={styles.checkList}>
                      {memo.evidence_backing.map((item, index) => (
                        <li key={index}>
                          <Check size={15} aria-hidden="true" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </section>
            ) : (
              checkpoint && (
                <section className={styles.nextCard} aria-labelledby="checkpoint-title">
                  <div className={styles.sectionHeading}>
                    <ClipboardList size={18} aria-hidden="true" />
                    <div>
                      <h3 id="checkpoint-title">Human Checkpoint Review</h3>
                      <p>Verify these assumptions before unlocking your Founder Decision Memo.</p>
                    </div>
                  </div>
                  <ul className={styles.checkList}>
                    {checkpoint.key_assumptions_to_verify.map((item, index) => (
                      <li key={index}>
                        <Check size={15} aria-hidden="true" />
                        {item}
                      </li>
                    ))}
                  </ul>
                  <details className={styles.disclosure}>
                    <summary>
                      Kelly sizing &amp; regret framing
                      <ChevronDown size={15} aria-hidden="true" />
                    </summary>
                    <p>{checkpoint.kelly_sizing_advice}</p>
                    <p>{checkpoint.potential_regret_statement}</p>
                  </details>
                  {canApprove ? (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "10px" }}>
                      <button className="button button-primary" style={{ marginTop: 0 }} onClick={onApprove} disabled={busy}>
                        Approve &amp; generate memo
                        <ArrowUpRight size={15} aria-hidden="true" />
                      </button>
                      {onDecline && (
                        <button
                          className="button button-outline"
                          style={{ marginTop: 0, color: "#8c2841", borderColor: "#e6c3cb" }}
                          onClick={onDecline}
                          disabled={busy}
                        >
                          <XCircle size={15} aria-hidden="true" />
                          <span>Decline</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <p className={styles.muted}>Your account does not have permission to approve the checkpoint.</p>
                  )}
                </section>
              )
            )}

            {diagnosis && (
              <section className={styles.card} aria-labelledby="diagnosis-title">
                <div className={styles.sectionHeading}>
                  <AlertCircle size={18} aria-hidden="true" />
                  <div>
                    <h3 id="diagnosis-title">Value Equation Bottleneck</h3>
                    <p>{readable(diagnosis.bottleneck_dimension)}</p>
                  </div>
                </div>
                <p>{diagnosis.remediation_recommendation}</p>
              </section>
            )}
          </div>
        )}

        {activeTab === "scorecard" && scorecard && <ScoreBreakdown score={scorecard} />}

        {activeTab === "offers" && offers && (
          <section className={styles.card} aria-labelledby="offers-title">
            <div className={styles.sectionHeading}>
              <Package size={18} aria-hidden="true" />
              <div>
                <h3 id="offers-title">3-Tier Compounding Asset Funnel</h3>
                <p>Labor-to-asset reframed pricing, hours, and deliverables.</p>
              </div>
            </div>
            <div className={styles.offerGridSingleCol}>
              {(
                [
                  ["Lead magnet", offers.lead_magnet],
                  ["Core offer", offers.core_offer],
                  ["Recurring support", offers.backend_asset],
                ] as const
              ).map(([name, offer]) => (
                <article className={styles.offer} key={name}>
                  <span>{name}</span>
                  <h4>{offer.title}</h4>
                  <p>{offer.tagline}</p>
                  <div className={styles.offerMeta}>
                    <strong>
                      {offer.price_point_usd === 0 ? "Free" : currency.format(offer.price_point_usd)}
                      {offer.is_recurring && <small> recurring</small>}
                    </strong>
                    <span>{numberFormat.format(offer.target_delivery_hours)} h delivery</span>
                  </div>
                  <ul className={styles.checkList}>
                    {offer.deliverables.map((item, index) => (
                      <li key={index}>
                        <Check size={14} aria-hidden="true" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </section>
        )}

        {activeTab === "diagnostics" && (
          <section className={styles.card} aria-labelledby="details-title">
            <div className={styles.sectionHeading}>
              <FileText size={18} aria-hidden="true" />
              <div>
                <h3 id="details-title">Pipeline Diagnostics &amp; Telemetry</h3>
                <p>Inspect full schema outputs, optimization layers, and run logs.</p>
              </div>
            </div>
            {details.map(
              ([label, value]) =>
                value != null && (
                  <details key={label} className={styles.disclosure}>
                    <summary>
                      {label}
                      <ChevronDown size={15} aria-hidden="true" />
                    </summary>
                    <div className={styles.rawDetails}>
                      <DetailValue value={value} />
                    </div>
                  </details>
                )
            )}
          </section>
        )}
      </div>
    </aside>
  );
}
