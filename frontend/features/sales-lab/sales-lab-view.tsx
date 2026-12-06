"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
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
import { resolveSavedFounderName } from "../authority/authority-store";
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

const CLEAN_STYLE_LABELS: Record<string, string> = {
  pain_mirror: "🎯 Problem First",
  founder_story: "🚀 Builder Note",
  social_proof: "📈 Real Results",
  curiosity_spark: "🔍 Quick Question",
  heart_service: "💖 Helpful Gift",
};

function createEmptyExperiment(): SalesExperimentRecord {
  return {
    experiment_id: "",
    experiment_title: "🎯 Workflow Help · WhatsApp Message",
    customer_id: "",
    customer_name: "",
    company: "",
    category: "WORKFLOW_AUTOMATION",
    target_channel: "whatsapp",
    emoji_preset: "pain_mirror",
    custom_emojis: "🎯 ⚡ 🛠️ 👉",
    active_variant: "A",
    hook_variant_a: "🎯 Quick question: still spending hours fixing manual syncs by hand?",
    hook_variant_b: "🛠️ Built a ready-to-use setup that fixes failed syncs automatically ⚡ — no messy upkeep.",
    full_sales_script:
      "Hey there! 🎯\n\nSaw how frustrating manual handoffs get when messy tasks start piling up ⚡.\n\nI put together a ready-to-run fix 🛠️ so your team saves hours every week without hiring extra help.\n\n👉 Want a quick 2-minute preview made for your workflow?",
    call_to_action: "👉 Reply 'YES' and I'll send the starter preview.",
    objection_handlers: {
      price: "🛠️ Start with the free 5-minute starter check first — only upgrade if it clearly pays for itself.",
      diy: "🎯 Your team can build it internally too; this kit just skips weeks of trial and error.",
      timing: "⚡ Takes zero downtime — test it alongside your current setup in 10 minutes.",
    },
    asset_positioning: "Ready-to-use product setup tailored to your customer's workflow.",
    channel_fit_note: "Keep line 1 personal and finish with an easy yes/no question.",
    recommended_tone: "Friendly & direct (< 90 words)",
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
  const [founderName, setFounderName] = useState("");

  const [draft, setDraft] = useState<SalesExperimentRecord>(createEmptyExperiment);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isAiPolishing, setIsAiPolishing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState<string>("");
  const [copied, setCopied] = useState(false);

  // Toggleable steps (keep UI clean and calm on load)
  const [openSteps, setOpenSteps] = useState({
    step1: true,
    step2: false,
    step3: false,
    step4: true,
  });
  const [showRepliesToggle, setShowRepliesToggle] = useState(false);
  const [showChannelsToggle, setShowChannelsToggle] = useState(false);
  const [showSavedToggle, setShowSavedToggle] = useState(false);
  const [channelMenuOpen, setChannelMenuOpen] = useState(false);

  function buildQuickLaunchUrl(channel: ChannelId, message: string): string {
    const encoded = encodeURIComponent(message);
    switch (channel) {
      case "whatsapp":
        return `https://wa.me/?text=${encoded}`;
      case "instagram":
        return "https://www.instagram.com/direct/inbox/";
      case "telegram":
        return `https://t.me/share/url?text=${encoded}`;
      case "gmail":
        return `https://mail.google.com/mail/?view=cm&fs=1&su=${encodeURIComponent(draft.experiment_title)}&body=${encoded}`;
      case "substack":
        return "https://substack.com/chat";
      case "reddit":
        return "https://www.reddit.com/message/compose/";
      case "linkedin":
        return "https://www.linkedin.com/messaging/";
    }
  }

  function goToStep(stepNum: 1 | 2 | 3 | 4) {
    setOpenSteps({
      step1: stepNum === 1,
      step2: stepNum === 2,
      step3: stepNum === 3,
      step4: true,
    });
  }

  function toggleStep(stepKey: keyof typeof openSteps) {
    setOpenSteps((prev) => ({ ...prev, [stepKey]: !prev[stepKey] }));
  }

  useEffect(() => {
    setIntegrations(loadLocalIntegrations());
    setExperiments(loadLocalSalesExperiments());
    void (async () => {
      const [custs, ints, exps, savedFounderName] = await Promise.all([
        fetchAllCustomers(),
        fetchAllIntegrations(),
        fetchSalesExperiments(),
        resolveSavedFounderName(),
      ]);
      if (savedFounderName) setFounderName(savedFounderName);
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
    setNotice(`Lead emoji updated to ${emoji}.`);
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

  async function handleGenerateMessage() {
    setIsGenerating(true);
    setNotice("");
    try {
      const generated = await generateSalesScriptDraft({
        founder_name: founderName || "Founder",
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
      setOpenSteps((prev) => ({ ...prev, step4: true }));
      setNotice("Fresh message generated! Pick Opening A or B, tweak any line, or send to a customer.");
    } catch {
      setNotice("Could not reach generator right now — edit directly or try again in a moment.");
    } finally {
      setIsGenerating(false);
    }
  }

  async function handlePolishWithPuterAi() {
    if (!window.puter?.ai?.chat) {
      setNotice("Live AI polish is not active in this browser session — edit the message directly below.");
      return;
    }
    setIsAiPolishing(true);
    setNotice("");
    try {
      const chName = CHANNELS_META.find((m) => m.id === draft.target_channel)?.name ?? draft.target_channel;
      const prompt = [
        `Rewrite this ${chName} outreach message in warm, plain everyday language using emojis: ${draft.custom_emojis}.`,
        `Reader: ${draft.customer_name || "Customer"} (${draft.company || "Team"}).`,
        `Problem: ${painPoint || "Manual repetitive busywork"}. Offer: ${solutionOffer || draft.asset_positioning}.`,
        `Keep it under 110 words, friendly, zero hype.`,
        `\nDraft:\n${draft.full_sales_script}`,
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
        setNotice("Message polished with AI.");
      }
    } catch {
      setNotice("AI polish failed — kept your current draft.");
    } finally {
      setIsAiPolishing(false);
    }
  }

  async function handleSaveExperiment() {
    setIsSaving(true);
    try {
      const saved = await saveSalesExperimentEverywhere({
        experiment_id: draft.experiment_id || undefined,
        experiment_title: draft.experiment_title || `${draft.custom_emojis.split(" ")[0] || "🎯"} Sales Message`,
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
      setNotice("Saved message draft!");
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
      founderName: founderName || "Founder",
      bio: "Sales Page Lab Message",
      skillsText,
      status: "COMPLETED",
      summary: `${draft.hook_variant_a}\n\n${draft.full_sales_script}`,
      llmReply: `### ${draft.experiment_title}\n\n${draft.full_sales_script}\n\n**Next step:** ${draft.call_to_action}`,
      llmModel: "Sales Page Lab",
      notes: draft.asset_positioning,
      loadedTools: ["generate_sales_script"],
    });
    setNotice("Saved to 🎁 Vault!");
  }

  async function handleConnectToServeCustomer() {
    const savedExp = await handleSaveExperiment();
    let targetCustId = selectedCustomerId;

    if (selectedCustomerId) {
      const existing = customers.find((c) => c.customer_id === selectedCustomerId);
      if (existing) {
        const summaryLine = `Linked ${savedExp.target_channel} message: "${savedExp.experiment_title}"`;
        const updatedCust = await syncCustomerToServer({
          ...existing,
          solution_offer: solutionOffer || existing.solution_offer || savedExp.asset_positioning,
          status: existing.status === "Discovery" ? "Serving Asset" : existing.status,
          notes: summaryLine,
        });
        setCustomers((prev) => prev.map((c) => (c.customer_id === updatedCust.customer_id ? updatedCust : c)));
        targetCustId = updatedCust.customer_id;
      }
    } else {
      const createdCust = await syncCustomerToServer({
        customer_id: `cust-${Date.now()}`,
        customer_name: draft.customer_name.trim() || "Target Customer",
        company: draft.company.trim(),
        role: "",
        contact: "",
        category: draft.category,
        pain_point: painPoint.trim() || "Spending too much time on manual tasks",
        symptoms: symptoms.trim(),
        root_cause: rootCause.trim(),
        solution_offer: solutionOffer.trim() || savedExp.asset_positioning,
        status: "Serving Asset",
        notes: `Linked ${savedExp.target_channel} message: "${savedExp.experiment_title}"`,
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
      `Customer: ${draft.customer_name || "Customer"}${draft.company ? ` (${draft.company})` : ""}`,
      `Channel: ${draft.target_channel} | Emojis: ${draft.custom_emojis}`,
      ``,
      draft.full_sales_script,
      ``,
      draft.call_to_action,
    ].join("\n");

    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(draft.customer_name || "sales-message").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const enabledChannelsCount = integrations.filter((i) => i.enabled).length;
  const activeChannelName = CHANNELS_META.find((m) => m.id === draft.target_channel)?.name ?? "WhatsApp";

  return (
    <div className={styles.page}>
      <a href="#main" className="skip-link">
        Skip to Sales Page Lab
      </a>
      <SiteHeader isLanding={false} />

      <main id="main" className={styles.shell}>
        <header className={styles.header}>
          <div className={styles.headerTop}>
            <div>
              <span className={styles.kicker}>
                <span aria-hidden="true">🎯</span> Sales Page Lab
              </span>
              <h1>Write Your Sales Message 🎯</h1>
              <p>
                Pick who you&apos;re helping, choose the channel &amp; emojis, write a friendly message, and send it
                straight to <strong>Serve Your Customers</strong>.
              </p>
            </div>
            <div className={styles.stats}>
              <div className={styles.statPill}>
                <small>Saved</small>
                <strong>{experiments.length}</strong>
              </div>
              <div className={styles.statPill}>
                <small>Customers</small>
                <strong>{customers.length}</strong>
              </div>
              <div className={styles.statPill}>
                <small>Channels ON</small>
                <strong>{enabledChannelsCount} / {CHANNELS_META.length}</strong>
              </div>
            </div>
          </div>

          <div className={styles.stepBar} aria-label="Sequential connected steps">
            <button
              type="button"
              className={`${styles.stepToggleBtn} ${openSteps.step1 ? styles.stepToggleBtnOpen : ""}`}
              onClick={() => goToStep(1)}
            >
              <span className={styles.stepNum}>1</span>
              <span className={styles.stepText}>
                <strong>Who &amp; Channel</strong>
                <small>{draft.customer_name || "Choose buyer"} · {activeChannelName}</small>
              </span>
              <span className={`${styles.toggleArrowBadge} ${openSteps.step1 ? styles.toggleArrowBadgeOpen : ""}`}>
                <ChevronRight size={14} aria-hidden="true" />
              </span>
            </button>

            <span className={styles.stepFlowArrow} aria-hidden="true">
              <ArrowRight size={14} />
            </span>

            <button
              type="button"
              className={`${styles.stepToggleBtn} ${openSteps.step2 ? styles.stepToggleBtnOpen : ""}`}
              onClick={() => goToStep(2)}
            >
              <span className={styles.stepNum}>2</span>
              <span className={styles.stepText}>
                <strong>Diagnose Pain</strong>
                <small>{painPoint ? painPoint.slice(0, 22) : `For ${draft.customer_name || "buyer"}`}</small>
              </span>
              <span className={`${styles.toggleArrowBadge} ${openSteps.step2 ? styles.toggleArrowBadgeOpen : ""}`}>
                <ChevronRight size={14} aria-hidden="true" />
              </span>
            </button>

            <span className={styles.stepFlowArrow} aria-hidden="true">
              <ArrowRight size={14} />
            </span>

            <button
              type="button"
              className={`${styles.stepToggleBtn} ${openSteps.step3 ? styles.stepToggleBtnOpen : ""}`}
              onClick={() => goToStep(3)}
            >
              <span className={styles.stepNum}>3</span>
              <span className={styles.stepText}>
                <strong>Style &amp; Emojis</strong>
                <small>{draft.custom_emojis} · {activeChannelName}</small>
              </span>
              <span className={`${styles.toggleArrowBadge} ${openSteps.step3 ? styles.toggleArrowBadgeOpen : ""}`}>
                <ChevronRight size={14} aria-hidden="true" />
              </span>
            </button>

            <span className={styles.stepFlowArrow} aria-hidden="true">
              <ArrowRight size={14} />
            </span>

            <button
              type="button"
              className={`${styles.stepToggleBtn} ${openSteps.step4 ? styles.stepToggleBtnOpen : ""}`}
              onClick={() => goToStep(4)}
            >
              <span className={styles.stepNum}>4</span>
              <span className={styles.stepText}>
                <strong>Message &amp; Send</strong>
                <small>Built from Steps 1→3</small>
              </span>
              <span className={`${styles.toggleArrowBadge} ${openSteps.step4 ? styles.toggleArrowBadgeOpen : ""}`}>
                <ChevronRight size={14} aria-hidden="true" />
              </span>
            </button>
          </div>
        </header>

        <section className={styles.studioGrid}>
          {/* Left Column: Steps 1, 2, 3 Toggle Cards */}
          <div className={styles.stackCol}>
            {/* Step 1: Who & Channel */}
            <div className={styles.stepCard}>
              <button
                type="button"
                className={styles.stepCardHeader}
                aria-expanded={openSteps.step1}
                onClick={() => toggleStep("step1")}
              >
                <span className={styles.stepCardLeft}>
                  <span className={styles.stepNum}>1</span>
                  <span className={styles.stepCardTitle}>
                    <strong>Who are you reaching out to?</strong>
                    <span>Select a customer and their messaging channel</span>
                  </span>
                </span>
                <span className={styles.stepCardRight}>
                  <span className={styles.stepSummaryPill}>{activeChannelName}</span>
                  <span className={`${styles.toggleArrowBadge} ${openSteps.step1 ? styles.toggleArrowBadgeOpen : ""}`}>
                    <ChevronRight size={14} aria-hidden="true" />
                  </span>
                </span>
              </button>

              {openSteps.step1 && (
                <div className={styles.stepBody}>
                  <div className={styles.field}>
                    <label htmlFor="sales-customer-select">Customer Profile</label>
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
                      <option value="">New / Custom buyer</option>
                      {customers.map((c) => (
                        <option key={c.customer_id} value={c.customer_id}>
                          {c.customer_name}{c.company ? ` — ${c.company}` : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className={styles.fieldRow}>
                    <div className={styles.field}>
                      <label htmlFor="sales-buyer-name">Buyer Name</label>
                      <input
                        id="sales-buyer-name"
                        className={styles.input}
                        value={draft.customer_name}
                        onChange={(e) => setDraft({ ...draft, customer_name: e.target.value })}
                        placeholder="e.g. Ayesha"
                      />
                    </div>
                    <div className={styles.field}>
                      <label htmlFor="sales-company">Company</label>
                      <input
                        id="sales-company"
                        className={styles.input}
                        value={draft.company}
                        onChange={(e) => setDraft({ ...draft, company: e.target.value })}
                        placeholder="e.g. CareFlow"
                      />
                    </div>
                  </div>

                  <div className={styles.field}>
                    <label>Channel</label>
                    <div className={styles.channelGrid}>
                      {CHANNELS_META.map((ch) => {
                        const isOn = Boolean(integrations.find((i) => i.channel === ch.id)?.enabled);
                        const isSelected = draft.target_channel === ch.id;
                        return (
                          <button
                            key={ch.id}
                            type="button"
                            className={`${styles.channelBtn} ${isSelected ? styles.channelBtnActive : ""}`}
                            onClick={() => setDraft({ ...draft, target_channel: ch.id })}
                          >
                            <ChannelSymbol channel={ch.id} size={15} />
                            <span>{ch.name}</span>
                            <span className={isOn ? styles.dotOn : styles.dotOff} />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className={styles.actionsRow} style={{ justifyContent: "flex-end" }}>
                    <button type="button" className={styles.primaryBtn} onClick={() => goToStep(2)}>
                      <span>Next: Step 2 (Diagnose Pain)</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Step 2: Buyer Problem & Offer */}
            <div className={styles.stepCard}>
              <button
                type="button"
                className={styles.stepCardHeader}
                aria-expanded={openSteps.step2}
                onClick={() => toggleStep("step2")}
              >
                <span className={styles.stepCardLeft}>
                  <span className={styles.stepNum}>2</span>
                  <span className={styles.stepCardTitle}>
                    <strong>Problem &amp; What You Offer</strong>
                    <span>Optional context to personalize your script</span>
                  </span>
                </span>
                <span className={styles.stepCardRight}>
                  <span className={styles.stepSummaryPill}>
                    {painPoint ? "Added" : "Optional"}
                  </span>
                  <span className={`${styles.toggleArrowBadge} ${openSteps.step2 ? styles.toggleArrowBadgeOpen : ""}`}>
                    <ChevronRight size={14} aria-hidden="true" />
                  </span>
                </span>
              </button>

              {openSteps.step2 && (
                <div className={styles.stepBody}>
                  <div className={styles.field}>
                    <label htmlFor="sales-pain">Main Problem They Face</label>
                    <textarea
                      id="sales-pain"
                      className={styles.textarea}
                      value={painPoint}
                      onChange={(e) => setPainPoint(e.target.value)}
                      placeholder="What slows them down every week?"
                    />
                  </div>
                  <div className={styles.fieldRow}>
                    <div className={styles.field}>
                      <label htmlFor="sales-symptoms">Daily Frustrations</label>
                      <input
                        id="sales-symptoms"
                        className={styles.input}
                        value={symptoms}
                        onChange={(e) => setSymptoms(e.target.value)}
                        placeholder="Manual spreadsheets, late follow-ups..."
                      />
                    </div>
                    <div className={styles.field}>
                      <label htmlFor="sales-root">Why It Happens</label>
                      <input
                        id="sales-root"
                        className={styles.input}
                        value={rootCause}
                        onChange={(e) => setRootCause(e.target.value)}
                        placeholder="No automated alerts or sync check..."
                      />
                    </div>
                  </div>
                  <div className={styles.fieldRow}>
                    <div className={styles.field}>
                      <label htmlFor="sales-offer">Your Solution</label>
                      <input
                        id="sales-offer"
                        className={styles.input}
                        value={solutionOffer}
                        onChange={(e) => setSolutionOffer(e.target.value)}
                        placeholder="Automated sync setup kit"
                      />
                    </div>
                    <div className={styles.field}>
                      <label htmlFor="sales-skills">Your Skills</label>
                      <input
                        id="sales-skills"
                        className={styles.input}
                        value={skillsText}
                        onChange={(e) => setSkillsText(e.target.value)}
                        placeholder="e.g. teaching, design, spreadsheets, or Python"
                      />
                    </div>
                  </div>
                  <div className={styles.actionsRow} style={{ justifyContent: "space-between" }}>
                    <button type="button" className={styles.softBtn} onClick={() => goToStep(1)}>
                      <ArrowLeft size={14} aria-hidden="true" />
                      <span>Back to Step 1</span>
                    </button>
                    <button type="button" className={styles.primaryBtn} onClick={() => goToStep(3)}>
                      <span>Next: Step 3 (Tone &amp; Emojis)</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Step 3: Style & Emojis */}
            <div className={styles.stepCard}>
              <button
                type="button"
                className={styles.stepCardHeader}
                aria-expanded={openSteps.step3}
                onClick={() => toggleStep("step3")}
              >
                <span className={styles.stepCardLeft}>
                  <span className={styles.stepNum}>3</span>
                  <span className={styles.stepCardTitle}>
                    <strong>Tone &amp; Emojis</strong>
                    <span>Pick a style and tap any emoji to use it</span>
                  </span>
                </span>
                <span className={styles.stepCardRight}>
                  <span className={styles.stepSummaryPill}>{draft.custom_emojis}</span>
                  <span className={`${styles.toggleArrowBadge} ${openSteps.step3 ? styles.toggleArrowBadgeOpen : ""}`}>
                    <ChevronRight size={14} aria-hidden="true" />
                  </span>
                </span>
              </button>

              {openSteps.step3 && (
                <div className={styles.stepBody}>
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
                          <strong>{CLEAN_STYLE_LABELS[preset.key] ?? preset.label}</strong>
                          <small>{preset.emojis}</small>
                        </button>
                      );
                    })}
                  </div>

                  <div className={styles.field}>
                    <label>Tap an Emoji ({draft.custom_emojis})</label>
                    <div className={styles.emojiPalette}>
                      {CLICKABLE_SALES_EMOJIS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          className={styles.emojiChip}
                          onClick={() => appendEmojiToExperiment(em)}
                          title={`Use ${em}`}
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className={styles.actionsRow} style={{ justifyContent: "space-between" }}>
                    <button type="button" className={styles.softBtn} onClick={() => goToStep(2)}>
                      <ArrowLeft size={14} aria-hidden="true" />
                      <span>Back to Step 2</span>
                    </button>
                    <button
                      type="button"
                      className={styles.primaryBtn}
                      onClick={() => void handleGenerateMessage()}
                      disabled={isGenerating}
                    >
                      <span>{isGenerating ? "Writing..." : "Generate Message & Continue"}</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className={styles.actionsRow}>
              <button
                type="button"
                className={styles.primaryBtn}
                onClick={() => void handleGenerateMessage()}
                disabled={isGenerating}
              >
                <Wand2 size={15} aria-hidden="true" />
                <span>{isGenerating ? "Writing..." : "Generate Message ✨"}</span>
              </button>
              <button
                type="button"
                className={styles.softBtn}
                onClick={() => void handlePolishWithPuterAi()}
                disabled={isAiPolishing}
              >
                <Sparkles size={14} aria-hidden="true" />
                <span>{isAiPolishing ? "Polishing..." : "AI Polish"}</span>
              </button>
            </div>
          </div>

          {/* Right Column: Step 4 Message & Send */}
          <div className={styles.stepCard}>
            <button
              type="button"
              className={styles.stepCardHeader}
              aria-expanded={openSteps.step4}
              onClick={() => toggleStep("step4")}
            >
              <span className={styles.stepCardLeft}>
                <span className={styles.stepNum}>4</span>
                <span className={styles.stepCardTitle}>
                  <strong>Your Message &amp; Send</strong>
                  <span>Choose opening line, edit copy, and send</span>
                </span>
              </span>
              <span className={styles.stepCardRight}>
                <span className={styles.stepSummaryPill}>Option {draft.active_variant}</span>
                <span className={`${styles.toggleArrowBadge} ${openSteps.step4 ? styles.toggleArrowBadgeOpen : ""}`}>
                  <ChevronRight size={14} aria-hidden="true" />
                </span>
              </span>
            </button>

            {openSteps.step4 && (
              <div className={styles.stepBody}>
                {notice && <div className={styles.notice}>{notice}</div>}

                <div className={styles.fieldRow}>
                  <div className={styles.field}>
                    <label htmlFor="sales-exp-title">Title</label>
                    <input
                      id="sales-exp-title"
                      className={styles.input}
                      value={draft.experiment_title}
                      onChange={(e) => setDraft({ ...draft, experiment_title: e.target.value })}
                    />
                  </div>
                  <div className={styles.field} style={{ alignContent: "end" }}>
                    <div className={styles.actionsRow} style={{ justifyContent: "flex-end" }}>
                      <button type="button" className={styles.softBtn} onClick={() => void copyScript()}>
                        {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                        <span>{copied ? "Copied" : "Copy"}</span>
                      </button>
                      <button type="button" className={styles.softBtn} onClick={downloadScriptMarkdown}>
                        <Download size={14} aria-hidden="true" />
                        <span>Save .md</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className={styles.field}>
                  <label>Opening Line (Pick A or B)</label>
                  <div className={styles.hookToggleRow}>
                    <button
                      type="button"
                      className={`${styles.variantCard} ${draft.active_variant === "A" ? styles.variantCardActive : ""}`}
                      onClick={() => switchVariant("A")}
                    >
                      <span className={styles.variantTag}>Option A · Problem Focus {draft.active_variant === "A" ? "✓" : ""}</span>
                      <p>{draft.hook_variant_a}</p>
                    </button>
                    <button
                      type="button"
                      className={`${styles.variantCard} ${draft.active_variant === "B" ? styles.variantCardActive : ""}`}
                      onClick={() => switchVariant("B")}
                    >
                      <span className={styles.variantTag}>Option B · Solution Focus {draft.active_variant === "B" ? "✓" : ""}</span>
                      <p>{draft.hook_variant_b}</p>
                    </button>
                  </div>
                </div>

                <div className={styles.field}>
                  <label htmlFor="sales-script-editor">Message</label>
                  <textarea
                    id="sales-script-editor"
                    className={`${styles.textarea} ${styles.scriptEditor}`}
                    value={draft.full_sales_script}
                    onChange={(e) => setDraft({ ...draft, full_sales_script: e.target.value })}
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="sales-cta">Closing Question</label>
                  <input
                    id="sales-cta"
                    className={styles.input}
                    value={draft.call_to_action}
                    onChange={(e) => setDraft({ ...draft, call_to_action: e.target.value })}
                  />
                </div>

                {/* Collapsible Reply Ideas */}
                <div className={styles.subToggleBox}>
                  <button
                    type="button"
                    className={styles.subToggleBtn}
                    onClick={() => setShowRepliesToggle((v) => !v)}
                    aria-expanded={showRepliesToggle}
                  >
                    <span>💬 Quick Reply Ideas (If they hesitate)</span>
                    <span className={`${styles.toggleArrowBadge} ${showRepliesToggle ? styles.toggleArrowBadgeOpen : ""}`}>
                      <ChevronRight size={14} aria-hidden="true" />
                    </span>
                  </button>
                  {showRepliesToggle && (
                    <div className={styles.subToggleBody}>
                      <div className={styles.objectionsGrid}>
                        <div className={styles.objectionBox}>
                          <strong>Price</strong>
                          <p>{draft.objection_handlers.price || "Offer the free check first."}</p>
                        </div>
                        <div className={styles.objectionBox}>
                          <strong>DIY</strong>
                          <p>{draft.objection_handlers.diy || "Share the starter guide upfront."}</p>
                        </div>
                        <div className={styles.objectionBox}>
                          <strong>Busy right now</strong>
                          <p>{draft.objection_handlers.timing || "Takes 10 minutes with zero disruption."}</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Collapsible Channels Toggle */}
                <div className={styles.subToggleBox}>
                  <button
                    type="button"
                    className={styles.subToggleBtn}
                    onClick={() => setShowChannelsToggle((v) => !v)}
                    aria-expanded={showChannelsToggle}
                  >
                    <span>🔌 Turn Outreach Channels ON / OFF ({enabledChannelsCount} / {CHANNELS_META.length})</span>
                    <span className={`${styles.toggleArrowBadge} ${showChannelsToggle ? styles.toggleArrowBadgeOpen : ""}`}>
                      <ChevronRight size={14} aria-hidden="true" />
                    </span>
                  </button>
                  {showChannelsToggle && (
                    <div className={styles.subToggleBody}>
                      <div className={styles.channelGrid}>
                        {CHANNELS_META.map((ch) => {
                          const isOn = Boolean(integrations.find((i) => i.channel === ch.id)?.enabled);
                          return (
                            <button
                              key={ch.id}
                              type="button"
                              className={`${styles.channelBtn} ${isOn ? styles.channelBtnActive : ""}`}
                              onClick={() => void toggleIntegrationInline(ch.id)}
                            >
                              <ChannelSymbol channel={ch.id} size={14} />
                              <span>{ch.name}</span>
                              <strong>{isOn ? "ON" : "OFF"}</strong>
                            </button>
                          );
                        })}
                        <Link href="/integrations" className={styles.softBtn}>
                          <PlugZap size={13} aria-hidden="true" />
                          <span>All Settings</span>
                        </Link>
                      </div>
                    </div>
                  )}
                </div>

                <div className={styles.actionsRow} style={{ paddingTop: 4 }}>
                  <button
                    type="button"
                    className={styles.primaryBtn}
                    onClick={() => void handleConnectToServeCustomer()}
                    disabled={isSaving}
                  >
                    <HeartHandshake size={15} aria-hidden="true" />
                    <span>{isSaving ? "Saving..." : "Send to Customer"}</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                  <div className={styles.channelPickerWrap}>
                    <button
                      type="button"
                      className={styles.softBtn}
                      aria-expanded={channelMenuOpen}
                      onClick={() => setChannelMenuOpen((v) => !v)}
                    >
                      <ChannelSymbol channel={draft.target_channel} size={15} />
                      <span>Send via Channel</span>
                      <ChevronDown size={14} aria-hidden="true" />
                    </button>
                    {channelMenuOpen && (
                      <div className={styles.channelDropdownMenu} role="menu" aria-label="Choose outreach channel">
                        {CHANNELS_META.map((ch) => {
                          const isOn = Boolean(integrations.find((i) => i.channel === ch.id)?.enabled);
                          const msgBody = `${draft.full_sales_script}${draft.call_to_action ? `\n\n${draft.call_to_action}` : ""}`;
                          return (
                            <a
                              key={ch.id}
                              role="menuitem"
                              href={buildQuickLaunchUrl(ch.id, msgBody)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={styles.channelDropdownItem}
                              onClick={() => {
                                setDraft((prev) => ({ ...prev, target_channel: ch.id }));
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
                    className={styles.softBtn}
                    onClick={() => void handleSaveExperiment()}
                    disabled={isSaving}
                  >
                    <span>Save Draft</span>
                  </button>
                  <button type="button" className={styles.softBtn} onClick={handleSaveToVault}>
                    <span aria-hidden="true">🎁</span>
                    <span>Save to Vault</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className={styles.savedSection}>
          <div className={styles.stepCard}>
            <button
              type="button"
              className={styles.stepCardHeader}
              aria-expanded={showSavedToggle}
              onClick={() => setShowSavedToggle((v) => !v)}
            >
              <span className={styles.stepCardLeft}>
                <span aria-hidden="true">📚</span>
                <span className={styles.stepCardTitle}>
                  <strong>Saved Messages ({experiments.length})</strong>
                  <span>Toggle to browse or reload any saved draft</span>
                </span>
              </span>
              <span className={styles.stepCardRight}>
                <span>{showSavedToggle ? "Hide" : "Show"}</span>
                <span className={`${styles.toggleArrowBadge} ${showSavedToggle ? styles.toggleArrowBadgeOpen : ""}`}>
                  <ChevronRight size={14} aria-hidden="true" />
                </span>
              </span>
            </button>

            {showSavedToggle && (
              <div className={styles.stepBody}>
                {experiments.length === 0 ? (
                  <p style={{ margin: 0, fontSize: "0.88rem" }}>
                    No saved messages yet. Click <strong>Save Draft</strong> above to keep one here.
                  </p>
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
                        </div>
                        <p className={styles.savedExcerpt}>{exp.full_sales_script}</p>
                        <div className={styles.actionsRow}>
                          <button
                            type="button"
                            className={styles.softBtn}
                            onClick={() => {
                              loadExperimentIntoStudio(exp);
                              setOpenSteps((p) => ({ ...p, step4: true }));
                            }}
                          >
                            <span>Open</span>
                          </button>
                          {exp.customer_id && (
                            <Link
                              href={`/customers?customerId=${encodeURIComponent(exp.customer_id)}&expId=${encodeURIComponent(exp.experiment_id)}`}
                              className={styles.softBtn}
                            >
                              <ShinyHeart size={13} />
                              <span>Customer</span>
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
              </div>
            )}
          </div>
        </section>
      </main>

      <SiteFooter isLanding={false} />
    </div>
  );
}
