"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  FileText,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { SiteFooter, SiteHeader } from "../../components/site-shell";
import { ShinyHeart } from "../../components/theme-toggle";
import { currency, readable } from "../workspace/analysis-results";
import {
  formatVaultMarkdown,
  loadVaultItems,
  removeVaultItem,
  updateVaultNotes,
  type VaultItem,
} from "./vault-store";
import styles from "./vault.module.css";

export default function VaultView() {
  const router = useRouter();
  const [items, setItems] = useState<VaultItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>();
  const [query, setQuery] = useState("");
  const [modeFilter, setModeFilter] = useState<"all" | "pipeline" | "agent" | "chat">("all");
  const [copiedId, setCopiedId] = useState<string>();

  useEffect(() => {
    const loaded = loadVaultItems();
    setItems(loaded);
    if (loaded[0]) setSelectedId(loaded[0].id);
  }, []);

  const filtered = items.filter((item) => {
    if (modeFilter !== "all" && item.mode !== modeFilter) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q) ||
      item.skillsText.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.notes.toLowerCase().includes(q)
    );
  });

  const activeItem = filtered.find((entry) => entry.id === selectedId) ?? filtered[0];

  const unlockedCount = items.filter((entry) => Boolean(entry.pipelineResult?.founder_decision_memo)).length;
  const scoredItems = items.filter((entry) => typeof entry.score === "number");
  const avgScore =
    scoredItems.length > 0
      ? scoredItems.reduce((acc, item) => acc + (item.score ?? 0), 0) / scoredItems.length
      : null;

  async function copyMarkdown(item: VaultItem) {
    try {
      await navigator.clipboard.writeText(formatVaultMarkdown(item));
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(undefined), 1800);
    } catch {
      // Ignore clipboard failures
    }
  }

  function handleDelete(id: string) {
    const next = removeVaultItem(id);
    setItems(next);
    if (selectedId === id) {
      setSelectedId(next[0]?.id);
    }
  }

  function handleNotesChange(id: string, notes: string) {
    const next = updateVaultNotes(id, notes);
    setItems(next);
  }

  return (
    <div className={styles.vaultPage}>
      <a href="#main" className="skip-link">
        Skip to Vault
      </a>
      <SiteHeader isLanding={false} />

      <main id="main" className={styles.vaultShell}>
        <div className="topBackBar">
          <div className="backPillGroup">
            <button
              type="button"
              className="backPill"
              onClick={() => {
                if (typeof window !== "undefined" && window.history.length > 1) {
                  router.back();
                } else {
                  router.push("/app");
                }
              }}
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Back</span>
            </button>
            <Link href="/app" className="backPill">
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Back to Workspace</span>
            </Link>
            <Link href="/customers" className="backPill">
              <ShinyHeart size={14} />
              <span>Serve Your Customers</span>
            </Link>
            <Link href="/integrations" className="backPill">
              <span aria-hidden="true">🔌</span>
              <span>Integrations</span>
            </Link>
          </div>
        </div>

        <header className={styles.vaultHeader}>
          <div>
            <span className={styles.vaultKicker}>
              <span aria-hidden="true">🎁</span> Opportunity Vault
            </span>
            <h1>Saved Discoveries &amp; Decision Memos</h1>
            <p>
              Revisit saved Founder Workspace chat responses, inspect unlocked Decision Memos, and keep your
              validation notes in one place.
            </p>
          </div>
          <div className={styles.vaultStats}>
            <div className={styles.statPill}>
              <small>Saved items</small>
              <strong>{items.length}</strong>
            </div>
            <div className={styles.statPill}>
              <small>Memos unlocked</small>
              <strong>{unlockedCount}</strong>
            </div>
            <div className={styles.statPill}>
              <small>Avg score</small>
              <strong>{avgScore !== null ? `${avgScore.toFixed(1)}/100` : "—"}</strong>
            </div>
          </div>
        </header>

        {items.length === 0 ? (
          <section className={styles.emptyVault}>
            <span style={{ fontSize: "1.9rem" }} aria-hidden="true">🎁</span>
            <h2>Your Vault is empty</h2>
            <p>
              Run an opportunity analysis or MCP agent loop in the Founder Workspace and click{" "}
              <strong>Save to Vault</strong> on any response to keep it here.
            </p>
            <Link href="/app" className="button button-primary">
              Open Founder Workspace <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </section>
        ) : (
          <>
            <div className={styles.vaultControls}>
              <div className={styles.searchWrap}>
                <Search size={16} aria-hidden="true" />
                <input
                  type="search"
                  className={styles.searchInput}
                  placeholder="Search saved opportunities, skills, or notes..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Search Vault"
                />
              </div>
              <div className={styles.filterRow} role="group" aria-label="Filter saved responses">
                {(
                  [
                    ["all", `All (${items.length})`],
                    ["pipeline", "Pipeline"],
                    ["agent", "MCP Agent"],
                    ["chat", "Puter Chat"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className={modeFilter === value ? styles.filterBtnActive : styles.filterBtn}
                    onClick={() => setModeFilter(value)}
                  >
                    {label}
                  </button>
                ))}
                <Link href="/app" className="button button-outline" style={{ minHeight: "36px" }}>
                  Back to Workspace
                </Link>
              </div>
            </div>

            {filtered.length === 0 ? (
              <section className={styles.emptyVault}>
                <h2>No matching Vault items</h2>
                <p>Try clearing your search filter to see all {items.length} saved discoveries.</p>
              </section>
            ) : (
              <div className={styles.vaultGrid}>
                <div className={styles.listCol} role="list" aria-label="Saved responses">
                  {filtered.map((item) => {
                    const isActive = activeItem?.id === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`${styles.vaultCard} ${isActive ? styles.vaultCardActive : ""}`}
                        onClick={() => setSelectedId(item.id)}
                      >
                        <div className={styles.vaultCardTop}>
                          <span className={styles.modeTag}>
                            {item.mode === "agent" ? "MCP Agent" : item.mode === "chat" ? "Puter Chat" : "Pipeline"}
                          </span>
                          <span>
                            {typeof item.score === "number" ? `${item.score.toFixed(1)}/100 · ` : ""}
                            {new Date(item.savedAt).toLocaleDateString()}
                          </span>
                        </div>
                        <h2>{item.title}</h2>
                        <p>{item.summary}</p>
                      </button>
                    );
                  })}
                </div>

                {activeItem && (
                  <article className={styles.detailCol} aria-label={activeItem.title}>
                    <div className={styles.detailTop}>
                      <div>
                        <span className={styles.modeTag}>
                          {activeItem.mode === "agent"
                            ? "MCP ReAct Agent"
                            : activeItem.mode === "chat"
                              ? "Puter.js Chat"
                              : "13-Agent Pipeline"}{" "}
                          · {readable(activeItem.category)}
                        </span>
                        <h2>{activeItem.title}</h2>
                        <p className={styles.detailMeta}>
                          Saved {new Date(activeItem.savedAt).toLocaleString()} · Founder:{" "}
                          {activeItem.founderName}
                          {typeof activeItem.score === "number"
                            ? ` · Score: ${activeItem.score.toFixed(1)} / 100`
                            : ""}
                        </p>
                      </div>
                      <div className={styles.detailActions}>
                        <button
                          type="button"
                          className="button button-outline"
                          style={{ minHeight: "36px" }}
                          onClick={() => void copyMarkdown(activeItem)}
                        >
                          {copiedId === activeItem.id ? <Check size={14} /> : <Copy size={14} />}
                          <span>{copiedId === activeItem.id ? "Copied MD" : "Copy Markdown"}</span>
                        </button>
                        <button
                          type="button"
                          className="button button-outline"
                          style={{ minHeight: "36px", color: "#8c2841" }}
                          onClick={() => handleDelete(activeItem.id)}
                          aria-label={`Delete ${activeItem.title}`}
                        >
                          <Trash2 size={14} />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>

                    <section className={styles.detailBlock}>
                      <h3>{activeItem.llmReply ? "Conversational Response" : "Response Summary"}</h3>
                      <p style={{ whiteSpace: "pre-wrap" }}>{activeItem.llmReply || activeItem.summary}</p>
                      {activeItem.llmModel && (
                        <p style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                          <strong>LLM Engine:</strong> {activeItem.llmModel}
                        </p>
                      )}
                      <p style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                        <strong>Skills / Prompt:</strong> {activeItem.skillsText}
                        {activeItem.loadedTools?.length
                          ? ` · Loaded tools: ${activeItem.loadedTools.map((t) => `@${t}`).join(", ")}`
                          : ""}
                      </p>
                    </section>

                    {activeItem.generatedImageUrl && (
                      <section className={styles.detailBlock}>
                        <h3>Generated Offer Visual</h3>
                        <img
                          src={activeItem.generatedImageUrl}
                          alt={activeItem.title}
                          style={{ width: "100%", borderRadius: "10px", border: "1px solid #e4d6ce" }}
                        />
                        {activeItem.generatedImagePrompt && (
                          <p style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                            <strong>Prompt:</strong> {activeItem.generatedImagePrompt}
                          </p>
                        )}
                        <div>
                          <a
                            href={activeItem.generatedImageUrl}
                            download="offer-visual.png"
                            className="button button-outline"
                            style={{ minHeight: "34px" }}
                          >
                            <Download size={14} aria-hidden="true" />
                            <span>Download PNG</span>
                          </a>
                        </div>
                      </section>
                    )}

                    {activeItem.pipelineResult?.founder_decision_memo && (
                      <section className={styles.detailBlock} style={{ background: "#f2f8f2", borderColor: "#d4e4d4" }}>
                        <h3>
                          <FileText size={14} style={{ display: "inline", marginRight: "6px" }} />
                          Unlocked Founder Decision Memo
                        </h3>
                        <p>
                          <strong>Target Persona:</strong>{" "}
                          {activeItem.pipelineResult.founder_decision_memo.target_persona}
                        </p>
                        <p>
                          <strong>First Validation Experiment:</strong>{" "}
                          {activeItem.pipelineResult.founder_decision_memo.first_validation_experiment}
                        </p>
                        <p>
                          <strong>Buyer Obstacle Relieved:</strong>{" "}
                          {activeItem.pipelineResult.founder_decision_memo.buyer_obstacle_relieved}
                        </p>
                      </section>
                    )}

                    {activeItem.pipelineResult?.product_suite && (
                      <section className={styles.detailBlock}>
                        <h3>
                          <Sparkles size={14} style={{ display: "inline", marginRight: "6px" }} />
                          3-Tier Product Suite
                        </h3>
                        <p>
                          <strong>Lead Magnet:</strong>{" "}
                          {activeItem.pipelineResult.product_suite.lead_magnet.title} (Free)
                        </p>
                        <p>
                          <strong>Core Offer:</strong>{" "}
                          {activeItem.pipelineResult.product_suite.core_offer.title} (
                          {currency.format(activeItem.pipelineResult.product_suite.core_offer.price_point_usd)})
                        </p>
                        <p>
                          <strong>Recurring Backend:</strong>{" "}
                          {activeItem.pipelineResult.product_suite.backend_asset.title} (
                          {currency.format(activeItem.pipelineResult.product_suite.backend_asset.price_point_usd)}/mo)
                        </p>
                      </section>
                    )}

                    <section className={styles.detailBlock}>
                      <h3>Founder Notes</h3>
                      <textarea
                        className={styles.notesTextarea}
                        placeholder="Record interview takeaways, customer feedback, or next validation steps..."
                        value={activeItem.notes}
                        onChange={(e) => handleNotesChange(activeItem.id, e.target.value)}
                      />
                    </section>
                  </article>
                )}
              </div>
            )}
          </>
        )}
      </main>

      <SiteFooter isLanding={false} />
    </div>
  );
}
