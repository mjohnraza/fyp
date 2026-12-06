"use client";

import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  GitMerge,
  Layers,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";
import { SiteFooter, SiteHeader } from "../../components/site-shell";
import {
  type AuthorityCustomInputs,
  DEFAULT_CUSTOM_ANSWERS,
  DEFAULT_MCQ_ANSWERS,
  fetchLatestAuthority,
  generateAndSaveAuthority,
  HUMANIZED_AUTHORITY_MCQS,
  loadLocalAuthority,
  type AuthorityProfileRecord,
} from "./authority-store";
import styles from "./authority.module.css";

const STARTER_QUICK_PICKS = [
  { key: "WORKFLOW_AUTOMATION", label: "Workflow automation", skills: "python, fastapi, n8n, docker" },
  { key: "DATA_ETL_PIPELINES", label: "Data & ETL pipelines", skills: "sql, dbt, python, airflow" },
  { key: "COMPLIANCE_SECURITY", label: "Compliance & security", skills: "soc2, iam, terraform, aws" },
  { key: "DEVELOPER_TOOLING", label: "Developer tooling", skills: "typescript, cli, sdk, ci/cd" },
];

export default function AuthorityView() {
  const router = useRouter();
  const [founderName, setFounderName] = useState("Ahmed");
  const [mcqAnswers, setMcqAnswers] = useState<Record<string, string>>(DEFAULT_MCQ_ANSWERS);
  const [customAnswers, setCustomAnswers] = useState<AuthorityCustomInputs>(DEFAULT_CUSTOM_ANSWERS);
  const [evidenceNote, setEvidenceNote] = useState("");
  const [openMcq, setOpenMcq] = useState<string>("q1_focus");
  const [showIntakeToggle, setShowIntakeToggle] = useState(true);
  const [showIntersectionsToggle, setShowIntersectionsToggle] = useState(true);
  const [showStages, setShowStages] = useState(false);

  const [authority, setAuthority] = useState<AuthorityProfileRecord | null>(null);
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const local = loadLocalAuthority();
    if (local) {
      setAuthority(local);
      setFounderName(local.founder_name || "Ahmed");
      if (local.mcq_answers && Object.keys(local.mcq_answers).length > 0) {
        setMcqAnswers({ ...DEFAULT_MCQ_ANSWERS, ...local.mcq_answers });
      }
      if (local.custom_answers) {
        setCustomAnswers({ ...DEFAULT_CUSTOM_ANSWERS, ...local.custom_answers });
      }
    }
    void fetchLatestAuthority().then((latest) => {
      if (latest) {
        setAuthority(latest);
        setFounderName(latest.founder_name || "Ahmed");
        if (latest.mcq_answers && Object.keys(latest.mcq_answers).length > 0) {
          setMcqAnswers({ ...DEFAULT_MCQ_ANSWERS, ...latest.mcq_answers });
        }
        if (latest.custom_answers) {
          setCustomAnswers({ ...DEFAULT_CUSTOM_ANSWERS, ...latest.custom_answers });
        }
      }
    });
  }, []);

  async function handleGenerate(overrideAnswers?: Record<string, string>) {
    setGenerating(true);
    setNotice("");
    try {
      const result = await generateAndSaveAuthority({
        authority_id: authority?.authority_id,
        founder_name: founderName.trim() || "Ahmed",
        mcq_answers: overrideAnswers ?? mcqAnswers,
        custom_answers: customAnswers,
        evidence_note: evidenceNote,
      });
      setAuthority(result);
      setNotice("Authority profile, intake breakdown, and skill intersections are ready.");
    } catch {
      setNotice("Could not save to server right now. Check that the backend API is running.");
    } finally {
      setGenerating(false);
    }
  }

  function handleQuickCategoryPick(categoryKey: string) {
    const next = { ...mcqAnswers, q1_focus: categoryKey };
    setMcqAnswers(next);
    void handleGenerate(next);
  }

  function handleApplyToWorkspace() {
    if (authority) {
      window.localStorage.setItem("agentic-os:authority:onboarding-done", "1");
    }
    router.push("/app?from=authority");
  }

  const intersectionCount = authority?.capability_intersections?.length ?? 0;
  const clusterCount = authority?.capability_clusters?.length ?? 0;

  return (
    <div className={styles.page}>
      <a href="#main" className="skip-link">
        Skip to Authority setup
      </a>
      <SiteHeader isLanding={false} />

      <main id="main" className={styles.shell}>
        <header className={styles.header}>
          <div className={styles.headerTop}>
            <div>
              <span className={styles.kicker}>
                <span aria-hidden="true">👑</span> Authority Setup
              </span>
              <h1>Set up your founder authority 👑</h1>
              <p>
                Answer six plain questions to build your intake breakdown, find harder-to-copy skill intersections, and
                fill your workspace before you start.
              </p>
            </div>
            <div className={styles.stats}>
              <div className={styles.statPill}>
                <small>Intake parts</small>
                <strong>4 / 4</strong>
              </div>
              <div className={styles.statPill}>
                <small>Skill clusters</small>
                <strong>{clusterCount}</strong>
              </div>
              <div className={styles.statPill}>
                <small>Intersections</small>
                <strong>{intersectionCount}</strong>
              </div>
            </div>
          </div>
        </header>

        <section className={styles.grid}>
          {/* Left: Humanized MCQs + Starter Picks */}
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h2>Quick Intake Questions (6 MCQs)</h2>
            </div>

            <div className={styles.cardBody}>
              <div className={styles.field}>
                <label htmlFor="auth-founder-name">Your name</label>
                <input
                  id="auth-founder-name"
                  className={styles.input}
                  value={founderName}
                  onChange={(e) => setFounderName(e.target.value)}
                  placeholder="Ahmed"
                />
              </div>

              <div className={styles.field}>
                <label>Or start from one click focus</label>
                <div className={styles.categoryQuickRow}>
                  {STARTER_QUICK_PICKS.map((pick) => {
                    const active = mcqAnswers.q1_focus === pick.key;
                    return (
                      <button
                        key={pick.key}
                        type="button"
                        className={`${styles.quickPill} ${active ? styles.quickPillActive : ""}`}
                        onClick={() => handleQuickCategoryPick(pick.key)}
                      >
                        <Sparkles size={13} aria-hidden="true" />
                        <span>{pick.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {HUMANIZED_AUTHORITY_MCQS.map((q, index) => {
                const isOpen = openMcq === q.id;
                const chosenValue = mcqAnswers[q.id];
                const chosenOption = q.options.find((o) => o.value === chosenValue) ?? q.options[0];
                return (
                  <div key={q.id} className={styles.mcqCard}>
                    <button
                      type="button"
                      className={styles.mcqTrigger}
                      aria-expanded={isOpen}
                      onClick={() => setOpenMcq(isOpen ? "" : q.id)}
                    >
                      <span className={styles.mcqQText}>
                        <small>
                          Question {index + 1} of {HUMANIZED_AUTHORITY_MCQS.length} · {q.pillar}
                        </small>
                        <strong>{q.question}</strong>
                      </span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                        <span className={styles.mcqAnswerBadge}>{chosenOption.label}</span>
                        <span className={`${styles.toggleArrowBadge} ${isOpen ? styles.toggleArrowBadgeOpen : ""}`}>
                          <ChevronRight size={14} aria-hidden="true" />
                        </span>
                      </span>
                    </button>

                    {isOpen && (
                      <div className={styles.mcqOptions}>
                        {q.options.map((opt) => {
                          const selected = chosenValue === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              className={`${styles.mcqOptionBtn} ${selected ? styles.mcqOptionActive : ""}`}
                              onClick={() => {
                                setMcqAnswers((prev) => ({ ...prev, [q.id]: opt.value }));
                                const nextQ = HUMANIZED_AUTHORITY_MCQS[index + 1];
                                if (nextQ) setOpenMcq(nextQ.id);
                              }}
                            >
                              <strong>{opt.label}</strong>
                              <small>{opt.hint}</small>
                            </button>
                          );
                        })}

                        <div className={styles.field} style={{ paddingTop: 6 }}>
                          <label htmlFor={`custom-${q.id}`}>{q.customLabel}</label>
                          {q.id === "q5_hours" ? (
                            <input
                              id={`custom-${q.id}`}
                              type="number"
                              min={1}
                              max={100}
                              className={styles.input}
                              placeholder={q.customPlaceholder}
                              value={customAnswers.q5_hours_custom ?? ""}
                              onChange={(e) => {
                                const val = e.target.value ? Number(e.target.value) : undefined;
                                setCustomAnswers((prev) => ({ ...prev, q5_hours_custom: val }));
                              }}
                            />
                          ) : q.id === "q6_budget" ? (
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                              <input
                                id={`custom-${q.id}`}
                                type="number"
                                min={0}
                                max={1000000}
                                className={styles.input}
                                placeholder="Budget USD (e.g. 300)"
                                value={customAnswers.q6_budget_custom ?? ""}
                                onChange={(e) => {
                                  const val = e.target.value ? Number(e.target.value) : undefined;
                                  setCustomAnswers((prev) => ({ ...prev, q6_budget_custom: val }));
                                }}
                              />
                              <input
                                type="number"
                                min={1}
                                max={60}
                                className={styles.input}
                                placeholder="Months (e.g. 6)"
                                value={customAnswers.q6_horizon_custom ?? ""}
                                onChange={(e) => {
                                  const val = e.target.value ? Number(e.target.value) : undefined;
                                  setCustomAnswers((prev) => ({ ...prev, q6_horizon_custom: val }));
                                }}
                              />
                            </div>
                          ) : (
                            <input
                              id={`custom-${q.id}`}
                              className={styles.input}
                              placeholder={q.customPlaceholder}
                              value={
                                (customAnswers[`${q.id}_custom` as keyof AuthorityCustomInputs] as string | undefined) ??
                                ""
                              }
                              onChange={(e) =>
                                setCustomAnswers((prev) => ({
                                  ...prev,
                                  [`${q.id}_custom`]: e.target.value,
                                }))
                              }
                            />
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              <div className={styles.field}>
                <label htmlFor="auth-evidence-note">Optional proof note</label>
                <input
                  id="auth-evidence-note"
                  className={styles.input}
                  value={evidenceNote}
                  onChange={(e) => setEvidenceNote(e.target.value)}
                  placeholder="Example: cut weekly CSV cleanup from 6 hours to 10 minutes"
                />
              </div>

              <div className={styles.actionsRow}>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={() => void handleGenerate()}
                  disabled={generating}
                >
                  <span aria-hidden="true">👑</span>
                  <span>{generating ? "Generating..." : "Generate Authority"}</span>
                </button>
                {authority && (
                  <button type="button" className={styles.softBtn} onClick={handleApplyToWorkspace}>
                    <span>Open in Workspace</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>

                  {/* Right: 4-Part Intake Breakdown + Capability Intersections */}
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h2>👑 Intake Breakdown &amp; Capability Intersections</h2>
              {authority && (
                <button type="button" className={styles.softBtn} onClick={handleApplyToWorkspace}>
                  <span>Use in Workspace</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              )}
            </div>

            <div className={styles.cardBody}>
              {notice && <div className={styles.notice}>{notice}</div>}

              {!authority ? (
                <div className={styles.heroBox}>
                  <h3>Click Generate Authority or choose a focus pill</h3>
                  <p>
                    Your answers break down into four parts (Capability, Context, Constraints, and Evidence) and
                    highlight skill combinations you can take straight into the Workspace.
                  </p>
                </div>
              ) : (
                <>
                  <div className={styles.heroBox}>
                    <h3>👑 {authority.authority_title}</h3>
                    <p>{authority.authority_statement}</p>
                    <div className={styles.chipList} style={{ marginTop: 4 }}>
                      <span className={styles.chip}>{authority.category_label}</span>
                      <span className={styles.chip}>{authority.available_hours}h / wk</span>
                      <span className={styles.chip}>${authority.budget_usd}</span>
                      <span className={styles.chip}>{authority.time_horizon_months} mo</span>
                    </div>
                  </div>

                  {/* Toggleable Proposal Section 6.b: 4-Part Intake Breakdown */}
                  <div className={styles.mcqCard}>
                    <button
                      type="button"
                      className={styles.mcqTrigger}
                      aria-expanded={showIntakeToggle}
                      onClick={() => setShowIntakeToggle((v) => !v)}
                    >
                      <span className={styles.mcqQText}>
                        <small>Intake Summary</small>
                        <strong>4-Part Intake Breakdown (Capability · Context · Constraints · Evidence)</strong>
                      </span>
                      <span className={`${styles.toggleArrowBadge} ${showIntakeToggle ? styles.toggleArrowBadgeOpen : ""}`}>
                        <ChevronRight size={14} aria-hidden="true" />
                      </span>
                    </button>
                    {showIntakeToggle && (
                      <div className={styles.mcqOptions}>
                        <div className={styles.intakeGrid}>
                          <div className={styles.intakeCard}>
                            <h4>{authority.intake_breakdown.capability?.title || "1. Capability"}</h4>
                            <div className={styles.chipList}>
                              {(authority.intake_breakdown.capability?.detected_skills || []).map((sk) => (
                                <span key={sk} className={styles.chip}>
                                  {sk}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className={styles.intakeCard}>
                            <h4>{authority.intake_breakdown.context?.title || "2. Context"}</h4>
                            <p>
                              <strong>Buyers:</strong> {authority.intake_breakdown.context?.target_buyers}
                            </p>
                            <p>
                              <strong>Channel:</strong> {authority.intake_breakdown.context?.preferred_channel}
                            </p>
                          </div>

                          <div className={styles.intakeCard}>
                            <h4>{authority.intake_breakdown.constraints?.title || "3. Constraints"}</h4>
                            <p>
                              {authority.available_hours} hours per week, ${authority.budget_usd} budget,{" "}
                              {authority.time_horizon_months} month horizon.
                            </p>
                            <p>
                              Checks flagged:{" "}
                              <strong>{authority.intake_breakdown.constraints?.feasibility_flags ?? 0}</strong>
                            </p>
                          </div>

                          <div className={styles.intakeCard}>
                            <h4>{authority.intake_breakdown.evidence?.title || "4. Evidence"}</h4>
                            <p>{authority.intake_breakdown.evidence?.readiness}</p>
                            <p>
                              <strong>Status:</strong> {authority.intake_breakdown.evidence?.verification_status}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Toggleable Capability Intersections */}
                  <div className={styles.mcqCard}>
                    <button
                      type="button"
                      className={styles.mcqTrigger}
                      aria-expanded={showIntersectionsToggle}
                      onClick={() => setShowIntersectionsToggle((v) => !v)}
                    >
                      <span className={styles.mcqQText}>
                        <small>Intersection Miner</small>
                        <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                          <GitMerge size={14} aria-hidden="true" />
                          <span>Capability Intersections ({authority.capability_intersections.length})</span>
                        </strong>
                      </span>
                      <span className={`${styles.toggleArrowBadge} ${showIntersectionsToggle ? styles.toggleArrowBadgeOpen : ""}`}>
                        <ChevronRight size={14} aria-hidden="true" />
                      </span>
                    </button>
                    {showIntersectionsToggle && (
                      <div className={styles.mcqOptions}>
                        {authority.capability_intersections.map((inter) => (
                          <div key={inter.intersection_id} className={styles.intersectionCard}>
                            <div className={styles.intersectionTop}>
                              <strong>{inter.cluster_names.join(" + ")}</strong>
                              <span className={styles.scoreTag}>
                                Uniqueness {Math.round(inter.uniqueness_score * 100)}%
                              </span>
                            </div>
                            <div className={styles.chipList}>
                              {inter.combined_capabilities.map((cap) => (
                                <span key={cap} className={styles.chip}>
                                  {cap}
                                </span>
                              ))}
                            </div>
                            <p style={{ margin: 0, fontSize: "0.8rem" }}>{inter.leverage_description}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Contradictions if any */}
                  {authority.contradictions.length > 0 && (
                    <div className={styles.field}>
                      <label>Scope Check Notes ({authority.contradictions.length})</label>
                      {authority.contradictions.map((flag, i) => (
                        <div key={i} className={styles.notice}>
                          <strong>{flag.dimension}:</strong> {flag.issue} {flag.suggested_correction}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Collapsible Fig. 2 Handoff Pipeline */}
                  <div className={styles.mcqCard}>
                    <button
                      type="button"
                      className={styles.mcqTrigger}
                      aria-expanded={showStages}
                      onClick={() => setShowStages((v) => !v)}
                    >
                      <span className={styles.mcqQText}>
                        <small>Workflow Trace</small>
                        <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                          <Layers size={14} aria-hidden="true" />
                          <span>Intake Processing Steps ({authority.fig2_handoff_stages.length})</span>
                        </strong>
                      </span>
                      <span className={`${styles.toggleArrowBadge} ${showStages ? styles.toggleArrowBadgeOpen : ""}`}>
                        <ChevronRight size={14} aria-hidden="true" />
                      </span>
                    </button>
                    {showStages && (
                      <div className={styles.mcqOptions}>
                        <div className={styles.stageList}>
                          {authority.fig2_handoff_stages.map((st) => (
                            <div key={st.stage} className={styles.stageRow}>
                              <span>
                                <strong>{st.stage}:</strong> {st.detail}
                              </span>
                              <span className={styles.scoreTag}>
                                <CheckCircle2 size={12} style={{ verticalAlign: "middle", marginRight: 3 }} />
                                {st.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter isLanding={false} />
    </div>
  );
}
