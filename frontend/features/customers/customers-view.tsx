"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArrowLeft,
  Check,
  Copy,
  Edit3,
  HeartHandshake,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { SiteFooter, SiteHeader } from "../../components/site-shell";
import { readable } from "../workspace/analysis-results";
import {
  deleteCustomerEverywhere,
  fetchAllCustomers,
  formatCustomerMarkdown,
  syncCustomerToServer,
  type CustomerProfile,
  type CustomerStatus,
} from "./customers-store";
import styles from "./customers.module.css";

const STATUS_OPTIONS: CustomerStatus[] = ["Discovery", "Diagnosing", "Serving Asset", "Retained"];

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
  notes: "",
};

export default function CustomersView() {
  const router = useRouter();
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [selectedId, setSelectedId] = useState<string>();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | CustomerStatus>("all");
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [copiedId, setCopiedId] = useState<string>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void fetchAllCustomers().then((list) => {
      setCustomers(list);
      if (list[0]) setSelectedId(list[0].customer_id);
    });
  }, []);

  const filtered = customers.filter((c) => {
    if (statusFilter !== "all" && c.status !== statusFilter) return false;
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
      status: c.status,
      notes: c.notes,
    });
    setEditingId(c.customer_id);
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

  const servingCount = customers.filter((c) => c.status === "Serving Asset" || c.status === "Retained").length;

  return (
    <div className={styles.page}>
      <a href="#main" className="skip-link">
        Skip to Serve Your Customers
      </a>
      <SiteHeader isLanding={false} />

      <main id="main" className={styles.shell}>
        <div className="topBackBar">
          <div className="backPillGroup">
            <button
              type="button"
              className="backPill"
              onClick={() => {
                if (editingId) {
                  setEditingId(null);
                } else if (typeof window !== "undefined" && window.history.length > 1) {
                  router.back();
                } else {
                  router.push("/app");
                }
              }}
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>{editingId ? "Back to List" : "Back"}</span>
            </button>
            <Link href="/app" className="backPill">
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Back to Workspace</span>
            </Link>
            <Link href="/vault" className="backPill">
              <Archive size={14} aria-hidden="true" />
              <span>Vault</span>
            </Link>
          </div>
        </div>

        <header className={styles.header}>
          <div>
            <span className={styles.kicker}>
              <HeartHandshake size={15} aria-hidden="true" /> Serve Your Customers
            </span>
            <h1>Customer Pain, Symptoms &amp; Root Cause CRM</h1>
            <p>
              Store every customer profile with their real pain point, observable symptoms, underlying root cause, and
              the compounding asset serving them.
            </p>
          </div>
          <div className={styles.stats}>
            <div className={styles.statPill}>
              <small>Customers stored</small>
              <strong>{customers.length}</strong>
            </div>
            <div className={styles.statPill}>
              <small>Serving assets</small>
              <strong>{servingCount}</strong>
            </div>
            <button type="button" className="button button-primary" onClick={openNewForm}>
              <Plus size={16} aria-hidden="true" />
              <span>Add Customer Profile</span>
            </button>
          </div>
        </header>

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
          <div className={styles.filterRow} role="group" aria-label="Filter by customer stage">
            <button
              type="button"
              className={statusFilter === "all" ? styles.filterBtnActive : styles.filterBtn}
              onClick={() => {
                setStatusFilter("all");
                setEditingId(null);
              }}
            >
              All ({customers.length})
            </button>
            {STATUS_OPTIONS.map((st) => (
              <button
                key={st}
                type="button"
                className={statusFilter === st ? styles.filterBtnActive : styles.filterBtn}
                onClick={() => {
                  setStatusFilter(st);
                  setEditingId(null);
                }}
              >
                {st}
              </button>
            ))}
            <Link href="/vault" className="button button-outline" style={{ minHeight: "36px" }}>
              <Archive size={14} aria-hidden="true" />
              <span>Vault</span>
            </Link>
            <Link href="/app" className="button button-outline" style={{ minHeight: "36px" }}>
              Workspace
            </Link>
          </div>
        </div>

        {editingId && (
          <form className={styles.detailCol} style={{ marginBottom: "20px" }} onSubmit={handleSaveForm}>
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
                Contact (Email / LinkedIn)
                <input
                  value={form.contact}
                  placeholder="e.g. ayesha@careflow.io"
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
                ❓ Core Pain Point (in buyer&apos;s words) *
                <textarea
                  required
                  value={form.pain_point}
                  placeholder="What frustrating problem is costing them time, money, or sleep?"
                  onChange={(e) => setForm((f) => ({ ...f, pain_point: e.target.value }))}
                />
              </label>
              <label className={`${styles.field} ${styles.fieldFull}`}>
                ⚠️ Observable Symptoms
                <textarea
                  value={form.symptoms}
                  placeholder="e.g. Missed follow-ups, 12 hrs/week spent manually fixing failed syncs, client complaints..."
                  onChange={(e) => setForm((f) => ({ ...f, symptoms: e.target.value }))}
                />
              </label>
              <label className={`${styles.field} ${styles.fieldFull}`}>
                🔍 Root Cause of the Problem
                <textarea
                  value={form.root_cause}
                  placeholder="e.g. Fragile point-to-point webhooks without idempotent retries or schema alerts..."
                  onChange={(e) => setForm((f) => ({ ...f, root_cause: e.target.value }))}
                />
              </label>
              <label className={`${styles.field} ${styles.fieldFull}`}>
                💡 Productized Asset Serving Them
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
            <HeartHandshake size={32} aria-hidden="true" />
            <h2>No customer profiles saved yet</h2>
            <p>
              Add a customer directly here or click <strong>Serve Customer</strong> on any discovery response inside the
              Founder Workspace to record their pain point, symptoms, and root cause.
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
          filtered.length > 0 && (
            <div className={styles.grid}>
              <div className={styles.listCol} role="list" aria-label="Customer profiles">
                {filtered.map((c) => {
                  const isActive = activeCustomer?.customer_id === c.customer_id;
                  return (
                    <button
                      key={c.customer_id}
                      type="button"
                      className={`${styles.card} ${isActive ? styles.cardActive : ""}`}
                      onClick={() => setSelectedId(c.customer_id)}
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
                <article className={styles.detailCol} aria-label={activeCustomer.customer_name}>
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
                        style={{ minHeight: "36px", color: "#8c2841" }}
                        onClick={() => void handleDelete(activeCustomer.customer_id)}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>

                  <section className={styles.block}>
                    <h3>❓ Core Pain Point</h3>
                    <p>{activeCustomer.pain_point}</p>
                  </section>

                  <section className={styles.block}>
                    <h3>⚠️ Buyer Symptoms</h3>
                    <p>{activeCustomer.symptoms || "No symptoms recorded yet — click Edit to capture them."}</p>
                  </section>

                  <section className={styles.block}>
                    <h3>🔍 Root Cause of the Problem</h3>
                    <p>{activeCustomer.root_cause || "No root cause diagnosed yet."}</p>
                  </section>

                  <section className={styles.block} style={{ background: "#f2f8f2", borderColor: "#d4e4d4" }}>
                    <h3 style={{ color: "#2d5930" }}>💡 Productized Asset Serving Customer</h3>
                    <p>{activeCustomer.solution_offer || "No asset offer assigned yet."}</p>
                  </section>

                  {activeCustomer.notes && (
                    <section className={styles.block}>
                      <h3>Notes</h3>
                      <p>{activeCustomer.notes}</p>
                    </section>
                  )}
                </article>
              )}
            </div>
          )
        )}
      </main>

      <SiteFooter isLanding={false} />
    </div>
  );
}
