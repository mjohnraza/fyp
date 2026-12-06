"use client";

import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  GitMerge,
  Layers,
  Sparkles,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SiteFooter, SiteHeader } from "../../components/site-shell";
import {
  type AuthorityCustomInputs,
  DEFAULT_CUSTOM_ANSWERS,
  DEFAULT_MCQ_ANSWERS,
  fetchLatestAuthority,
  generateAndSaveAuthority,
  HUMANIZED_AUTHORITY_MCQS,
  normalizeCustomAnswers,
  onboardingKeyForUser,
  type AuthorityProfileRecord,
} from "./authority-store";
import styles from "./authority.module.css";

// Intersections name their clusters without the " Capability Cluster" suffix
// that the clusterer adds, so match on a normalised key.
function clusterLookupKey(name: string): string {
  return name.replace(/\s*capability cluster\s*$/i, "").trim().toLowerCase();
}

const ROLE_QUICK_PICKS = [
  { key: "STUDENT", label: "🎓 Student" },
  { key: "TEACHER_EDUCATOR", label: "👩‍🏫 Teacher / Tutor" },
  { key: "CREATOR_DESIGNER", label: "🎨 Design & Writing" },
  { key: "SOFTWARE_DATA", label: "💻 Tech & Data" },
  { key: "BUSINESS_OPS", label: "📋 Ops & Coaching" },
];

