"use client";

import Link from "next/link";
import { BarChart3, ClipboardList, Compass, FileText, LoaderCircle, LogOut, Search, Workflow } from "lucide-react";
import AnalysisResults, { currency, readable, type AnalysisResult } from "./analysis-results";
import styles from "./workspace.module.css";
import { type FormEvent, useEffect, useState } from "react";
import { Brand } from "../../components/site-shell";
import SignIn from "./sign-in";

type User = { full_name: string; scopes: string[] };
type AuthOptions = { google: boolean; sandbox: boolean };
const workspaceHeaders = { "X-Workspace-Request": "1" };

class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}
type Payload = { founder_name: string; bio: string; skills_text: string; category: string; available_hours: number; budget_usd: number; time_horizon_months: number };
const initial: Payload = { founder_name: "", bio: "", skills_text: "", category: "WORKFLOW_AUTOMATION", available_hours: 15, budget_usd: 500, time_horizon_months: 6 };
const constraints = [
  ["available_hours", "Hours per week", 1, 100, "any"],
  ["budget_usd", "Budget (USD)", 0, undefined, "any"],
  ["time_horizon_months", "Time horizon (months)", 1, 60, 1],
] as const;

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/v1/${url}`, init);
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = body?.detail;
    throw new ApiError(typeof detail === "string" ? detail : Array.isArray(detail) ? detail.map((item) => item.msg).join(" · ") : `FastAPI returned HTTP ${response.status}.`, response.status);
  }
  if (body === null && response.status !== 204) {
    throw new ApiError("The server returned an unexpected response. Try again.", response.status);
  }
  return body as T;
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
  const [profile, setProfile] = useState(initial);
  const [submitted, setSubmitted] = useState<Payload>();
  const [result, setResult] = useState<AnalysisResult>();
  const [view, setView] = useState<"setup" | "results">("setup");
  const [running, setRunning] = useState<"analysis" | "memo">();
  const busy = running !== undefined;
  const signedIn = Boolean(user);

  function openSession(current: User) {
    setUser(current);
    setProfile((value) => ({ ...value, founder_name: value.founder_name || current.full_name }));
  }

  useEffect(() => {
    const controller = new AbortController();
    const url = new URL(window.location.href);
    const oauthError = url.searchParams.get("auth_error");
    if (oauthError) {
      setAuthError(oauthError === "account_exists"
        ? "This email already has an account. Sign in with your original method."
        : "Sign-in could not be completed. Please try again.");
      url.searchParams.delete("auth_error");
      window.history.replaceState(null, "", url);
    }
    void api<User>("auth/me", { signal: controller.signal }).then((current) => {
      if (!controller.signal.aborted) openSession(current);
    }).catch((error: Error) => {
      if (!controller.signal.aborted && !(error instanceof ApiError && error.status === 401)) setAuthError(error.message);
    }).finally(() => {
      if (!controller.signal.aborted) setSessionChecked(true);
    });
    void api<AuthOptions>("auth/options", { signal: controller.signal }).then((options) => {
      if (!controller.signal.aborted) setAuthOptions(options);
    }).catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    setCategoryError("");
    void api<string[]>("corpus/categories", { signal: controller.signal }).then((items) => {
      if (controller.signal.aborted) return;
      if (!Array.isArray(items) || items.length === 0 || items.some((item) => typeof item !== "string")) {
        throw new Error("Market categories are unavailable.");
      }
      setCategories(items);
      setProfile((value) => items.includes(value.category) ? value : { ...value, category: items[0] ?? "" });
    }).catch(() => {
      if (!controller.signal.aborted) setCategoryError("Could not load market categories. Try again.");
    });
    return () => controller.abort();
  }, [categoryAttempt, signedIn]);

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
        headers: { ...workspaceHeaders, "Content-Type": register ? "application/json" : "application/x-www-form-urlencoded" },
        body: register ? JSON.stringify({ email, password, full_name: String(form.get("full_name") ?? "").trim() }) : new URLSearchParams({ username: email, password }),
      });
      openSession(current);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Sign-in failed.");
    } finally {
      setAuthBusy(false);
    }
  }

  function clearWorkspace() {
    setUser(undefined);
    setRegister(false);
    setProfile((value) => ({ ...initial, category: categories[0] ?? value.category }));
    setResult(undefined);
    setSubmitted(undefined);
    setView("setup");
    setCategories([]);
    setCategoryError("");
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

  function showView(next: "setup" | "results") {
    setView(next);
    requestAnimationFrame(() => {
      document.getElementById("workspace-views")?.scrollIntoView({ block: "nearest", behavior: "instant" });
      document.getElementById(next === "results" ? "results-view" : "setup-view")?.focus({ preventScroll: true });
    });
  }

  async function run(payload: Payload, confirm: boolean) {
    setRunning(confirm ? "memo" : "analysis");
    setPipelineError("");
    try {
      const next = await api<AnalysisResult>("pipeline/run", {
        method: "POST",
        headers: { ...workspaceHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, confirm_checkpoint: confirm }),
      });
      setSubmitted(payload);
      setResult(next);
      if (!confirm) showView("results");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        clearWorkspace();
        setAuthError("Your session expired. Sign in to continue.");
      } else {
        setPipelineError(error instanceof Error ? error.message : "Could not run the analysis.");
      }
    } finally {
      setRunning(undefined);
    }
  }

  function update<K extends keyof Payload>(key: K, value: Payload[K]) {
    setProfile((previous) => ({ ...previous, [key]: value }));
  }

  function submitAnalysis(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const founderName = profile.founder_name.trim();
    const bio = profile.bio.trim();
    const skills = profile.skills_text.trim();
    if (!founderName || !bio || !skills) {
      setPipelineError("Enter a founder name, background, and skills before running the analysis.");
      return;
    }
    void run({ ...profile, founder_name: founderName, bio, skills_text: skills }, false);
  }

  if (!sessionChecked) {
    return <main className={styles.sessionCheck}>
      <div role="status"><LoaderCircle size={19} aria-hidden="true" /> Opening workspace...</div>
    </main>;
  }

  if (!user) {
    return <SignIn
      register={register}
      busy={authBusy}
      error={authError}
      options={authOptions}
      onSubmit={authenticate}
      onModeChange={() => { setRegister(!register); setAuthError(""); }}
    />;
  }

  const initials = user.full_name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join("").toUpperCase();

  return <div className={styles.app}>
    <a href="#workspace-main" className="skip-link">Skip to workspace</a>
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <Brand />
        <div className={styles.account}>
          <span className={styles.avatar} aria-hidden="true">{initials}</span>
          <span className={styles.accountName}>{user.full_name}</span>
          <button className={styles.signOut} type="button" disabled={busy || authBusy} onClick={signOut}><LogOut size={16} aria-hidden="true" /> Sign out</button>
        </div>
      </div>
    </header>

    <main id="workspace-main" className={styles.main}>
      <div className={styles.intro}>
        <span><Compass size={15} aria-hidden="true" /> Opportunity discovery</span>
        <h1>Founder workspace</h1>
        <p>Explore buyer problems, compare offers, and choose what to validate first.</p>
      </div>
      <nav id="workspace-views" className={styles.views} aria-label="Workspace views">
        <button id="setup-view" type="button" aria-current={view === "setup" ? "page" : undefined} onClick={() => showView("setup")} disabled={busy}><ClipboardList size={17} aria-hidden="true" /> Analysis setup</button>
        <button id="results-view" type="button" aria-current={view === "results" ? "page" : undefined} onClick={() => showView("results")} disabled={!result || busy}><BarChart3 size={17} aria-hidden="true" /> Analysis results</button>
      </nav>

      {running && <div className={styles.progress} role="status"><LoaderCircle size={19} aria-hidden="true" /><div>
        <strong>{running === "memo" ? "Generating your decision memo" : "Running opportunity analysis"}</strong>
        <p>{running === "memo" ? "Applying your approval to the submitted inputs." : "Checking founder fit, buyer evidence, and offer options."}</p>
      </div></div>}
      {pipelineError && <p role="alert" className={styles.error}>{pipelineError}</p>}

      {view === "results" && result && submitted ? <AnalysisResults result={result}
        category={readable(submitted.category)} busy={busy} canApprove={user.scopes.includes("memo:approve")}
        onApprove={() => void run(submitted, true)} onEdit={() => showView("setup")} />
        : <div className={styles.setupGrid}>
          <form className={styles.setupCard} onSubmit={submitAnalysis} aria-label="Opportunity analysis setup">
            <fieldset disabled={busy}>
              <legend><span className={styles.sectionHeading}><ClipboardList size={19} aria-hidden="true" /><span><strong>Founder profile</strong><small>Tell us what you can build and which market you want to explore.</small></span></span></legend>
              <div className={styles.profileGrid}>
                <label className={styles.field}>Founder name<input required maxLength={100} value={profile.founder_name} onChange={(event) => update("founder_name", event.target.value)} /></label>
                <label className={styles.field}>Market category<select required value={categories.includes(profile.category) ? profile.category : ""} onChange={(event) => update("category", event.target.value)}>
                  {categories.length === 0 && <option value="">{categoryError ? "Market categories unavailable" : "Loading market categories..."}</option>}
                  {categories.map((category) => <option key={category} value={category}>{readable(category)}</option>)}
                </select></label>
                <label className={styles.field}>Background<textarea required value={profile.bio} placeholder="Describe your experience and the problems you've worked on" onChange={(event) => update("bio", event.target.value)} /></label>
                <label className={styles.field}>Skills<textarea required value={profile.skills_text} placeholder="Python, customer research, workflow automation" onChange={(event) => update("skills_text", event.target.value)} /></label>
              </div>
              {categoryError && <div className={styles.formActions}>
                <p role="alert">{categoryError}</p>
                <button className="button button-outline" type="button" onClick={() => setCategoryAttempt((attempt) => attempt + 1)}>Retry market categories</button>
              </div>}
            </fieldset>
            <fieldset className={styles.constraints} disabled={busy}>
              <legend><span className={styles.sectionHeading}><Workflow size={19} aria-hidden="true" /><span><strong>Time and budget</strong><small>Set the limits the analysis should work within.</small></span></span></legend>
              <div className={styles.constraintGrid}>
                {constraints.map(([key, caption, min, max, step]) => <label className={styles.field} key={key}>
                  {caption}<input required type="number" min={min} max={max} step={step} value={Number.isNaN(profile[key]) ? "" : profile[key]} onChange={(event) => update(key, event.target.valueAsNumber)} />
                </label>)}
              </div>
            </fieldset>
            <div className={styles.formActions}>
              <button className="button button-primary" type="submit" disabled={busy || categories.length === 0}>
                {running === "analysis" ? "Analyzing..." : "Run opportunity analysis"}
              </button>
              <Link className="button button-outline" href="/#evidence">Explore an example</Link>
            </div>
          </form>

          <aside className={styles.aside} aria-labelledby="run-preview-title">
            <h2 id="run-preview-title">What your run returns</h2>
            <ul>
              <li><BarChart3 size={18} aria-hidden="true" /><div><strong>Opportunity score</strong><p>See which signals support the opportunity and how well it fits your skills.</p></div></li>
              <li><Search size={18} aria-hidden="true" /><div><strong>Offer options</strong><p>Compare deliverables, estimated prices, and delivery effort.</p></div></li>
              <li><FileText size={18} aria-hidden="true" /><div><strong>Decision memo</strong><p>Review the founder checkpoint to unlock a first validation experiment.</p></div></li>
            </ul>
            <dl className={styles.asideSummary}>
              <div><dt>Weekly capacity</dt><dd>{Number.isFinite(profile.available_hours) ? profile.available_hours + " h" : "?"}</dd></div>
              <div><dt>Starting budget</dt><dd>{Number.isFinite(profile.budget_usd) ? currency.format(profile.budget_usd) : "?"}</dd></div>
            </dl>
          </aside>
        </div>}
    </main>
  </div>;
}
