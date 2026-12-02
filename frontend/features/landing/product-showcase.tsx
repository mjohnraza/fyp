import { useRef, useState, type KeyboardEvent } from "react";
import { motion, type Variants } from "framer-motion";
import { BriefcaseBusiness, Check, ClipboardList, Compass, FileText, Layers3, LayoutDashboard, MessageSquare, Search, Star } from "lucide-react";
import styles from "./showcase.module.css";
import { PreviewQuantity } from "./preview-quantity";

const signals = [
  { icon: MessageSquare, type: "Forum", title: "Intake lives in email", phase: "Before the handoff", note: "Project details arrive across separate threads. The account lead has to pull them together before work can start.", implication: "Give the buyer a single intake checklist before kickoff." },
  { icon: Star, type: "Product review", title: "Approvals are hard to track", phase: "After the handoff", note: "Teams can see when a file was uploaded, but still follow up manually to find out who approved it.", implication: "Build approval ownership and reminders into the offer." },
  { icon: BriefcaseBusiness, type: "Job posting", title: "Coordinators chase missing files", phase: "During the handoff", note: "The work includes tracking client assets and reminding people to send the right documents.", implication: "Remove recurring follow-up work from delivery." },
  { icon: FileText, type: "Industry report", title: "Repeated steps slow delivery", phase: "Across the workflow", note: "Standardizing routine onboarding work can make handoffs easier to measure and improve.", implication: "Start with one repeatable onboarding flow and measure turnaround." },
];

const tabs = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Buyer signals", icon: Search },
  { label: "Offer design", icon: Layers3 },
  { label: "Decision memo", icon: FileText },
];

const offers = [
  ["Lead magnet", "Client intake checklist", "Help buyers organize their kickoff materials."],
  ["Core offer", "Onboarding setup sprint", "Map one workflow and automate the first handoff."],
  ["Recurring support", "Workflow maintenance", "Review exceptions and improve the process over time."],
];

const memo = [
  ["Proceed with", "A small onboarding pilot for one agency."],
  ["Test first", "Whether a shared intake form saves the account lead time."],
  ["Pilot constraint", "Keep the work within 15 hours per week."],
];

const viewMotion: Variants = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.065 } },
};
const detailMotion: Variants = {
  hidden: { opacity: 0, y: 10 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.34, ease: "easeOut" } },
};

function Evidence({ reducedMotion }: { reducedMotion: boolean }) {
  const [selected, setSelected] = useState(0);
  const signal = signals[selected];

  return <div className={styles.evidenceLayout}>
    <motion.div className={styles.signalList} variants={detailMotion} aria-label="Sample evidence sources" role="group">
      {signals.map(({ icon: Icon, title, type }, index) => <button key={type} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>
        <span className={styles.signalIcon}><Icon size={16} aria-hidden="true" /></span>
        <span><strong>{title}</strong><small>{type}</small></span>
      </button>)}
    </motion.div>
    <motion.div className={styles.signalDetail} variants={detailMotion} aria-live="polite">
      <motion.div key={signal.type} initial={reducedMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.23 }}>
        <span className={styles.label}>{signal.phase}</span>
        <h4>{signal.title}</h4>
        <p>{signal.note}</p>
        <div className={styles.implication}><Compass size={17} aria-hidden="true" /><p>{signal.implication}</p></div>
      </motion.div>
    </motion.div>
  </div>;
}

function Overview({ onExplore }: { onExplore: () => void }) {
  return <>
    <div className={styles.metrics}>
      <motion.div variants={detailMotion}><span>Buyer signals</span><strong><PreviewQuantity value={signals.length} digits={2} /></strong><small>Across four source types</small></motion.div>
      <motion.div variants={detailMotion}><span>Offer options</span><strong><PreviewQuantity value={offers.length} digits={2} /></strong><small>From checklist to maintenance</small></motion.div>
      <motion.div className={styles.metricAccent} variants={detailMotion}><span>Suggested first test</span><strong>One pilot</strong><small>Validate the intake workflow</small></motion.div>
    </div>
    <div className={styles.overviewPanels}>
      <motion.div className={styles.surface} variants={detailMotion}>
        <h4>Where onboarding breaks</h4>
        <div className={styles.chain}>
          {["Collect intake details", "Chase missing files", "Confirm approvals"].map((step, index) =>
            <div key={step}><span>{["Before", "During", "After"][index]}</span><strong>{step}</strong></div>)}
        </div>
      </motion.div>
      <motion.div className={styles.surface} variants={detailMotion}>
        <h4>Source mix</h4>
        <ul className={styles.sourceMix}>
          {signals.map(({ icon: Icon, type }) => <li key={type}><Icon size={14} aria-hidden="true" />{type}<span>1</span></li>)}
        </ul>
        <button type="button" className={styles.textAction} onClick={onExplore}>Read the buyer signals</button>
      </motion.div>
    </div>
  </>;
}

