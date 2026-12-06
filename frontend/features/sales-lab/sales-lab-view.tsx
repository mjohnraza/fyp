"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  HeartHandshake,
  PlugZap,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { CHANNELS_META, ChannelSymbol, type ChannelId } from "../../components/channel-icons";
import { SiteFooter, SiteHeader } from "../../components/site-shell";
import { ShinyHeart } from "../../components/theme-toggle";
import {
  fetchAllCustomers,
  syncCustomerToServer,
  type CustomerProfile,
} from "../customers/customers-store";
import {
  defaultIntegrations,
  fetchAllIntegrations,
  loadLocalIntegrations,
  updateIntegrationSetting,
  type IntegrationSetting,
} from "../integrations/integrations-store";
import { upsertVaultItem } from "../vault/vault-store";
import {
  CLICKABLE_SALES_EMOJIS,
  deleteSalesExperimentEverywhere,
  EMOJI_PRESET_OPTIONS,
  fetchSalesExperiments,
  generateSalesScriptDraft,
  loadLocalSalesExperiments,
  saveSalesExperimentEverywhere,
  type SalesExperimentRecord,
} from "./sales-lab-store";
import styles from "./sales-lab.module.css";

function createEmptyExperiment(): SalesExperimentRecord {
  return {
    experiment_id: "",
    experiment_title: "🎯 Workflow Asset Kit · WhatsApp Script",
    customer_id: "",
    customer_name: "",
    company: "",
    category: "WORKFLOW_AUTOMATION",
    target_channel: "whatsapp",
    emoji_preset: "pain_mirror",
    custom_emojis: "🎯 ⚡ 🛠️ 👉",
    active_variant: "A",
    hook_variant_a: "🎯 Quick question: still losing hours every week to manual handoffs and fragile syncs?",
    hook_variant_b: "🛠️ We packaged a reusable automation asset so teams fix silent sync failures once ⚡ — zero hourly retainers.",
    full_sales_script:
      "Hey there! 🎯\n\nSaw how frustrating brittle ops handoffs get when manual CSV patches start piling up ⚡.\n\nI turned the fix into a reusable compounding asset kit 🛠️ — you keep the system rather than paying for ongoing manual hours.\n\n👉 Want a 5-minute preview tailored to your current workflow?",
    call_to_action: "👉 Reply 'ASSET' and I'll share the starter audit kit.",
    objection_handlers: {
      price: "🛠️ Start with the free 5-minute starter diagnostic kit first — adopt the core asset only when ROI is clear.",
      diy: "🎯 Your team can absolutely build internally; this kit skips weeks of schema & retry-queue edge cases.",
      timing: "⚡ Zero migration downtime — validate against a read-only workflow snapshot in 10 minutes.",
    },
    asset_positioning: "Compounding Digital Asset (Power 4): packaged audit + self-serve automation playbook.",
    channel_fit_note: "Lead with the customer's exact pain phrase in line 1 and close with a zero-pressure yes/no question.",
    recommended_tone: "Direct, conversational 3-beat voice-note energy (< 95 words)",
    skills_used: ["Python", "FastAPI", "n8n"],
  };
}

