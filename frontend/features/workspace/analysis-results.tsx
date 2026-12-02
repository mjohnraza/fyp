import { AlertCircle, ArrowUpRight, Check, ChevronDown, ClipboardList, FileText, Target } from "lucide-react";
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

type Scorecard = Record<keyof typeof dimensions, number> & {
  opportunity_name: string;
  composite_score: number;
  recommendation: string;
  score_provenance: Record<string, string>;
};
type Checkpoint = {
  invitation_message: string;
  key_assumptions_to_verify: string[];
  potential_regret_statement: string;
  kelly_sizing_advice: string;
  user_confirmed: boolean;
};
type Memo = {
  primary_opportunity_title: string;
  target_persona: string;
  first_validation_experiment: string;
  buyer_obstacle_relieved: string;
  evidence_backing: string[];
};
type Offer = {
  title: string;
  tagline: string;
  target_delivery_hours: number;
  price_point_usd: number;
  is_recurring: boolean;
  deliverables: string[];
};
type ValueDiagnosis = {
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
  run_log?: unknown;
  optimization_audit?: unknown;
};

const statusLabels: Record<string, string> = {
  COMPLETED: "Memo ready",
  AWAITING_HUMAN_CHECKPOINT: "Awaiting your review",
  EARLY_EXIT_PARTIAL: "Partial analysis",
  LOW_CONFIDENCE_ESCALATED: "Low confidence",
};

const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
export const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2, minimumFractionDigits: 0 });
export function readable(value: string) {
  return value.toLowerCase().replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase());
}

function DetailValue({ value }: { value: unknown }) {
  if (value == null) return null;
  if (Array.isArray(value)) return value.length ? <ul>{value.map((item, index) => <li key={index}><DetailValue value={item} /></li>)}</ul> : <span>None</span>;
  if (typeof value === "object") {
    const entries = Object.entries(value).filter(([, item]) => item != null);
    return entries.length ? <dl>{entries.map(([key, item]) => <div key={key}><dt>{readable(key)}</dt><dd><DetailValue value={item} /></dd></div>)}</dl> : <span>None</span>;
  }
  return <>{typeof value === "boolean" ? (value ? "Yes" : "No") : String(value)}</>;
}

function ScoreBreakdown({ score }: { score: Scorecard }) {
  return <section className={styles.card} aria-labelledby="score-heading">
    <div className={styles.sectionHeading}>
      <Target size={19} aria-hidden="true" />
      <div><h3 id="score-heading">Score breakdown</h3><p>Ten dimensions scored on a scale of 0–10.</p></div>
    </div>
    <div className={styles.dimensionGrid}>
      {(Object.keys(dimensions) as (keyof typeof dimensions)[]).map((key) => <div className={styles.dimension} key={key}>
        <div><span>{dimensions[key]}</span><strong>{numberFormat.format(score[key])}<small> / 10</small></strong></div>
        <meter min={0} max={10} value={score[key]} aria-label={dimensions[key]} />
        {score.score_provenance?.[key] && <p>{score.score_provenance[key]}</p>}
      </div>)}
    </div>
  </section>;
}

type ResultProps = {
  result: AnalysisResult;
  category: string;
  busy: boolean;
  canApprove: boolean;
  onApprove: () => void;
  onEdit: () => void;
};