export function ProductShowcase({ reducedMotion }: { reducedMotion: boolean }) {
  const [selected, setSelected] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const select = (index: number) => {
    setSelected(index);
    buttons.current[index]?.focus();
  };

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const directions: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    const offset = directions[event.key];
    if (offset === undefined && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    select(event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + offset + tabs.length) % tabs.length);
  }

  return <div className={styles.stage}>
    <div className={styles.shell}>
      <div className={styles.top}>
        <span><Compass size={18} aria-hidden="true" /> Opportunity Explorer</span>
        <span className={styles.sample}>Sample analysis</span>
      </div>
      <div className={styles.dashboard}>
        <div className={styles.tabs} role="tablist" aria-label="Example analysis views">
          {tabs.map(({label, icon: Icon}, index) => <button key={label} type="button" role="tab"
            id={`explorer-tab-${index}`} aria-selected={selected === index} aria-controls="explorer-panel"
            tabIndex={selected === index ? 0 : -1} ref={(element) => { buttons.current[index] = element; }}
            onClick={() => setSelected(index)} onKeyDown={(event) => navigate(event, index)}>
            {selected === index && <motion.span className={styles.tabSelection} aria-hidden="true"
              layoutId={reducedMotion ? undefined : "explorer-selection"}
              transition={{ type: "spring", stiffness: 410, damping: 35 }} />}
            <Icon size={16} aria-hidden="true" /><span>{label}</span>
          </button>)}
        </div>
        <div className={styles.panel} id="explorer-panel" role="tabpanel" aria-labelledby={`explorer-tab-${selected}`} tabIndex={0}>
          <div className={styles.panelHeading}>
            <div><span className={styles.label}>Workflow automation</span><h3>Client onboarding for small agencies</h3></div>
            <span className={styles.panelIcon}><ClipboardList size={20} aria-hidden="true" /></span>
          </div>
          <motion.div className={styles.view} key={selected} variants={viewMotion}
            initial={reducedMotion ? false : "hidden"} animate="shown">
            {selected === 0 && <Overview onExplore={() => select(1)} />}
            {selected === 1 && <Evidence reducedMotion={reducedMotion} />}
            {selected === 2 && <div className={styles.offers}>
              {offers.map(([label, title, summary]) => <motion.div className={styles.surface} key={label} variants={detailMotion}><span className={styles.label}>{label}</span><h4>{title}</h4><p>{summary}</p></motion.div>)}
            </div>}
            {selected === 3 && <div className={styles.memoPanel}>
              <motion.div className={styles.memoTitle} variants={detailMotion}><FileText size={20} aria-hidden="true" /><h4>Founder decision memo</h4></motion.div>
              <dl>{memo.map(([label, value]) => <motion.div variants={detailMotion} key={label}><dt><Check size={14} aria-hidden="true" />{label}</dt><dd>{value}</dd></motion.div>)}</dl>
            </div>}
          </motion.div>
        </div>
      </div>
    </div>
  </div>;
}

const capabilities = [
  { icon: Compass, title: "Founder fit", description: "Match opportunities to the skills, time, and budget you can commit.", items: ["Automation", "15 hours / week", "$500 budget"], kind: "tags" },
  { icon: Search, title: "Buyer evidence", description: "Compare recurring problems across reviews, forums, reports, and job postings.", items: ["Product review", "Forum discussion", "Job posting"], kind: "rows" },
  { icon: Layers3, title: "Obstacle chain", description: "Map where buyers get stuck before, during, and after a workflow.", items: ["Intake", "Handoff", "Approval"], kind: "chain" },
  { icon: ClipboardList, title: "Offer design", description: "Turn one recurring problem into an offer small enough to test.", items: ["Intake checklist", "Setup sprint", "Maintenance"], kind: "rows" },
  { icon: Check, title: "Founder checkpoint", description: "Review the proposed opportunity and trade-offs before drafting a decision memo.", items: ["Fit reviewed", "Assumptions listed", "Founder approval"], kind: "checks" },
  { icon: FileText, title: "Decision memo", description: "Record the buyer problem, the test you chose, and the constraints behind it.", items: ["Buyer problem", "Pilot scope", "Next action"], kind: "rows" },
];

export function Capabilities() {
  return <section id="capabilities" className={styles.capabilities} aria-labelledby="capabilities-title">
    <div className="shell">
      <header className={styles.sectionHeading} data-reveal-group>
        <h2 id="capabilities-title" data-reveal-item>What goes into a founder decision?</h2>
        <p data-reveal-item>See what Agentic OS produces at each stage, from your initial profile to the decision memo.</p>
      </header>
      <div className={styles.cards}>
        {capabilities.map(({ title, description, icon: Icon, items, kind }) => <article className={styles.card} key={title} data-feature-card>
          <div className={styles.cardVisual} data-kind={kind} aria-hidden="true">
            {items.map((item, index) => <span key={item} data-feature-detail>
              {kind === "checks" && <Check size={13} />}{kind === "chain" && <i />}{item}
              {kind === "rows" && <span className={styles.rowMark} data-tone={index} data-feature-meter />}
            </span>)}
          </div>
          <h3 data-feature-detail><span className={styles.cardIcon}><Icon size={17} aria-hidden="true" /></span>{title}</h3>
          <p data-feature-detail>{description}</p>
        </article>)}
      </div>
    </div>
  </section>;
}