export default function AuthorityView() {
  const router = useRouter();
  const [userId, setUserId] = useState<string>("");
  const [founderName, setFounderName] = useState("");
  const [accountName, setAccountName] = useState("");
  const [mcqAnswers, setMcqAnswers] = useState<Record<string, string>>(DEFAULT_MCQ_ANSWERS);
  const [customAnswers, setCustomAnswers] = useState<AuthorityCustomInputs>(DEFAULT_CUSTOM_ANSWERS);
  const [openMcq, setOpenMcq] = useState<string>("q1_focus");
  const [showIntakeToggle, setShowIntakeToggle] = useState(true);
  const [showIntersectionsToggle, setShowIntersectionsToggle] = useState(true);
  const [showStages, setShowStages] = useState(false);

  const [authority, setAuthority] = useState<AuthorityProfileRecord | null>(null);
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState("");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  // Every editable field (options, written answers, name) shares one draft, so a
  // debounced auto-save always sends the newest values even when the user keeps typing.
  const draftRef = useRef({ answers: mcqAnswers, custom: customAnswers, founderName: "" });
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveSeq = useRef(0);
  const lastSavedRef = useRef("");
  const persistRef = useRef(persistAnswers);
  // Set as soon as the user edits anything, so a slow initial load cannot
  // overwrite a fresh click or typed answer with the older saved record.
  const dirtyRef = useRef(false);

  useEffect(() => {
    draftRef.current = { answers: mcqAnswers, custom: customAnswers, founderName };
  }, [mcqAnswers, customAnswers, founderName]);

  useEffect(() => {
    persistRef.current = persistAnswers;
  });

  useEffect(
    () => () => {
      if (saveTimer.current) {
        clearTimeout(saveTimer.current);
        saveTimer.current = null;
        // Flush a pending edit so leaving the page never loses typed text.
        const draft = draftRef.current;
        void persistRef.current(draft.answers, draft.custom, true, draft.founderName);
      }
    },
    []
  );

  useEffect(() => {
    void (async () => {
      let currentUserId = "";
      let currentFullName = "";
      try {
        const meRes = await fetch("/api/v1/auth/me", { headers: { "X-Workspace-Request": "1" } });
        if (meRes.ok) {
          const me = (await meRes.json()) as { user_id?: string; full_name?: string };
          currentUserId = me.user_id || "";
          currentFullName = me.full_name || "";
          setAccountName(currentFullName);
          setUserId(currentUserId);
          if (currentFullName) setFounderName(currentFullName);
        }
      } catch {
        // Ignore if checking offline
      }

      const latest = await fetchLatestAuthority(currentUserId || undefined);
      if (latest && !dirtyRef.current) {
        setAuthority(latest);
        const loadedName = latest.founder_name || currentFullName || "Founder";
        setFounderName(loadedName);
        const loadedAnswers =
          latest.mcq_answers && Object.keys(latest.mcq_answers).length > 0
            ? { ...DEFAULT_MCQ_ANSWERS, ...latest.mcq_answers }
            : DEFAULT_MCQ_ANSWERS;
        const loadedCustom = normalizeCustomAnswers(latest.custom_answers);
        setMcqAnswers(loadedAnswers);
        setCustomAnswers(loadedCustom);
        // Remember what the server already has so blurring an untouched field
        // does not trigger a redundant profile rebuild.
        lastSavedRef.current = answerSignature(loadedAnswers, loadedCustom, loadedName);
      }
    })();
  }, []);

  function answerSignature(
    answers: Record<string, string>,
    custom: AuthorityCustomInputs,
    name: string
  ): string {
    return JSON.stringify({
      answers,
      custom: normalizeCustomAnswers(custom),
      name: name.trim(),
    });
  }

  async function persistAnswers(
    answers: Record<string, string>,
    custom: AuthorityCustomInputs,
    silentUpdate: boolean,
    nameOverride?: string,
    force = false
  ) {
    const effectiveName = (nameOverride ?? founderName).trim() || accountName || "Founder";
    const signature = answerSignature(answers, custom, effectiveName);
    // Typed fields blur, re-render and re-schedule often; skip identical saves.
    if (!force && signature === lastSavedRef.current) return;
    const seq = ++saveSeq.current;
    setGenerating(true);
    setSaveState("saving");
    if (!silentUpdate) setNotice("");
    try {
      const result = await generateAndSaveAuthority(
        {
          authority_id: authority?.authority_id,
          founder_name: effectiveName,
          mcq_answers: answers,
          custom_answers: normalizeCustomAnswers(custom),
        },
        userId || undefined
      );
      lastSavedRef.current = signature;
      setSaveState("saved");
      if (seq !== saveSeq.current) return;
      setAuthority(result);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(onboardingKeyForUser(userId || undefined), "1");
      }
      setNotice(
        silentUpdate
          ? "Answer saved — your Authority profile is updated."
          : "Your authority profile, breakdown, and skill intersections are updated."
      );
    } catch {
      setSaveState("error");
      if (seq !== saveSeq.current) return;
      setNotice("Please sign in to save your authority profile, then pick an option again.");
    } finally {
      if (seq === saveSeq.current) setGenerating(false);
    }
  }

  function handleGenerate() {
    void persistAnswers(mcqAnswers, customAnswers, false, founderName, true);
  }

  // Debounced auto-save so quick successive edits produce one profile update.
  function scheduleSave(delay: number) {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveTimer.current = null;
      const draft = draftRef.current;
      void persistAnswers(draft.answers, draft.custom, true, draft.founderName);
    }, delay);
  }

  function updateDraft(patch: Partial<typeof draftRef.current>, delay: number) {
    dirtyRef.current = true;
    draftRef.current = { ...draftRef.current, ...patch };
    scheduleSave(delay);
  }

  // Every click selects. Clearing is explicit, so a second click on the same
  // option never looks like a dead click.
  function handleOptionPick(questionId: string, value: string) {
    if (draftRef.current.answers[questionId] === value) return;
    const next = { ...draftRef.current.answers, [questionId]: value };
    setMcqAnswers(next);
    updateDraft({ answers: next }, 400);
  }

  function handleClearOption(questionId: string) {
    const next = { ...draftRef.current.answers };
    delete next[questionId];
    setMcqAnswers(next);
    updateDraft({ answers: next }, 400);
  }

  function handleQuickRolePick(roleKey: string) {
    const next = { ...draftRef.current.answers, q1_focus: roleKey };
    setMcqAnswers(next);
    updateDraft({ answers: next }, 400);
  }

  // Typed answers auto-save too, slightly later than clicks so typing keeps up.
  function handleCustomFieldChange(
    key: keyof AuthorityCustomInputs,
    value: string | number | undefined
  ) {
    const next = { ...draftRef.current.custom, [key]: value } as AuthorityCustomInputs;
    setCustomAnswers(next);
    updateDraft({ custom: next }, 900);
  }

  function handleFounderNameChange(value: string) {
    setFounderName(value);
    updateDraft({ founderName: value }, 900);
  }

  function handleApplyToWorkspace() {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(onboardingKeyForUser(userId || undefined), "1");
    }
    router.push("/app?from=authority");
  }

  const intersectionCount = authority?.capability_intersections?.length ?? 0;
  const clusterCount = authority?.capability_clusters?.length ?? 0;
  const clusterByName = new Map(
    (authority?.capability_clusters ?? []).map((cluster) => [clusterLookupKey(cluster.name), cluster] as const)
  );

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
              <h1>Your personal background &amp; skill setup 👑</h1>
              <p>
                Write your own background, skills, and proof (or pick quick examples below). This page belongs strictly
                to your account and sets up your workspace cleanly.
              </p>
            </div>
            <div className={styles.stats}>
              <div className={styles.statPill}>
                <small>Intake parts</small>
                <strong>4 / 4</strong>
              </div>
              <div className={styles.statPill}>
                <small>Skill groups</small>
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
          {/* Left: Written Inputs First + Open-Ended MCQs */}
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h2>Tell us about yourself (Written + Quick Picks)</h2>
              {saveState !== "idle" && (
                <span
                  className={`${styles.saveIndicator} ${
                    saveState === "saving"
                      ? styles.saveIndicatorSaving
                      : saveState === "saved"
                        ? styles.saveIndicatorSaved
                        : styles.saveIndicatorError
                  }`}
                  role="status"
                  aria-live="polite"
                >
                  <span className={styles.saveDot} aria-hidden="true" />
                  {saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved" : "Not saved"}
                </span>
              )}
            </div>

            <div className={styles.cardBody}>
              <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--muted)" }}>
                Pick an option or type your own answer — your Authority profile saves automatically.
              </p>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div className={styles.field}>
                  <label htmlFor="auth-founder-name">Your name</label>
                  <input
                    id="auth-founder-name"
                    className={styles.input}
                    value={founderName}
                    onChange={(e) => handleFounderNameChange(e.target.value)}
                    onBlur={() => scheduleSave(0)}
                    placeholder="Your name"
                  />
                </div>
                <div className={styles.field}>
                  <label htmlFor="auth-role-summary">Your role (student, teacher, designer...)</label>
                  <input
                    id="auth-role-summary"
                    className={styles.input}
                    value={customAnswers.role_summary}
                    onChange={(e) => handleCustomFieldChange("role_summary", e.target.value)}
                    onBlur={() => scheduleSave(0)}
                    placeholder="e.g. Math Teacher, CS Student"
                  />
                </div>
              </div>

              <div className={styles.field}>
                <label htmlFor="auth-target-buyer">Who do you want to help? (Optional)</label>
                <input
                  id="auth-target-buyer"
                  className={styles.input}
                  value={customAnswers.target_buyer_custom}
                  onChange={(e) => handleCustomFieldChange("target_buyer_custom", e.target.value)}
                  onBlur={() => scheduleSave(0)}
                  placeholder="e.g. college students preparing for exams, local shops, busy founders"
                />
              </div>

              <div className={styles.field}>
                <label>Optional starting role</label>
                <div className={styles.categoryQuickRow}>
                  {ROLE_QUICK_PICKS.map((pick) => {
                    const active = mcqAnswers.q1_focus === pick.key;
                    return (
                      <button
                        key={pick.key}
                        type="button"
                        className={`${styles.quickPill} ${active ? styles.quickPillActive : ""}`}
                        onClick={() => handleQuickRolePick(pick.key)}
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
                const chosenOption = chosenValue ? q.options.find((o) => o.value === chosenValue) : undefined;
                const customKey = `${q.id}_custom` as keyof AuthorityCustomInputs;
                const customText =
                  q.id === "q5_hours"
                    ? typeof customAnswers.q5_hours_custom === "number"
                      ? `${customAnswers.q5_hours_custom} hrs/wk`
                      : ""
                    : q.id === "q6_budget"
                      ? typeof customAnswers.q6_budget_custom === "number"
                        ? `$${customAnswers.q6_budget_custom}`
                        : ""
                      : String(customAnswers[customKey] ?? "");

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
                          Question {index + 1} of {HUMANIZED_AUTHORITY_MCQS.length} · {q.pillar} · Multiple choice
                        </small>
                        <strong>{q.question}</strong>
                      </span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                        <span className={styles.mcqAnswerBadge}>
                          {generating
                            ? "Saving..."
                            : customText
                              ? customText.slice(0, 24)
                              : chosenOption
                                ? chosenOption.label
                                : "Write or pick"}
                        </span>
                        <span className={`${styles.toggleArrowBadge} ${isOpen ? styles.toggleArrowBadgeOpen : ""}`}>
                          <ChevronRight size={14} aria-hidden="true" />
                        </span>
                      </span>
                    </button>

                    {isOpen && (
                      <div className={styles.mcqOptions}>
                        {/* Written Input Placed Prominently First */}
                        <div className={styles.field} style={{ paddingBottom: 6 }}>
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
                              onChange={(e) =>
                                handleCustomFieldChange(
                                  "q5_hours_custom",
                                  e.target.value ? Number(e.target.value) : undefined
                                )
                              }
                              onBlur={() => scheduleSave(0)}
                            />
                          ) : q.id === "q6_budget" ? (
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                              <input
                                id={`custom-${q.id}`}
                                type="number"
                                min={0}
                                max={1000000}
                                className={styles.input}
                                placeholder="Budget USD (e.g. 50)"
                                value={customAnswers.q6_budget_custom ?? ""}
                                onChange={(e) =>
                                  handleCustomFieldChange(
                                    "q6_budget_custom",
                                    e.target.value ? Number(e.target.value) : undefined
                                  )
                                }
                                onBlur={() => scheduleSave(0)}
                              />
                              <input
                                type="number"
                                min={1}
                                max={60}
                                className={styles.input}
                                placeholder="Months (e.g. 3)"
                                value={customAnswers.q6_horizon_custom ?? ""}
                                onChange={(e) =>
                                  handleCustomFieldChange(
                                    "q6_horizon_custom",
                                    e.target.value ? Number(e.target.value) : undefined
                                  )
                                }
                                onBlur={() => scheduleSave(0)}
                              />
                            </div>
                          ) : (
                            <textarea
                              id={`custom-${q.id}`}
                              rows={2}
                              className={styles.input}
                              style={{ resize: "vertical", minHeight: 68 }}
                              placeholder={q.customPlaceholder}
                              value={String(customAnswers[customKey] ?? "")}
                              onChange={(e) => handleCustomFieldChange(customKey, e.target.value)}
                              onBlur={() => scheduleSave(0)}
                            />
                          )}
                        </div>

                        <small style={{ color: "var(--muted)", fontSize: "0.75rem", fontWeight: 600 }}>
                          Options (click to select):
                        </small>
                        {q.options.map((opt) => {
                          const selected = chosenValue === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              className={`${styles.mcqOptionBtn} ${selected ? styles.mcqOptionActive : ""}`}
                              aria-pressed={selected}
                              onClick={() => handleOptionPick(q.id, opt.value)}
                            >
                              <span className={styles.mcqOptionTop}>
                                <strong>{opt.label}</strong>
                                <span
                                  className={`${styles.mcqOptionMark} ${selected ? styles.mcqOptionMarkActive : ""}`}
                                  aria-hidden="true"
                                >
                                  {selected ? <Check size={12} strokeWidth={3} /> : null}
                                </span>
                              </span>
                              <small>{opt.hint}</small>
                            </button>
                          );
                        })}
                        {chosenValue && (
                          <button
                            type="button"
                            className={styles.mcqClearBtn}
                            onClick={() => handleClearOption(q.id)}
                          >
                            Clear this choice
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              <div className={styles.actionsRow}>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={() => void handleGenerate()}
                  disabled={generating}
                >
                  <span aria-hidden="true">👑</span>
                  <span>{generating ? "Building..." : "Build My Authority"}</span>
                </button>
                {authority && (
                  <button type="button" className={styles.softBtn} onClick={handleApplyToWorkspace}>
                    <span>Open Workspace with My Setup</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right: Per-User Breakdown + Capability Intersections */}
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h2>👑 Your Authority &amp; Skill Intersections</h2>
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
                  <h3>Your personalized setup appears here</h3>
                  <p>
                    Fill in your own skills and background on the left, then click <strong>Build My Authority</strong> to
                    see your 4-part intake breakdown and skill intersections.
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

                  {/* Toggleable 4-Part Intake Breakdown */}
                  <div className={styles.mcqCard}>
                    <button
                      type="button"
                      className={styles.mcqTrigger}
                      aria-expanded={showIntakeToggle}
                      onClick={() => setShowIntakeToggle((v) => !v)}
                    >
                      <span className={styles.mcqQText}>
                        <small>Intake Summary</small>
                        <strong>4-Part Breakdown (Skills · Background · Constraints · Proof)</strong>
                      </span>
                      <span className={`${styles.toggleArrowBadge} ${showIntakeToggle ? styles.toggleArrowBadgeOpen : ""}`}>
                        <ChevronRight size={14} aria-hidden="true" />
                      </span>
                    </button>
                    {showIntakeToggle && (
                      <div className={styles.mcqOptions}>
                        <div className={styles.intakeGrid}>
                          <div className={styles.intakeCard}>
                            <h4>{authority.intake_breakdown.capability?.title || "1. Skills & Strengths"}</h4>
                            <div className={styles.chipList}>
                              {(authority.intake_breakdown.capability?.detected_skills || []).map((sk) => (
                                <span key={sk} className={styles.chip}>
                                  {sk}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className={styles.intakeCard}>
                            <h4>{authority.intake_breakdown.context?.title || "2. Background & Buyers"}</h4>
                            <p>
                              <strong>Who:</strong> {authority.intake_breakdown.context?.target_buyers}
                            </p>
                            <p>
                              <strong>Reach:</strong> {authority.intake_breakdown.context?.preferred_channel}
                            </p>
                          </div>

                          <div className={styles.intakeCard}>
                            <h4>{authority.intake_breakdown.constraints?.title || "3. Time & Budget"}</h4>
                            <p>
                              {authority.available_hours} hours per week, ${authority.budget_usd} budget,{" "}
                              {authority.time_horizon_months} month horizon.
                            </p>
                            <p>
                              Scope notes:{" "}
                              <strong>{authority.intake_breakdown.constraints?.feasibility_flags ?? 0}</strong>
                            </p>
                          </div>

                          <div className={styles.intakeCard}>
                            <h4>{authority.intake_breakdown.evidence?.title || "4. Proof Today"}</h4>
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
                        <small>Unique Combinations</small>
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
                            <div className={styles.decomposition}>
                              <small className={styles.decompCaption}>Skill decomposition</small>
                              {inter.cluster_names.map((name, groupIndex) => {
                                const cluster = clusterByName.get(clusterLookupKey(name));
                                return (
                                  <div key={`${inter.intersection_id}-${name}`} className={styles.decompGroup}>
                                    <span className={styles.decompGroupLabel}>
                                      {groupIndex + 1}. {name}
                                      {cluster
                                        ? ` · ${Math.round(cluster.cohesion_score * 100)}% fit`
                                        : ""}
                                    </span>
                                    <div className={styles.chipList}>
                                      {(cluster?.capabilities ?? []).map((cap) => (
                                        <span key={cap} className={styles.chip}>
                                          {cap}
                                        </span>
                                      ))}
                                      {!cluster && (
                                        <span className={styles.chip}>Skills folded into the combined stack</span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                              <div className={styles.decompCombined}>
                                <span className={styles.decompGroupLabel}>Combined capability stack</span>
                                <div className={styles.chipList}>
                                  {inter.combined_capabilities.map((cap) => (
                                    <span key={cap} className={styles.chip}>
                                      {cap}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </div>
                            <p style={{ margin: 0, fontSize: "0.8rem" }}>{inter.leverage_description}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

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

                  {/* Collapsible Processing Steps */}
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
                          <span>Setup Processing Steps ({authority.fig2_handoff_stages.length})</span>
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