export default function AnalysisResults({ result, category, busy, canApprove, onApprove, onEdit }: ResultProps) {
  const { scorecard, human_checkpoint: checkpoint, founder_decision_memo: memo, product_suite: offers, value_diagnosis: diagnosis } = result;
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

  return <div className={styles.resultStack}>
    <section className={styles.summary} aria-labelledby="results-title">
      <div>
        <span className={styles.status} role="status" data-state={partial ? "attention" : memo ? "ready" : "review"}>{memo ? <Check size={14} aria-hidden="true" /> : <ClipboardList size={14} aria-hidden="true" />}{status}</span>
        <h2 id="results-title">{scorecard?.opportunity_name ?? memo?.primary_opportunity_title ?? "Analysis results"}</h2>
        <p className={styles.category}>{category}{result.from_cache && " · Cached result"}</p>
        {recommendation && <div className={styles.recommendation}><strong>{readable(recommendation)}</strong>{reason.length > 0 && <p>{reason.join(" - ")}</p>}</div>}
        {partial && <p className={styles.partial}>This run stopped before producing a full opportunity assessment. {result.status === "LOW_CONFIDENCE_ESCALATED" ? "Review the issues below before running it again." : "You can inspect the available details below."}</p>}
      </div>
      {scorecard && <div className={styles.score}>
        <span>Opportunity score</span><strong>{numberFormat.format(scorecard.composite_score)}<small> / 100</small></strong>
        <meter min={0} max={100} value={scorecard.composite_score} aria-label="Overall opportunity score" />
      </div>}
    </section>

    {result.status === "LOW_CONFIDENCE_ESCALATED" && !!result.decomposition?.contradictions?.length && <section className={styles.nextCard} aria-labelledby="constraint-issues-title">
      <div className={styles.sectionHeading}><AlertCircle size={19} aria-hidden="true" /><div><h3 id="constraint-issues-title">What to review before rerunning</h3></div></div>
      <div className={styles.dimensionGrid}>{result.decomposition.contradictions.map((item) => <div className={styles.dimension} key={item.dimension}>
        <strong>{item.dimension}</strong><p>{item.issue}</p><p>{item.suggested_correction}</p>
      </div>)}</div>
      <button className="button button-primary" type="button" onClick={onEdit} disabled={busy}>Update analysis inputs</button>
    </section>}

    {memo ? <section className={styles.nextCard} aria-labelledby="memo-title">
      <div className={styles.sectionHeading}><FileText size={19} aria-hidden="true" /><div><h3 id="memo-title">Founder Decision Memo</h3><p>{memo.target_persona}</p></div></div>
      <div className={styles.nextAction}><strong>First validation experiment</strong><p>{memo.first_validation_experiment}</p></div>
      <p>{memo.buyer_obstacle_relieved}</p>
      {memo.evidence_backing.length > 0 && <details className={styles.disclosure}><summary>Supporting evidence<ChevronDown size={16} aria-hidden="true" /></summary><ul className={styles.checkList}>{memo.evidence_backing.map((item, index) => <li key={index}><Check size={15} aria-hidden="true" />{item}</li>)}</ul></details>}
    </section> : checkpoint && <section className={styles.nextCard} aria-labelledby="checkpoint-title">
      <div className={styles.sectionHeading}><ClipboardList size={19} aria-hidden="true" /><div><h3 id="checkpoint-title">Review the founder checkpoint</h3><p>Check these assumptions before generating your memo.</p></div></div>
      <ul className={styles.checkList}>{checkpoint.key_assumptions_to_verify.map((item, index) => <li key={index}><Check size={15} aria-hidden="true" />{item}</li>)}</ul>
      <details className={styles.disclosure}><summary>Budget and decision guidance<ChevronDown size={16} aria-hidden="true" /></summary><p>{checkpoint.kelly_sizing_advice}</p><p>{checkpoint.potential_regret_statement}</p></details>
      {canApprove ? <button className="button button-primary" onClick={onApprove} disabled={busy}>Confirm and generate memo<ArrowUpRight size={15} aria-hidden="true" /></button>
        : <p className={styles.muted}>Your account does not have permission to approve the checkpoint.</p>}
    </section>}

    {scorecard && <ScoreBreakdown score={scorecard} />}

    {diagnosis && <section className={styles.card} aria-labelledby="diagnosis-title">
      <div className={styles.sectionHeading}><AlertCircle size={19} aria-hidden="true" /><div><h3 id="diagnosis-title">What to improve</h3><p>{readable(diagnosis.bottleneck_dimension)}</p></div></div>
      <p>{diagnosis.remediation_recommendation}</p>
    </section>}

    {offers && <section className={styles.card} aria-labelledby="offers-title">
      <div className={styles.sectionHeading}><ClipboardList size={19} aria-hidden="true" /><div><h3 id="offers-title">Proposed offers</h3><p>Estimated pricing and delivery effort for each tier.</p></div></div>
      <div className={styles.offerGrid}>{([["Lead magnet", offers.lead_magnet], ["Core offer", offers.core_offer], ["Recurring support", offers.backend_asset]] as const).map(([name, offer]) => <article className={styles.offer} key={name}>
        <span>{name}</span><h4>{offer.title}</h4><p>{offer.tagline}</p>
        <div className={styles.offerMeta}><strong>{offer.price_point_usd === 0 ? "Free" : currency.format(offer.price_point_usd)}{offer.is_recurring && <small> recurring</small>}</strong><span>{numberFormat.format(offer.target_delivery_hours)} h delivery</span></div>
        <ul className={styles.checkList}>{offer.deliverables.map((item, index) => <li key={index}><Check size={14} aria-hidden="true" />{item}</li>)}</ul>
      </article>)}</div>
    </section>}

    <section className={styles.card} aria-labelledby="details-title">
      <div className={styles.sectionHeading}><FileText size={19} aria-hidden="true" /><div><h3 id="details-title">Run details</h3><p>Inspect the full outputs and pipeline diagnostics.</p></div></div>
      {details.map(([label, value]) => value != null && <details key={label} className={styles.disclosure}>
        <summary>{label}<ChevronDown size={16} aria-hidden="true" /></summary><div className={styles.rawDetails}><DetailValue value={value} /></div>
      </details>)}
    </section>
    <div><button className="button button-outline" onClick={onEdit} disabled={busy}>Back to analysis setup</button></div>
  </div>;
}
