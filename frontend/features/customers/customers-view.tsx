"use client";

import Link from "next/link";
import {
  Check,
  ChevronDown,
  Copy,
  Edit3,
  ExternalLink,
  PlugZap,
  Plus,
  Search,
  Send,
  Trash2,
  Archive,
  HeartHandshake,
  Target,
} from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { CHANNELS_META, ChannelSymbol, type ChannelId } from "../../components/channel-icons";
import { WorkspacePage } from "../../components/workspace-page";
import {
  defaultIntegrations,
  fetchAllIntegrations,
  loadLocalIntegrations,
  updateIntegrationSetting,
  type IntegrationSetting,
} from "../integrations/integrations-store";
import {
  fetchSalesExperiments,
  loadLocalSalesExperiments,
  type SalesExperimentRecord,
} from "../sales-lab/sales-lab-store";
import { readable } from "../workspace/analysis-results";
import {
  deleteCustomerEverywhere,
  fetchAllCustomers,
  formatCustomerMarkdown,
  syncCustomerToServer,
  type CustomerInterestStage,
  type CustomerProfile,
  type CustomerStatus,
} from "./customers-store";
import styles from "./customers.module.css";

const STATUS_OPTIONS: CustomerStatus[] = ["Discovery", "Diagnosing", "Serving Asset"];

const EMPTY_FORM = {
  customer_name: "",
  company: "",
  role: "",
  contact: "",
  category: "WORKFLOW_AUTOMATION",
  pain_point: "",
  symptoms: "",
  root_cause: "",
  solution_offer: "",
  status: "Discovery" as CustomerStatus,
  interest_stage: "Considering" as CustomerInterestStage,
  before_obstacle: "",
  during_obstacle: "",
  after_obstacle: "",
  capability_relief: "",
  notes: "",
};

function buildOutreachMessage(c: CustomerProfile, channelName: string): string {
  const firstName = c.customer_name.split(/\s+/)[0] || c.customer_name;
  const solution = c.solution_offer || "a done-for-you reliable system built around your team's workflow";
  return (
    `Hi ${firstName}! Saw what ${c.company || "your team"} is running into with ${c.pain_point.slice(0, 140)}.\n\n` +
    `Most buyers I speak with notice the exact same symptoms (${(c.symptoms || "manual follow-ups & wasted hours").slice(0, 110)}) because the real root cause underneath is ${(c.root_cause || "fragile manual handoffs").slice(0, 110)}.\n\n` +
    `Happy to share a short teardown or set up ${solution} — would a quick 10-min walkthrough on ${channelName} help?`
  );
}

function buildChannelLaunchUrl(channel: ChannelId, contact: string, message: string): string {
  const clean = (contact || "").trim();
  const encoded = encodeURIComponent(message);
  switch (channel) {
    case "whatsapp": {
      const digits = clean.replace(/[^0-9]/g, "");
      return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
    }
    case "instagram":
      return clean.startsWith("http")
        ? clean
        : clean.startsWith("@")
          ? `https://www.instagram.com/${clean.slice(1)}/`
          : "https://www.instagram.com/direct/inbox/";
    case "telegram":
      return clean.startsWith("@")
        ? `https://t.me/${clean.slice(1)}`
        : clean.startsWith("http")
          ? clean
          : `https://t.me/share/url?text=${encoded}`;
    case "gmail": {
      const to = clean.includes("@") ? clean : "";
      return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent("Quick idea for your workflow")}&body=${encoded}`;
    }
    case "substack":
      return clean.startsWith("http") ? clean : "https://substack.com/chat";
    case "reddit":
      return clean.startsWith("u/")
        ? `https://www.reddit.com/user/${clean.slice(2)}`
        : "https://www.reddit.com/message/compose/";
    case "linkedin":
      return clean.includes("linkedin.com")
        ? clean.startsWith("http")
          ? clean
          : `https://${clean}`
        : "https://www.linkedin.com/messaging/";
  }
}