export default function SalesLabView() {
  const router = useRouter();
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationSetting[]>(() => defaultIntegrations());
  const [experiments, setExperiments] = useState<SalesExperimentRecord[]>([]);

  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [painPoint, setPainPoint] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [rootCause, setRootCause] = useState("");
  const [solutionOffer, setSolutionOffer] = useState("");
  const [skillsText, setSkillsText] = useState("python, fastapi, n8n");

  const [draft, setDraft] = useState<SalesExperimentRecord>(createEmptyExperiment);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isAiPolishing, setIsAiPolishing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState<string>("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setIntegrations(loadLocalIntegrations());
    setExperiments(loadLocalSalesExperiments());
    void (async () => {
      const [custs, ints, exps] = await Promise.all([
        fetchAllCustomers(),
        fetchAllIntegrations(),
        fetchSalesExperiments(),
      ]);
      setCustomers(custs);
      setIntegrations(ints);
      setExperiments(exps);

      const params = new URLSearchParams(window.location.search);
      const qCustomerId = params.get("customerId");
      const qExpId = params.get("expId");

      if (qExpId) {
        const matchedExp = exps.find((e) => e.experiment_id === qExpId);
        if (matchedExp) {
          loadExperimentIntoStudio(matchedExp, custs);
          return;
        }
      }
      if (qCustomerId) {
        const matchedCust = custs.find((c) => c.customer_id === qCustomerId);
        if (matchedCust) {
          applyCustomerProfile(matchedCust);
          return;
        }
      }
      if (exps[0]) {
        loadExperimentIntoStudio(exps[0], custs);
      } else if (custs[0]) {
        applyCustomerProfile(custs[0]);
      }
    })();
  }, []);

  function applyCustomerProfile(cust: CustomerProfile) {
    setSelectedCustomerId(cust.customer_id);
    setPainPoint(cust.pain_point);
    setSymptoms(cust.symptoms);
    setRootCause(cust.root_cause);
    setSolutionOffer(cust.solution_offer);
    setDraft((prev) => ({
      ...prev,
      customer_id: cust.customer_id,
      customer_name: cust.customer_name,
      company: cust.company,
      category: cust.category || "WORKFLOW_AUTOMATION",
      linked_customer_status: cust.status,
    }));
  }

  function loadExperimentIntoStudio(exp: SalesExperimentRecord, custList = customers) {
    setDraft(exp);
    setSelectedCustomerId(exp.customer_id || "");
    if (exp.customer_id) {
      const match = custList.find((c) => c.customer_id === exp.customer_id);
      if (match) {
        setPainPoint(match.pain_point);
        setSymptoms(match.symptoms);
        setRootCause(match.root_cause);
        setSolutionOffer(match.solution_offer);
      }
    }
    if (exp.skills_used?.length) {
      setSkillsText(exp.skills_used.join(", "));
    }
  }

  function appendEmojiToExperiment(emoji: string) {
    const currentTokens = draft.custom_emojis.split(/\s+/).filter(Boolean);
    const nextTokens = [emoji, ...currentTokens.filter((e) => e !== emoji)].slice(0, 4);
    const nextEmojiStrip = nextTokens.join(" ");
    setDraft((prev) => ({
      ...prev,
      custom_emojis: nextEmojiStrip,
      hook_variant_a: prev.hook_variant_a.startsWith(emoji)
        ? prev.hook_variant_a
        : `${emoji} ${prev.hook_variant_a.replace(/^\p{Extended_Pictographic}\s*/u, "")}`,
      full_sales_script: prev.full_sales_script.includes(emoji)
        ? prev.full_sales_script
        : `${emoji} ${prev.full_sales_script}`,
    }));
    setNotice(`Swapped primary experiment emoji to ${emoji} — regenerate or tweak copy anytime.`);
  }

  function switchVariant(variant: "A" | "B") {
    const chosenHook = variant === "A" ? draft.hook_variant_a : draft.hook_variant_b;
    const lines = draft.full_sales_script.split("\n");
    if (lines.length > 0 && chosenHook.trim()) {
      lines[0] = chosenHook.trim();
    }
    setDraft((prev) => ({
      ...prev,
      active_variant: variant,
      full_sales_script: lines.join("\n"),
    }));
  }

  async function handleGenerateFromTool() {
    setIsGenerating(true);
    setNotice("");
    try {
      const generated = await generateSalesScriptDraft({
        founder_name: "Ahmed",
        customer_id: selectedCustomerId || undefined,
        customer_name: draft.customer_name,
        company: draft.company,
        category: draft.category,
        pain_point: painPoint,
        symptoms,
        root_cause: rootCause,
        solution_offer: solutionOffer,
        skills_text: skillsText,
        target_channel: draft.target_channel,
        emoji_preset: draft.emoji_preset,
        custom_emojis: draft.custom_emojis,
      });
      setDraft({
        ...generated,
        experiment_id: draft.experiment_id,
        active_variant: "A",
      });
      setNotice("Generated fresh @generate_sales_script artifact grounded in buyer symptoms & Power 4 asset framing.");
    } catch {
      setNotice("Backend generator unreachable — check API connection or polish inline.");
    } finally {
      setIsGenerating(false);
    }
  }

  async function handlePolishWithPuterAi() {
    if (!window.puter?.ai?.chat) {
      setNotice("Puter.js AI runtime isn't active in this tab right now — edit directly or use @generate_sales_script.");
      return;
    }
    setIsAiPolishing(true);
    setNotice("");
    try {
      const chName = CHANNELS_META.find((m) => m.id === draft.target_channel)?.name ?? draft.target_channel;
      const prompt = [
        `Refine this ${chName} sales outreach script using the emoji palette: ${draft.custom_emojis}.`,
        `Target buyer: ${draft.customer_name || "Founder/Ops Lead"} (${draft.company || "Team"}).`,
        `Pain point: ${painPoint || "Operational friction"}. Root cause: ${rootCause || "Manual brittle workflow"}.`,
        `Asset offer (NO hourly billing, Power 4 compounding asset only): ${solutionOffer || draft.asset_positioning}.`,
        `Keep the script crisp, warm, human, under 120 words, and preserve expressive emojis.`,
        `\nCurrent draft:\n${draft.full_sales_script}`,
      ].join("\n");

      const res = await window.puter.ai.chat(prompt, { temperature: 0.55 });
      let text = "";
      if (typeof res === "string") {
        text = res;
      } else if (typeof res?.text === "string") {
        text = res.text;
      } else if (typeof res?.message?.content === "string") {
        text = res.message.content;
      }
      if (text.trim()) {
        setDraft((prev) => ({ ...prev, full_sales_script: text.trim() }));
        setNotice("Polished script copy with live Puter.js AI using your chosen emoji palette.");
      }
    } catch {
      setNotice("Puter.js rewrite could not complete — kept your current Sales Lab draft.");
    } finally {
      setIsAiPolishing(false);
    }
  }

  async function handleSaveExperiment() {
    setIsSaving(true);
    try {
      const saved = await saveSalesExperimentEverywhere({
        experiment_id: draft.experiment_id || undefined,
        experiment_title: draft.experiment_title || `${draft.custom_emojis.split(" ")[0] || "🎯"} Sales Script`,
        customer_id: selectedCustomerId || null,
        customer_name: draft.customer_name,
        company: draft.company,
        category: draft.category,
        target_channel: draft.target_channel,
        emoji_preset: draft.emoji_preset,
        custom_emojis: draft.custom_emojis,
        active_variant: draft.active_variant,
        hook_variant_a: draft.hook_variant_a,
        hook_variant_b: draft.hook_variant_b,
        full_sales_script: draft.full_sales_script,
        call_to_action: draft.call_to_action,
        objection_handlers: draft.objection_handlers,
        asset_positioning: draft.asset_positioning,
        channel_fit_note: draft.channel_fit_note,
        recommended_tone: draft.recommended_tone,
        linked_customer_status: draft.linked_customer_status || "",
        skills_used: skillsText.split(",").map((s) => s.trim()).filter(Boolean),
      });
      setDraft(saved);
      setExperiments((prev) => [saved, ...prev.filter((e) => e.experiment_id !== saved.experiment_id)]);
      setNotice("Saved Sales Script Artifact & Emoji Experiment to SQLite + Vault-ready storage.");
      return saved;
    } finally {
      setIsSaving(false);
    }
  }

  function handleSaveToVault() {
    const turnId = draft.experiment_id || `sales-lab-${Date.now()}`;
    upsertVaultItem({
      id: `vault-${turnId}`,
      turnId,
      savedAt: new Date().toISOString(),
      title: draft.experiment_title,
      mode: "agent",
      category: draft.category,
      founderName: "Ahmed",
      bio: "Sales Page Lab Script & Emoji Experiment",
      skillsText,
      status: "COMPLETED",
      summary: `${draft.hook_variant_a}\n\n${draft.full_sales_script}`,
      llmReply: `### ${draft.experiment_title}\n\n**Target Channel:** ${draft.target_channel} · **Emojis:** ${draft.custom_emojis}\n\n**Variant A:** ${draft.hook_variant_a}\n**Variant B:** ${draft.hook_variant_b}\n\n---\n\n${draft.full_sales_script}\n\n**CTA:** ${draft.call_to_action}`,
      llmModel: "@generate_sales_script",
      notes: draft.asset_positioning,
      loadedTools: ["generate_sales_script"],
    });
    setNotice("Saved Sales Script Artifact to your 🎁 Opportunity Vault!");
  }

  async function handleConnectToServeCustomer() {
    const savedExp = await handleSaveExperiment();
    let targetCustId = selectedCustomerId;

    if (selectedCustomerId) {
      const existing = customers.find((c) => c.customer_id === selectedCustomerId);
      if (existing) {
        const noteEntry = `[Sales Page Lab · ${savedExp.target_channel}] ${savedExp.custom_emojis} Active Variant ${savedExp.active_variant}:\n${savedExp.full_sales_script}`;
        const updatedCust = await syncCustomerToServer({
          ...existing,
          solution_offer: solutionOffer || existing.solution_offer || savedExp.asset_positioning,
          status: existing.status === "Discovery" ? "Serving Asset" : existing.status,
          notes: existing.notes ? `${noteEntry}\n---\n${existing.notes}` : noteEntry,
        });
        setCustomers((prev) => prev.map((c) => (c.customer_id === updatedCust.customer_id ? updatedCust : c)));
        targetCustId = updatedCust.customer_id;
      }
    } else {
      const createdCust = await syncCustomerToServer({
        customer_id: `cust-${Date.now()}`,
        customer_name: draft.customer_name.trim() || "Target Buyer",
        company: draft.company.trim(),
        role: "",
        contact: "",
        category: draft.category,
        pain_point: painPoint.trim() || "Recurring operational bottleneck slowing down delivery",
        symptoms: symptoms.trim(),
        root_cause: rootCause.trim(),
        solution_offer: solutionOffer.trim() || savedExp.asset_positioning,
        status: "Serving Asset",
        notes: `[Sales Page Lab · ${savedExp.target_channel}]\n${savedExp.full_sales_script}`,
      });
      setCustomers((prev) => [createdCust, ...prev]);
      targetCustId = createdCust.customer_id;
    }

    router.push(
      `/customers?customerId=${encodeURIComponent(targetCustId)}&expId=${encodeURIComponent(savedExp.experiment_id)}`
    );
  }

  async function toggleIntegrationInline(channel: ChannelId) {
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

  async function copyScript() {
    await navigator.clipboard.writeText(`${draft.full_sales_script}\n\n${draft.call_to_action}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  function downloadScriptMarkdown() {
    const md = [
      `# ${draft.experiment_title}`,
      ``,
      `- **Customer:** ${draft.customer_name || "Target Buyer"}${draft.company ? ` (${draft.company})` : ""}`,
      `- **Channel:** ${draft.target_channel}`,
      `- **Emoji Experiment:** ${draft.custom_emojis} (${draft.emoji_preset})`,
      `- **Tone:** ${draft.recommended_tone}`,
      ``,
      `## Hook Variants (A/B)`,
      `- **Variant A:** ${draft.hook_variant_a}`,
      `- **Variant B:** ${draft.hook_variant_b}`,
      ``,
      `## Sales Script`,
      draft.full_sales_script,
      ``,
      `## Call to Action`,
      draft.call_to_action,
      ``,
      `## Objection Handlers`,
      `- **Price:** ${draft.objection_handlers.price || ""}`,
      `- **DIY:** ${draft.objection_handlers.diy || ""}`,
      `- **Timing:** ${draft.objection_handlers.timing || ""}`,
      ``,
      `## Power-4 Compounding Asset Positioning`,
      draft.asset_positioning,
    ].join("\n");

    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(draft.customer_name || "sales-script").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const enabledChannelsCount = integrations.filter((i) => i.enabled).length;

  return (
    <div className={styles.page}>
      <a href="#main" className="skip-link">
        Skip to Sales Page Lab
      </a>
      <SiteHeader isLanding={false} />

      <main id="main" className={styles.shell}>
        <div className="topBackBar">
          <div className="backPillGroup">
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
            <Link href="/vault" className="backPill">
              <span aria-hidden="true">🎁</span>
              <span>Vault</span>
            </Link>
          </div>
        </div>

        <header className={styles.header}>
          <div className={styles.headerTop}>
            <div>
              <span className={styles.kicker}>
                <span aria-hidden="true">🎯</span> Sales Page Lab · Connected Growth Studio
              </span>
              <h1>Refine Your Sales Emoji Experiment &amp; Script</h1>
              <p>
                Run <code>@generate_sales_script</code> grounded in customer symptoms and Power-4 compounding assets,
                experiment with A/B emoji hooks, send directly into <strong>Serve Your Customers</strong>, and dispatch
                via active <strong>Integrations</strong>.
              </p>
            </div>
            <div className={styles.stats}>
              <div className={styles.statPill}>
                <small>Saved scripts</small>
                <strong>{experiments.length}</strong>
              </div>
              <div className={styles.statPill}>
                <small>Customers linked</small>
                <strong>{customers.length}</strong>
              </div>
              <div className={styles.statPill}>
                <small>Channels ON</small>
                <strong>{enabledChannelsCount} / {CHANNELS_META.length}</strong>
              </div>
            </div>
          </div>

          <div className={styles.workflowRibbon} aria-label="Connected workflow">
            <Link href="/app" className={styles.stepCard}>
              <span className={styles.stepNum}>1</span>
              <span className={styles.stepText}>
                <strong>Founder Workspace</strong>
                <small>Run @generate_sales_script</small>
              </span>
            </Link>
            <div className={`${styles.stepCard} ${styles.stepCardActive}`}>
              <span className={styles.stepNum}>2</span>
              <span className={styles.stepText}>
                <strong>🎯 Sales Page Lab</strong>
                <small>Emoji A/B + script artifact</small>
              </span>
            </div>
            <Link href="/customers" className={styles.stepCard}>
              <span className={styles.stepNum}>3</span>
              <span className={styles.stepText}>
                <strong>💖 Serve Your Customers</strong>
                <small>Attach script &amp; offer stage</small>
              </span>
            </Link>
            <Link href="/integrations" className={styles.stepCard}>
              <span className={styles.stepNum}>4</span>
              <span className={styles.stepText}>
                <strong>🔌 Integrations</strong>
                <small>7 channels ON/OFF &amp; dispatch</small>
              </span>
            </Link>
          </div>
        </header>

        <section className={styles.studioGrid}>
          {/* Left Column: Customer Context + Sales Emoji Experiment */}
          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2>
                <Sparkles size={17} aria-hidden="true" />
                <span>1. Emoji Experiment &amp; Buyer Inputs</span>
              </h2>
            </div>

            <div className={styles.field}>
              <label htmlFor="sales-customer-select">Load Customer from Serve Your Customers</label>
              <select
                id="sales-customer-select"
                className={styles.select}
                value={selectedCustomerId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedCustomerId(id);
                  const found = customers.find((c) => c.customer_id === id);
                  if (found) applyCustomerProfile(found);
                }}
              >
                <option value="">Custom buyer / New customer script</option>
                {customers.map((c) => (
                  <option key={c.customer_id} value={c.customer_id}>
                    {c.customer_name}{c.company ? ` — ${c.company}` : ""} ({c.status})
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.fieldRow}>
              <div className={styles.field}>
                <label htmlFor="sales-buyer-name">Customer / Persona Name</label>
                <input
                  id="sales-buyer-name"
                  className={styles.input}
                  value={draft.customer_name}
                  onChange={(e) => setDraft({ ...draft, customer_name: e.target.value })}
                  placeholder="e.g. Ayesha Khan"
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="sales-company">Company</label>
                <input
                  id="sales-company"
                  className={styles.input}
                  value={draft.company}
                  onChange={(e) => setDraft({ ...draft, company: e.target.value })}
                  placeholder="e.g. CareFlow Clinics"
                />
              </div>
            </div>

            <div className={styles.field}>
              <label>Target Integration Channel</label>
              <div className={styles.channelGrid}>
                {CHANNELS_META.map((ch) => {
                  const setting = integrations.find((i) => i.channel === ch.id);
                  const isOn = Boolean(setting?.enabled);
                  const isSelected = draft.target_channel === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      className={`${styles.channelBtn} ${isSelected ? styles.channelBtnActive : ""}`}
                      onClick={() => setDraft({ ...draft, target_channel: ch.id })}
                    >
                      <ChannelSymbol channel={ch.id} size={16} />
                      <span>{ch.name}</span>
                      <span className={isOn ? styles.dotOn : styles.dotOff} title={isOn ? "Integration ON" : "Integration OFF"} />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={styles.field}>
              <label>Sales Emoji Experiment Preset</label>
              <div className={styles.presetGrid}>
                {EMOJI_PRESET_OPTIONS.map((preset) => {
                  const active = draft.emoji_preset === preset.key;
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      className={`${styles.presetBtn} ${active ? styles.presetBtnActive : ""}`}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          emoji_preset: preset.key,
                          custom_emojis: preset.emojis,
                        }))
                      }
                    >
                      <strong>{preset.label}</strong>
                      <small>{preset.emojis} · {preset.vibe}</small>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={styles.field}>
              <label htmlFor="sales-custom-emojis">Click Emoji to Refine Experiment Strip ({draft.custom_emojis})</label>
              <div className={styles.emojiPalette}>
                {CLICKABLE_SALES_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    className={styles.emojiChip}
                    onClick={() => appendEmojiToExperiment(em)}
                    title={`Use ${em} as lead sales experiment emoji`}
                  >
                    {em}
                  </button>
                ))}
              </div>
              <input
                id="sales-custom-emojis"
                className={styles.input}
                value={draft.custom_emojis}
                onChange={(e) => setDraft({ ...draft, custom_emojis: e.target.value })}
                placeholder="🎯 ⚡ 🛠️ 👉"
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="sales-pain">Core Buyer Pain Point</label>
              <textarea
                id="sales-pain"
                className={styles.textarea}
                value={painPoint}
                onChange={(e) => setPainPoint(e.target.value)}
                placeholder="What frustrating problem costs them hours or revenue?"
              />
            </div>

            <div className={styles.fieldRow}>
              <div className={styles.field}>
                <label htmlFor="sales-symptoms">Observable Symptoms</label>
                <input
                  id="sales-symptoms"
                  className={styles.input}
                  value={symptoms}
                  onChange={(e) => setSymptoms(e.target.value)}
                  placeholder="Manual CSV reconciliation, dropped leads..."
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="sales-root">Underlying Root Cause</label>
                <input
                  id="sales-root"
                  className={styles.input}
                  value={rootCause}
                  onChange={(e) => setRootCause(e.target.value)}
                  placeholder="No idempotent retry queue or guardrails..."
                />
              </div>
            </div>

            <div className={styles.fieldRow}>
              <div className={styles.field}>
                <label htmlFor="sales-offer">Compounding Digital Asset</label>
                <input
                  id="sales-offer"
                  className={styles.input}
                  value={solutionOffer}
                  onChange={(e) => setSolutionOffer(e.target.value)}
                  placeholder="Self-Healing Sync Kit (Power 4 asset)"
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="sales-skills">Founder Skills</label>
                <input
                  id="sales-skills"
                  className={styles.input}
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  placeholder="python, fastapi, n8n"
                />
              </div>
            </div>

            <div className={styles.actionsRow}>
              <button
                type="button"
                className={styles.primaryBtn}
                onClick={() => void handleGenerateFromTool()}
                disabled={isGenerating}
              >
                <Wand2 size={15} aria-hidden="true" />
                <span>{isGenerating ? "Generating..." : "Generate via @generate_sales_script"}</span>
              </button>
              <button
                type="button"
                className={styles.softBtn}
                onClick={() => void handlePolishWithPuterAi()}
                disabled={isAiPolishing}
              >
                <Sparkles size={14} aria-hidden="true" />
                <span>{isAiPolishing ? "Polishing..." : "Polish with Puter AI"}</span>
              </button>
            </div>
          </div>

          {/* Right Column: Generated Sales Script Artifact + Customer & Integration Connection */}
          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2>
                <span aria-hidden="true">📄</span>
                <span>2. Sales Script Artifact &amp; Flow Actions</span>
              </h2>
              <div className={styles.actionsRow}>
                <button type="button" className={styles.softBtn} onClick={() => void copyScript()}>
                  {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
                <button type="button" className={styles.softBtn} onClick={downloadScriptMarkdown}>
                  <Download size={14} aria-hidden="true" />
                  <span>Export .md</span>
                </button>
              </div>
            </div>

            {notice && <div className={styles.notice}>{notice}</div>}

            <div className={styles.field}>
              <label htmlFor="sales-exp-title">Experiment Artifact Title</label>
              <input
                id="sales-exp-title"
                className={styles.input}
                value={draft.experiment_title}
                onChange={(e) => setDraft({ ...draft, experiment_title: e.target.value })}
              />
            </div>

            <div className={styles.field}>
              <label>Emoji A/B Hook Experiment (Click to Swap Opening Hook)</label>
              <div className={styles.abGrid}>
                <button
                  type="button"
                  className={`${styles.variantCard} ${draft.active_variant === "A" ? styles.variantCardActive : ""}`}
                  onClick={() => switchVariant("A")}
                >
                  <span className={styles.variantTag}>Variant A · Pain Mirror Hook {draft.active_variant === "A" ? "✓ Active" : ""}</span>
                  <p>{draft.hook_variant_a}</p>
                </button>
                <button
                  type="button"
                  className={`${styles.variantCard} ${draft.active_variant === "B" ? styles.variantCardActive : ""}`}
                  onClick={() => switchVariant("B")}
                >
                  <span className={styles.variantTag}>Variant B · Asset Outcome Hook {draft.active_variant === "B" ? "✓ Active" : ""}</span>
                  <p>{draft.hook_variant_b}</p>
                </button>
              </div>
            </div>

            <div className={styles.assetCallout}>
              <strong>Power-4 Asset Framing:</strong> {draft.asset_positioning}
              {draft.channel_fit_note && (
                <div style={{ marginTop: 4 }}>
                  <strong>{CHANNELS_META.find((c) => c.id === draft.target_channel)?.name} Fit:</strong>{" "}
                  {draft.channel_fit_note} ({draft.recommended_tone})
                </div>
              )}
            </div>

            <div className={styles.field}>
              <label htmlFor="sales-script-editor">Sales Script Copy (Editable)</label>
              <textarea
                id="sales-script-editor"
                className={`${styles.textarea} ${styles.scriptEditor}`}
                value={draft.full_sales_script}
                onChange={(e) => setDraft({ ...draft, full_sales_script: e.target.value })}
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="sales-cta">Call to Action</label>
              <input
                id="sales-cta"
                className={styles.input}
                value={draft.call_to_action}
                onChange={(e) => setDraft({ ...draft, call_to_action: e.target.value })}
              />
            </div>

            <div className={styles.objectionsGrid}>
              <div className={styles.objectionBox}>
                <strong>Price / Retainer</strong>
                <p>{draft.objection_handlers.price || "Offer starter audit kit first."}</p>
              </div>
              <div className={styles.objectionBox}>
                <strong>DIY In-House</strong>
                <p>{draft.objection_handlers.diy || "Give tested guardrails upfront."}</p>
              </div>
              <div className={styles.objectionBox}>
                <strong>Timing / Risk</strong>
                <p>{draft.objection_handlers.timing || "Validate on read-only snapshot first."}</p>
              </div>
            </div>

            <div className={styles.actionsRow}>
              <button
                type="button"
                className={styles.primaryBtn}
                onClick={() => void handleConnectToServeCustomer()}
                disabled={isSaving}
              >
                <HeartHandshake size={15} aria-hidden="true" />
                <span>{isSaving ? "Linking..." : "Apply to Customer & Open Serve Your Customers"}</span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={styles.softBtn}
                onClick={() => void handleSaveExperiment()}
                disabled={isSaving}
              >
                <span>Save Experiment</span>
              </button>
              <button type="button" className={styles.softBtn} onClick={handleSaveToVault}>
                <span aria-hidden="true">🎁</span>
                <span>Save to Vault</span>
              </button>
            </div>

            <div className={styles.field} style={{ paddingTop: 6, borderTop: "1px dashed #e5cfc3" }}>
              <label>3. Connected Integrations Strip (Toggle Channel ON/OFF Before Sending)</label>
              <div className={styles.channelGrid}>
                {CHANNELS_META.map((ch) => {
                  const setting = integrations.find((i) => i.channel === ch.id);
                  const isOn = Boolean(setting?.enabled);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      className={`${styles.channelBtn} ${isOn ? styles.channelBtnActive : ""}`}
                      onClick={() => void toggleIntegrationInline(ch.id)}
                      title={`Toggle ${ch.name} (${isOn ? "ON" : "OFF"})`}
                    >
                      <ChannelSymbol channel={ch.id} size={15} />
                      <span>{ch.name}</span>
                      <strong>{isOn ? "ON" : "OFF"}</strong>
                    </button>
                  );
                })}
                <Link href="/integrations" className={styles.softBtn}>
                  <PlugZap size={14} aria-hidden="true" />
                  <span>Manage All</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className={styles.savedSection}>
          <div className={styles.panelHeader}>
            <h2>Saved Sales Script Artifacts &amp; Emoji Experiments ({experiments.length})</h2>
          </div>
          {experiments.length === 0 ? (
            <div className={styles.panel}>
              <p style={{ margin: 0, fontSize: "0.9rem" }}>
                No saved scripts yet. Generate one above or run <code>@generate_sales_script</code> inside the Founder
                Workspace and click <strong>Save Experiment</strong> to build your testing library.
              </p>
            </div>
          ) : (
            <div className={styles.savedGrid}>
              {experiments.map((exp) => (
                <article key={exp.experiment_id} className={styles.savedCard}>
                  <div className={styles.savedTitle}>{exp.experiment_title}</div>
                  <div className={styles.savedMeta}>
                    <ChannelSymbol channel={exp.target_channel} size={14} />
                    <span>{exp.target_channel}</span>
                    <span>·</span>
                    <span>{exp.custom_emojis}</span>
                    <span>·</span>
                    <span>Variant {exp.active_variant}</span>
                  </div>
                  <p className={styles.savedExcerpt}>{exp.full_sales_script}</p>
                  <div className={styles.actionsRow}>
                    <button
                      type="button"
                      className={styles.softBtn}
                      onClick={() => loadExperimentIntoStudio(exp)}
                    >
                      <span>Load in Lab</span>
                    </button>
                    {exp.customer_id && (
                      <Link
                        href={`/customers?customerId=${encodeURIComponent(exp.customer_id)}&expId=${encodeURIComponent(exp.experiment_id)}`}
                        className={styles.softBtn}
                      >
                        <ShinyHeart size={13} />
                        <span>Serve Customer</span>
                      </Link>
                    )}
                    <button
                      type="button"
                      className={styles.softBtn}
                      aria-label={`Delete ${exp.experiment_title}`}
                      onClick={() =>
                        void deleteSalesExperimentEverywhere(exp.experiment_id).then((next) => setExperiments(next))
                      }
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      <SiteFooter isLanding={false} />
    </div>
  );
}