export default function CustomersView() {
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [selectedId, setSelectedId] = useState<string>();
  const [query, setQuery] = useState("");
  const [viewTab, setViewTab] = useState<"customers" | "diagnose" | "serving">("customers");
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [copiedId, setCopiedId] = useState<string>();
  const [saving, setSaving] = useState(false);

  // Dual Buyer Chain structured diagnosis fields synced to activeCustomer
  const [diagPain, setDiagPain] = useState("");
  const [diagSymptoms, setDiagSymptoms] = useState("");
  const [diagRootCause, setDiagRootCause] = useState("");
  const [diagBefore, setDiagBefore] = useState("");
  const [diagDuring, setDiagDuring] = useState("");
  const [diagAfter, setDiagAfter] = useState("");
  const [diagRelief, setDiagRelief] = useState("");
  const [diagSaving, setDiagSaving] = useState(false);
  const [diagNotice, setDiagNotice] = useState("");

  // Integrations + Sales Page Lab + Reach Out state (SSR-safe initializers)
  const [integrations, setIntegrations] = useState<IntegrationSetting[]>(() => defaultIntegrations());
  const [salesExperiments, setSalesExperiments] = useState<SalesExperimentRecord[]>([]);
  const [linkedExperimentId, setLinkedExperimentId] = useState<string>("");
  const [activeChannel, setActiveChannel] = useState<ChannelId>("whatsapp");
  const [channelMenuOpen, setChannelMenuOpen] = useState(false);
  const [outreachOpen, setOutreachOpen] = useState(false);
  const [outreachDraft, setOutreachDraft] = useState("");
  const [outreachNotice, setOutreachNotice] = useState("");

  useEffect(() => {
    setIntegrations(loadLocalIntegrations());
    setSalesExperiments(loadLocalSalesExperiments());
    void (async () => {
      const params = new URLSearchParams(window.location.search);
      const qCustomerId = params.get("customerId");
      const qExpId = params.get("expId");

      const [list, ints, exps] = await Promise.all([
        fetchAllCustomers(),
        fetchAllIntegrations(),
        fetchSalesExperiments(),
      ]);
      setCustomers(list);
      setIntegrations(ints);
      setSalesExperiments(exps);

      if (qCustomerId && list.some((c) => c.customer_id === qCustomerId)) {
        setSelectedId(qCustomerId);
      } else if (list[0]) {
        setSelectedId(list[0].customer_id);
      }

      if (qExpId) {
        const expMatch = exps.find((e) => e.experiment_id === qExpId);
        if (expMatch) {
          setLinkedExperimentId(expMatch.experiment_id);
          setOutreachOpen(true);
          setActiveChannel(expMatch.target_channel);
          setOutreachDraft(
            `${expMatch.full_sales_script}${expMatch.call_to_action ? `\n\n${expMatch.call_to_action}` : ""}`
          );
          setOutreachNotice("Loaded Sales Page Lab script into Outreach draft.");
        }
      }
    })();
  }, []);

  const filtered = customers.filter((c) => {
    if (viewTab === "serving" && c.status !== "Serving Asset") return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      c.customer_name.toLowerCase().includes(q) ||
      c.company.toLowerCase().includes(q) ||
      c.pain_point.toLowerCase().includes(q) ||
      c.symptoms.toLowerCase().includes(q) ||
      c.root_cause.toLowerCase().includes(q)
    );
  });

  const activeCustomer = filtered.find((c) => c.customer_id === selectedId) ?? filtered[0];

  useEffect(() => {
    if (!activeCustomer) return;
    setDiagPain(activeCustomer.pain_point || "");
    setDiagSymptoms(activeCustomer.symptoms || "");
    setDiagRootCause(activeCustomer.root_cause || "");
    setDiagBefore(
      activeCustomer.before_obstacle ||
        "Unsure which setup will save time without creating extra work"
    );
    setDiagDuring(
      activeCustomer.during_obstacle ||
        activeCustomer.symptoms ||
        "Manual spreadsheets, late follow-ups, or repeated steps breaking"
    );
    setDiagAfter(
      activeCustomer.after_obstacle ||
        "Fixes stay brittle unless someone keeps checking them every week"
    );
    setDiagRelief(
      activeCustomer.capability_relief ||
        activeCustomer.solution_offer ||
        "Simple repeatable checklist or automated helper built around their workflow"
    );
    setDiagNotice("");
  }, [activeCustomer?.customer_id]);

  useEffect(() => {
    if (!activeCustomer) return;
    if (linkedExperimentId) {
      const matchedExp = salesExperiments.find((e) => e.experiment_id === linkedExperimentId);
      if (matchedExp && (!matchedExp.customer_id || matchedExp.customer_id === activeCustomer.customer_id)) {
        return;
      }
    }
    const customerExp = salesExperiments.find((e) => e.customer_id === activeCustomer.customer_id);
    if (customerExp) {
      setLinkedExperimentId(customerExp.experiment_id);
      setActiveChannel(customerExp.target_channel);
      setOutreachDraft(
        `${customerExp.full_sales_script}${customerExp.call_to_action ? `\n\n${customerExp.call_to_action}` : ""}`
      );
      return;
    }
    const chMeta = CHANNELS_META.find((m) => m.id === activeChannel) ?? CHANNELS_META[0];
    setOutreachDraft(buildOutreachMessage(activeCustomer, chMeta.name));
    setOutreachNotice("");
  }, [activeCustomer?.customer_id, activeChannel, salesExperiments]);

  function openNewForm() {
    setForm(EMPTY_FORM);
    setEditingId("new");
  }

  function openEditForm(c: CustomerProfile) {
    setForm({
      customer_name: c.customer_name,
      company: c.company,
      role: c.role,
      contact: c.contact,
      category: c.category,
      pain_point: c.pain_point,
      symptoms: c.symptoms,
      root_cause: c.root_cause,
      solution_offer: c.solution_offer,
      status: c.status === "Retained" ? "Serving Asset" : c.status,
      interest_stage: c.interest_stage ?? "Considering",
      before_obstacle: c.before_obstacle ?? "",
      during_obstacle: c.during_obstacle ?? "",
      after_obstacle: c.after_obstacle ?? "",
      capability_relief: c.capability_relief ?? "",
      notes: c.notes,
    });
    setEditingId(c.customer_id);
  }

  async function saveCustomerDiagnosis(c: CustomerProfile) {
    setDiagSaving(true);
    setDiagNotice("");
    try {
      const saved = await syncCustomerToServer({
        ...c,
        pain_point: diagPain.trim() || c.pain_point,
        symptoms: diagSymptoms.trim(),
        root_cause: diagRootCause.trim(),
        before_obstacle: diagBefore.trim(),
        during_obstacle: diagDuring.trim(),
        after_obstacle: diagAfter.trim(),
        capability_relief: diagRelief.trim(),
        solution_offer: c.solution_offer || diagRelief.trim(),
        status: "Diagnosing",
      });
      setCustomers((prev) => prev.map((item) => (item.customer_id === saved.customer_id ? saved : item)));
      setDiagNotice("Saved pain point, symptoms, root cause, and dual buyer chain.");
    } finally {
      setDiagSaving(false);
    }
  }

  async function moveCustomerInterest(c: CustomerProfile, stage: CustomerInterestStage) {
    const saved = await syncCustomerToServer({
      ...c,
      interest_stage: stage,
    });
    setCustomers((prev) => prev.map((item) => (item.customer_id === saved.customer_id ? saved : item)));
  }

  async function handleSaveForm(e: FormEvent) {
    e.preventDefault();
    if (!form.customer_name.trim() || !form.pain_point.trim()) return;
    setSaving(true);
    try {
      const id =
        editingId && editingId !== "new"
          ? editingId
          : `cust-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const saved = await syncCustomerToServer({
        customer_id: id,
        ...form,
      });
      setCustomers((prev) => [saved, ...prev.filter((c) => c.customer_id !== saved.customer_id)]);
      setSelectedId(saved.customer_id);
      setEditingId(null);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const next = await deleteCustomerEverywhere(id);
    setCustomers(next);
    if (selectedId === id) {
      setSelectedId(next[0]?.customer_id);
    }
    if (editingId === id) {
      setEditingId(null);
    }
  }

  async function copyProfile(c: CustomerProfile) {
    try {
      await navigator.clipboard.writeText(formatCustomerMarkdown(c));
      setCopiedId(c.customer_id);
      setTimeout(() => setCopiedId(undefined), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  async function toggleQuickIntegration(channel: ChannelId) {
    const current = integrations.find((i) => i.channel === channel) ?? {
      channel,
      enabled: false,
      handle: "",
      automation_mode: "future_auto" as const,
    };
    const updated = await updateIntegrationSetting(channel, {
      enabled: !current.enabled,
      handle: current.handle,
      automation_mode: current.automation_mode,
    });
    setIntegrations(updated);
  }

  async function copyOutreach() {
    if (!outreachDraft.trim()) return;
    try {
      await navigator.clipboard.writeText(outreachDraft);
      setOutreachNotice("Copied outreach message to clipboard.");
    } catch {
      setOutreachNotice("Ready to send cleanly.");
    }
  }

  async function queueFutureAutoOutreach(c: CustomerProfile) {
    const chMeta = CHANNELS_META.find((m) => m.id === activeChannel)!;
    const timestamp = new Date().toLocaleString();
    const noteLine = `[${timestamp}] Queued ${chMeta.name} future automation draft for ${c.customer_name}.`;
    const updatedNotes = c.notes ? `${noteLine}\n${c.notes}` : noteLine;
    const saved = await syncCustomerToServer({ ...c, notes: updatedNotes });
    setCustomers((prev) => prev.map((item) => (item.customer_id === saved.customer_id ? saved : item)));
    setOutreachNotice(`Saved ${chMeta.name} outreach queue note — ready when future automation runs.`);
  }

  const servingCount = customers.filter((c) => c.status === "Serving Asset" || c.status === "Retained").length;
  const activeChannelSetting = integrations.find((i) => i.channel === activeChannel);
  const activeChannelMeta = CHANNELS_META.find((m) => m.id === activeChannel) ?? CHANNELS_META[0];

  return (
    <WorkspacePage
      title="Customers"
      sections={[{ id: "customer-records", label: "Customer records" }, { id: "customer-funnel-title", label: "Interest pipeline" }]}
      description="Review customer records, diagnose problems, and manage outreach."
      stats={[
        { label: "Customers", value: customers.length },
        { label: "Serving assets", value: servingCount },
      ]}
      action={
        <button type="button" className="button button-primary" onClick={openNewForm}>
          <Plus size={16} aria-hidden="true" />
          Add customer
        </button>
      }
    >

      <section id="customer-records" aria-labelledby="customer-records-title">
        <h2 id="customer-records-title" className={styles.sectionTitle}>Customer records</h2>
        <div className={styles.controls}>
          <div className={styles.searchWrap}>
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              className={styles.searchInput}
              placeholder="Search customers, pain points, symptoms, or root causes..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search customers"
            />
          </div>
          <div className={styles.filterRow} role="group" aria-label="Customer workspace views">
            <button
              type="button"
              className={viewTab === "customers" ? styles.filterBtnActive : styles.filterBtn}
              aria-pressed={viewTab === "customers"}
              onClick={() => {
                setViewTab("customers");
                setEditingId(null);
              }}
            >
              Customers ({customers.length})
            </button>
            <button
              type="button"
              className={viewTab === "diagnose" ? styles.filterBtnActive : styles.filterBtn}
              aria-pressed={viewTab === "diagnose"}
              onClick={() => {
                setViewTab("diagnose");
                setEditingId(null);
              }}
            >
              Diagnose
            </button>
            <button
              type="button"
              className={viewTab === "serving" ? styles.filterBtnActive : styles.filterBtn}
              aria-pressed={viewTab === "serving"}
              onClick={() => {
                setViewTab("serving");
                setEditingId(null);
              }}
            >
              Serving assets ({servingCount})
            </button>
            <Link href="/vault" className="button button-outline" style={{ minHeight: "36px" }}>
              <Archive size={16} aria-hidden="true" />
              <span>Vault</span>
            </Link>
          </div>
        </div>

        <details className={styles.integrationsStrip} aria-label="Outreach integrations quick toggles">
          <summary className={styles.integrationsStripLabel}>
            <PlugZap size={15} aria-hidden="true" />
            <span>Outreach channels</span>
          </summary>
          <div className={styles.channelSwitchRow}>
            {CHANNELS_META.map((ch) => {
              const isOn = Boolean(integrations.find((i) => i.channel === ch.id)?.enabled);
              return (
                <button
                  key={ch.id}
                  type="button"
                  role="switch"
                  aria-checked={isOn}
                  className={`${styles.channelSwitchChip} ${isOn ? styles.channelSwitchChipOn : ""}`}
                  onClick={() => void toggleQuickIntegration(ch.id)}
                  title={`Toggle ${ch.name} (${isOn ? "ON" : "OFF"})`}
                >
                  <ChannelSymbol channel={ch.id} size={18} />
                  <span>{ch.name}</span>
                  <span className={`${styles.miniSwitch} ${isOn ? styles.miniSwitchOn : ""}`}>
                    <span className={styles.miniKnob} />
                  </span>
                </button>
              );
            })}
            <Link href="/integrations" className="button button-outline">
              Manage integrations
            </Link>
          </div>
        </details>

        {editingId && (
          <form className={`${styles.detailCol} ${styles.formShell}`} onSubmit={handleSaveForm}>
            <div className={styles.detailTop}>
              <h2>{editingId === "new" ? "New Customer Profile" : "Edit Customer Profile"}</h2>
              <button
                type="button"
                className="button button-outline"
                style={{ minHeight: "34px" }}
                onClick={() => setEditingId(null)}
              >
                Cancel
              </button>
            </div>
            <div className={styles.formGrid}>
              <label className={styles.field}>
                Customer Name *
                <input
                  required
                  value={form.customer_name}
                  placeholder="e.g. Ayesha Khan"
                  onChange={(e) => setForm((f) => ({ ...f, customer_name: e.target.value }))}
                />
              </label>
              <label className={styles.field}>
                Company
                <input
                  value={form.company}
                  placeholder="e.g. CareFlow Clinics"
                  onChange={(e) => setForm((f) => ({ ...f, company: e.target.value }))}
                />
              </label>
              <label className={styles.field}>
                Role / Persona
                <input
                  value={form.role}
                  placeholder="e.g. Operations Director"
                  onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
                />
              </label>
              <label className={styles.field}>
                Outreach Handle / Contact (WhatsApp / Email / Social)
                <input
                  value={form.contact}
                  placeholder="e.g. +923001234567 or ayesha@careflow.io"
                  onChange={(e) => setForm((f) => ({ ...f, contact: e.target.value }))}
                />
              </label>
              <label className={styles.field}>
                Market Category
                <select
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                >
                  <option value="WORKFLOW_AUTOMATION">Workflow automation</option>
                  <option value="DATA_ETL_ANALYTICS">Data &amp; ETL analytics</option>
                  <option value="COMPLIANCE_SECURITY">Compliance &amp; security</option>
                  <option value="DEVELOPER_TOOLING">Developer tooling</option>
                </select>
              </label>
              <label className={styles.field}>
                Serving Stage
                <select
                  value={form.status}
                  onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as CustomerStatus }))}
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>
              <label className={`${styles.field} ${styles.fieldFull}`}>
                Core Pain Point (in buyer&apos;s words) *
                <textarea
                  required
                  value={form.pain_point}
                  placeholder="What frustrating problem is costing them time, money, or sleep?"
                  onChange={(e) => setForm((f) => ({ ...f, pain_point: e.target.value }))}
                />
              </label>
              <label className={`${styles.field} ${styles.fieldFull}`}>
                Observable Symptoms
                <textarea
                  value={form.symptoms}
                  placeholder="e.g. Missed follow-ups, 12 hrs/week spent manually fixing failed syncs, client complaints..."
                  onChange={(e) => setForm((f) => ({ ...f, symptoms: e.target.value }))}
                />
              </label>
              <label className={`${styles.field} ${styles.fieldFull}`}>
                Root Cause of the Problem
                <textarea
                  value={form.root_cause}
                  placeholder="e.g. Fragile point-to-point webhooks without idempotent retries or schema alerts..."
                  onChange={(e) => setForm((f) => ({ ...f, root_cause: e.target.value }))}
                />
              </label>
              <label className={`${styles.field} ${styles.fieldFull}`}>
                Productized Asset Serving Them
                <textarea
                  value={form.solution_offer}
                  placeholder="e.g. Done-for-you Self-Healing Lead Sync Engine + Monthly Reliability Asset"
                  onChange={(e) => setForm((f) => ({ ...f, solution_offer: e.target.value }))}
                />
              </label>
              <label className={`${styles.field} ${styles.fieldFull}`}>
                Notes
                <textarea
                  value={form.notes}
                  placeholder="Call notes, willingness to pay, validation checkpoints..."
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                />
              </label>
            </div>
            <div>
              <button type="submit" className="button button-primary" disabled={saving}>
                {saving ? "Saving..." : "Save Customer Profile"}
              </button>
            </div>
          </form>
        )}

        {customers.length === 0 && !editingId ? (
          <section className={styles.emptyState}>
            <HeartHandshake size={36} aria-hidden="true" />
            <h2>No customer profiles saved yet</h2>
            <p>
              Add a customer directly here or click <strong>Serve Customer</strong> on any discovery response inside the
              Founder Workspace to capture their pain point, symptoms, root cause, and reach out across 7 channels.
            </p>
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", justifyContent: "center" }}>
              <button type="button" className="button button-primary" onClick={openNewForm}>
                <Plus size={15} aria-hidden="true" />
                Add First Customer
              </button>
              <Link href="/app" className="button button-outline">
                Open Founder Workspace
              </Link>
            </div>
          </section>
        ) : (
          filtered.length === 0 && !editingId ? (
            <section className={styles.emptyState}>
              <h2>No matching customers</h2>
              <p>Clear the search or switch to Customers to see all records.</p>
            </section>
          ) : filtered.length > 0 && (
            <div className={styles.grid}>
              <div className={styles.listCol} role="group" aria-label="Customer profiles">
                {filtered.map((c) => {
                  const isActive = activeCustomer?.customer_id === c.customer_id;
                  return (
                    <button
                      key={c.customer_id}
                      type="button"
                      className={`${styles.card} ${isActive ? styles.cardActive : ""}`}
                      aria-pressed={isActive}
                      onClick={() => {
                        setSelectedId(c.customer_id);
                        if (window.matchMedia("(max-width: 860px)").matches) {
                          document.getElementById("customer-detail")?.focus();
                        }
                      }}
                    >
                      <div className={styles.cardTop}>
                        <span className={styles.statusTag}>{c.status}</span>
                        <span>{readable(c.category)}</span>
                      </div>
                      <h2>
                        {c.customer_name}
                        {c.company ? ` · ${c.company}` : ""}
                      </h2>
                      <p>{c.pain_point}</p>
                    </button>
                  );
                })}
              </div>

              {activeCustomer && (
                <article id="customer-detail" className={styles.detailCol} aria-label={activeCustomer.customer_name} tabIndex={-1}>
                  <div className={styles.detailTop}>
                    <div>
                      <span className={styles.statusTag}>
                        {activeCustomer.status} · {readable(activeCustomer.category)}
                      </span>
                      <h2>
                        {activeCustomer.customer_name}
                        {activeCustomer.company ? ` — ${activeCustomer.company}` : ""}
                      </h2>
                      <p className={styles.detailMeta}>
                        {[activeCustomer.role, activeCustomer.contact].filter(Boolean).join(" · ") ||
                          "Customer profile"}{" "}
                        · Updated {new Date(activeCustomer.updated_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className={styles.detailActions}>
                      <a href="#customer-outreach" className="button button-outline" onClick={() => setOutreachOpen(true)}>
                        <Send size={14} aria-hidden="true" />
                        <span>Outreach</span>
                      </a>
                      <button
                        type="button"
                        className="button button-outline"
                        style={{ minHeight: "36px" }}
                        onClick={() => openEditForm(activeCustomer)}
                      >
                        <Edit3 size={14} aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        className="button button-outline"
                        style={{ minHeight: "36px" }}
                        onClick={() => void copyProfile(activeCustomer)}
                      >
                        {copiedId === activeCustomer.customer_id ? <Check size={14} /> : <Copy size={14} />}
                        <span>{copiedId === activeCustomer.customer_id ? "Copied MD" : "Copy Brief"}</span>
                      </button>
                      <button
                        type="button"
                        className="button button-outline"
                        style={{ minHeight: "36px", color: "#9c2e48" }}
                        onClick={() => void handleDelete(activeCustomer.customer_id)}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>

                  {viewTab === "diagnose" ? (
                    <section className={styles.diagnoseBox} aria-label="Diagnose customer pain and dual buyer chain">
                      <div className={styles.diagnoseTop}>
                        <div>
                          <h3>Diagnose Customer Pain &amp; Dual Buyer Chain</h3>
                          <p>
                            Capture exact buyer pain, observable symptoms, root cause, and map the before, during, and
                            after steps to your solution.
                          </p>
                        </div>
                        <button
                          type="button"
                          className="button button-primary"
                          style={{ minHeight: "34px" }}
                          disabled={diagSaving}
                          onClick={() => void saveCustomerDiagnosis(activeCustomer)}
                        >
                          <span>{diagSaving ? "Saving..." : "Save Diagnosis & Dual Chain"}</span>
                        </button>
                      </div>

                      {diagNotice && (
                        <p style={{ fontSize: "0.8rem", color: "#226b42", fontWeight: 600, margin: 0 }}>{diagNotice}</p>
                      )}

                      <div className={styles.diagnoseGrid}>
                        <label className={styles.field}>
                          Core Pain Point
                          <textarea value={diagPain} onChange={(e) => setDiagPain(e.target.value)} />
                        </label>
                        <label className={styles.field}>
                Observable Symptoms
                          <textarea value={diagSymptoms} onChange={(e) => setDiagSymptoms(e.target.value)} />
                        </label>
                        <label className={styles.field}>
                          Root Cause
                          <textarea value={diagRootCause} onChange={(e) => setDiagRootCause(e.target.value)} />
                        </label>
                        <label className={styles.field}>
                          How Your Solution Relieves It
                          <textarea value={diagRelief} onChange={(e) => setDiagRelief(e.target.value)} />
                        </label>
                      </div>

                      <div className={styles.dualChainWrap}>
                        <div className={styles.dualChainStep}>
                          <small>1 · Before Attempt</small>
                          <textarea value={diagBefore} onChange={(e) => setDiagBefore(e.target.value)} />
                        </div>
                        <span className={styles.dualArrow} aria-hidden="true">→</span>
                        <div className={styles.dualChainStep}>
                          <small>2 · During Execution</small>
                          <textarea value={diagDuring} onChange={(e) => setDiagDuring(e.target.value)} />
                        </div>
                        <span className={styles.dualArrow} aria-hidden="true">→</span>
                        <div className={styles.dualChainStep}>
                          <small>3 · After Completion</small>
                          <textarea value={diagAfter} onChange={(e) => setDiagAfter(e.target.value)} />
                        </div>
                      </div>
                    </section>
                  ) : (
                    <>
                      <section className={styles.block}>
                        <h3>Core Pain Point</h3>
                        <p>{activeCustomer.pain_point}</p>
                      </section>

                      <section className={styles.block}>
                        <h3>Buyer Symptoms</h3>
                        <p>{activeCustomer.symptoms || "No symptoms recorded yet. Open Diagnose tab to add."}</p>
                      </section>

                      <section className={styles.block}>
                        <h3>Root Cause of the Problem</h3>
                        <p>{activeCustomer.root_cause || "No root cause diagnosed yet."}</p>
                      </section>

                      {(activeCustomer.before_obstacle || activeCustomer.during_obstacle || activeCustomer.after_obstacle) && (
                        <section className={styles.block}>
                          <h3>Dual Buyer Chain</h3>
                          <p>
                            <strong>Before:</strong> {activeCustomer.before_obstacle || "—"} →{" "}
                            <strong>During:</strong> {activeCustomer.during_obstacle || "—"} →{" "}
                            <strong>After:</strong> {activeCustomer.after_obstacle || "—"}
                          </p>
                        </section>
                      )}

                      <section className={styles.block}>
                        <h3>Solution offer</h3>
                        <p>{activeCustomer.solution_offer || "No solution offer assigned yet."}</p>
                      </section>
                    </>
                  )}

                  {activeCustomer.notes && (
                    <section className={styles.block}>
                      <h3>Notes</h3>
                      <p>{activeCustomer.notes}</p>
                    </section>
                  )}
                  <details
                    id="customer-outreach"
                    className={styles.outreachDisclosure}
                    open={outreachOpen}
                    onToggle={(event) => setOutreachOpen(event.currentTarget.open)}
                  >
                    <summary>Outreach draft</summary>
                    <div className={styles.reachOutSection}>
                      <div className={styles.reachOutTop}>
                        <h3>Send a message</h3>
                        <span className={styles.channelState}>
                          {activeChannelSetting?.enabled
                            ? `${activeChannelMeta.name} active`
                            : `${activeChannelMeta.name} paused`}
                        </span>
                      </div>

                      <div className={styles.reachGrid}>
                        {CHANNELS_META.map((ch) => {
                          const isSelected = activeChannel === ch.id;
                          const isOn = Boolean(integrations.find((i) => i.channel === ch.id)?.enabled);
                          return (
                            <button
                              key={ch.id}
                              type="button"
                              className={`${styles.reachChannelBtn} ${isSelected ? styles.reachChannelBtnActive : ""}`}
                              onClick={() => setActiveChannel(ch.id)}
                            >
                              <ChannelSymbol channel={ch.id} size={20} />
                              <span>{ch.name}</span>
                              <small style={{ color: isOn ? "#1d854f" : "#8f756b", fontWeight: 700 }}>
                                {isOn ? "ON" : "OFF"}
                              </small>
                            </button>
                          );
                        })}
                      </div>

                      <div>
                        {salesExperiments.length > 0 && (
                          <div className={styles.outreachScript}>
                            <label htmlFor="cust-sales-exp">
                              Sales Lab draft
                            </label>
                            <select
                              id="cust-sales-exp"
                              value={linkedExperimentId}
                              onChange={(e) => {
                                const id = e.target.value;
                                setLinkedExperimentId(id);
                                const chosen = salesExperiments.find((x) => x.experiment_id === id);
                                if (chosen) {
                                  setActiveChannel(chosen.target_channel);
                                  setOutreachDraft(
                                    `${chosen.full_sales_script}${chosen.call_to_action ? `\n\n${chosen.call_to_action}` : ""}`
                                  );
                                  setOutreachNotice(`Loaded '${chosen.experiment_title}'`);
                                }
                              }}
                            >
                              <option value="">Default personalized template</option>
                              {salesExperiments.map((exp) => (
                                <option key={exp.experiment_id} value={exp.experiment_id}>
                                  {exp.experiment_title} ({exp.custom_emojis})
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>

                      <div className={styles.reachDraftBox}>
                        <textarea
                          value={outreachDraft}
                          onChange={(e) => setOutreachDraft(e.target.value)}
                          aria-label={`Outreach draft for ${activeChannelMeta.name}`}
                        />
                        <div className={styles.reachActionRow}>
                          <Link
                            href={`/sales-lab?customerId=${encodeURIComponent(activeCustomer.customer_id)}`}
                            className="button button-outline"
                            style={{ minHeight: "34px" }}
                          >
                            <Target size={16} aria-hidden="true" />
                            <span>Refine in Sales Page Lab</span>
                          </Link>
                          <button
                            type="button"
                            className="button button-outline"
                            style={{ minHeight: "34px" }}
                            onClick={() => void copyOutreach()}
                          >
                            <Copy size={14} aria-hidden="true" />
                            <span>Copy Message</span>
                          </button>
                          <div className={styles.channelPickerWrap}>
                            <button
                              type="button"
                              className="button button-primary"
                              style={{ minHeight: "34px" }}
                              aria-expanded={channelMenuOpen}
                              onClick={() => setChannelMenuOpen((v) => !v)}
                            >
                              <ChannelSymbol channel={activeChannel} size={15} />
                              <span>Send via Channel</span>
                              <ChevronDown size={14} aria-hidden="true" />
                            </button>
                            {channelMenuOpen && (
                              <div className={styles.channelDropdownMenu} aria-label="Select channel link">
                                {CHANNELS_META.map((ch) => {
                                  const isOn = Boolean(integrations.find((i) => i.channel === ch.id)?.enabled);
                                  return (
                                    <a
                                      key={ch.id}
                                      href={buildChannelLaunchUrl(ch.id, activeCustomer.contact, outreachDraft)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className={styles.channelDropdownItem}
                                      onClick={() => {
                                        setActiveChannel(ch.id);
                                        setChannelMenuOpen(false);
                                      }}
                                    >
                                      <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                                        <ChannelSymbol channel={ch.id} size={16} />
                                        <span>Open {ch.name}</span>
                                      </span>
                                      <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                                        <small style={{ color: isOn ? "#1d854f" : "#8f756b", fontWeight: 700 }}>
                                          {isOn ? "ON" : "OFF"}
                                        </small>
                                        <ExternalLink size={12} aria-hidden="true" />
                                      </span>
                                    </a>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            className="button button-outline"
                            style={{ minHeight: "34px" }}
                            onClick={() => void queueFutureAutoOutreach(activeCustomer)}
                          >
                            <Send size={14} aria-hidden="true" />
                            <span>Queue Auto-Send</span>
                          </button>
                        </div>
                        {outreachNotice && (
                          <p style={{ fontSize: "0.78rem", color: "#226b42", fontWeight: 600 }}>{outreachNotice}</p>
                        )}
                      </div>
                    </div>
                  </details>
                </article>
              )}
            </div>
          )
        )}
      </section>

      {/* Beneath the Page: Visual Customer Interest Funnel CRM Board */}
      <section className={styles.funnelSection} aria-labelledby="customer-funnel-title">
        <div className={styles.funnelHeader}>
          <div>
            <h2 id="customer-funnel-title">Interest pipeline</h2>
            <p>Move customers between stages as replies come in.</p>
          </div>
          <div className={styles.stats}>
            <div className={styles.statPill}>
              <small>Interested</small>
              <strong style={{ color: "#1d7a47" }}>
                {customers.filter((c) => c.interest_stage === "Interested").length}
              </strong>
            </div>
            <div className={styles.statPill}>
              <small>Follow-Up</small>
              <strong>{customers.filter((c) => !c.interest_stage || c.interest_stage === "Considering").length}</strong>
            </div>
            <div className={styles.statPill}>
              <small>Not Interested</small>
              <strong style={{ color: "#8a5a52" }}>
                {customers.filter((c) => c.interest_stage === "Not Interested").length}
              </strong>
            </div>
          </div>
        </div>

        <div className={styles.funnelColumns}>
          {(
            [
              {
                key: "Interested" as CustomerInterestStage,
                title: "Interested",
                subtitle: "Replied positively or wants a walkthrough",
              },
              {
                key: "Considering" as CustomerInterestStage,
                title: "Follow-Up Pipeline",
                subtitle: "Outreach sent or awaiting reply",
              },
              {
                key: "Not Interested" as CustomerInterestStage,
                title: "Not Interested",
                subtitle: "Passed for now or wrong timing",
              },
            ] as const
          ).map((bucket) => {
            const bucketItems = customers.filter((c) => {
              const st = c.interest_stage || "Considering";
              return st === bucket.key;
            });
            return (
              <div key={bucket.key} className={styles.funnelColumn}>
                <div className={styles.funnelColumnHead}>
                  <div>
                    <strong>{bucket.title}</strong>
                    <small>{bucket.subtitle}</small>
                  </div>
                  <span className={styles.funnelCount}>{bucketItems.length}</span>
                </div>

                {bucketItems.length === 0 ? (
                  <p className={styles.funnelEmpty}>No customers in {bucket.title} yet.</p>
                ) : (
                  <div className={styles.funnelCardStack}>
                    {bucketItems.map((c) => (
                      <div key={`funnel-${c.customer_id}`} className={styles.funnelMiniCard}>
                        <button
                          type="button"
                          className={styles.funnelCardTitleBtn}
                          onClick={() => {
                            setSelectedId(c.customer_id);
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                        >
                          <strong>
                            {c.customer_name}
                            {c.company ? ` · ${c.company}` : ""}
                          </strong>
                          <span>{c.pain_point}</span>
                        </button>
                        <div className={styles.funnelMoveRow}>
                          {(["Interested", "Considering", "Not Interested"] as CustomerInterestStage[]).map((target) => {
                            const current = c.interest_stage || "Considering";
                            const isCurrent = current === target;
                            return (
                              <button
                                key={target}
                                type="button"
                                className={`${styles.funnelMoveBtn} ${isCurrent ? styles.funnelMoveBtnActive : ""}`}
                                onClick={() => void moveCustomerInterest(c, target)}
                              >
                                {target === "Considering" ? "Follow-Up" : target}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </WorkspacePage>
  );
}
