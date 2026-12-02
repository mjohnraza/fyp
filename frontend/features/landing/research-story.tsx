import Link from "next/link";
import { BriefcaseBusiness, Check, ClipboardList, Clock3, FileText, GitMerge, MessageSquare, Search, Star, Wallet } from "lucide-react";
import styles from "./research-story.module.css";
import { PreviewQuantity } from "./preview-quantity";

const sourceTypes = [
  { name: "Forums", icon: MessageSquare },
  { name: "Product reviews", icon: Star },
  { name: "Job postings", icon: BriefcaseBusiness },
  { name: "Industry reports", icon: FileText },
];

export function EvidenceSources() {
  return <section className={styles.sourceStrip} aria-labelledby="source-strip-title">
    <div className={`shell ${styles.sourceInner}`}>
      <div data-reveal="left">
        <h2 id="source-strip-title">Where the evidence comes from</h2>
        <p>The sample research library draws on four types of sources.</p>
      </div>
      <ul data-reveal-group className={styles.sourceList}>
        {sourceTypes.map(({ name, icon: Icon }) => <li key={name} data-reveal-item><Icon size={20} aria-hidden="true" />{name}</li>)}
      </ul>
    </div>
  </section>;
}

const evidence = [
  { type: "Forum discussion", finding: "Account leads gather intake details from separate email threads.", icon: MessageSquare },
  { type: "Job posting", finding: "Coordinators spend time chasing missing client assets.", icon: BriefcaseBusiness },
  { type: "Product review", finding: "Teams follow up manually to confirm who approved a file.", icon: Star },
];

const scope = [
  { label: "Workload", value: 15, suffix: " hours / week", icon: Clock3 },
  { label: "Available budget", value: 500, prefix: "$", icon: Wallet },
  { label: "Pilot scope", value: "One agency, one workflow", icon: ClipboardList },
];

export function ResearchStory() {
  return <section id="research-example" className={styles.story} aria-labelledby="research-title">
    <div className="shell">
      <header className={styles.heading} data-reveal-group>
        <h2 id="research-title" data-reveal-item>Follow a sample opportunity</h2>
        <p data-reveal-item>See how scattered buyer problems become a test you can run with one client.</p>
      </header>
      <div className={styles.scene} data-scroll-chapter>
        <div className={styles.copy} data-reveal-group>
          <span className={styles.topic} data-reveal-item><Search size={16} aria-hidden="true" /> Evidence check</span>
          <h3 data-reveal-item>Look for the same problem across sources</h3>
          <p data-reveal-item>For small agencies, intake, missing assets, and approvals point to the same bottleneck. Each step depends on someone following up by hand.</p>
          <a className="button button-outline" href="#evidence" data-reveal-item>Open the product example</a>
        </div>
        <div className={styles.art} data-reveal="right">
          <div className={styles.document} data-scene data-scroll-visual>
            <header data-scene-item><span className={styles.documentIcon}><GitMerge size={19} aria-hidden="true" /></span><h4>Agency onboarding</h4></header>
            <ul className={styles.findings}>
              {evidence.map(({ type, finding, icon: Icon }) => <li key={type} data-scene-item>
                <Icon size={17} aria-hidden="true" /><div><strong>{type}</strong><p>{finding}</p></div>
              </li>)}
            </ul>
            <div className={styles.insight} data-scene-item><strong>Recurring issue</strong><p>Manual follow-up slows the handoff.</p></div>
          </div>
        </div>
      </div>
      <div className={`${styles.scene} ${styles.reversed}`} data-scroll-chapter>
        <div className={styles.copy} data-reveal-group>
          <span className={styles.topic} data-reveal-item><ClipboardList size={16} aria-hidden="true" /> Pilot design</span>
          <h3 data-reveal-item>Choose a test that fits your week</h3>
          <p data-reveal-item>Start with a shared intake form for one agency. Compare how much follow-up the account lead does before and after the pilot.</p>
          <a className="button button-outline" href="#decision" data-reveal-item>See the decision memo</a>
        </div>
        <div className={`${styles.art} ${styles.pilotArt}`} data-reveal="left">
          <div className={styles.document} data-scene data-scroll-visual>
            <header data-scene-item><span className={styles.documentIcon}><ClipboardList size={19} aria-hidden="true" /></span><h4>Sample pilot brief</h4></header>
            <dl className={styles.scope}>
              {scope.map(({ label, value, prefix, suffix, icon: Icon }) => <div key={label} data-scene-item>
                <dt><Icon size={16} aria-hidden="true" />{label}</dt>
                <dd>{typeof value === "number" ? <PreviewQuantity value={value} prefix={prefix} suffix={suffix} /> : value}</dd>
              </div>)}
            </dl>
            <div className={styles.insight} data-scene-item><strong>Measure</strong><p>Manual follow-ups per new client.</p></div>
          </div>
        </div>
      </div>
    </div>
  </section>;
}

const inputs = ["A short bio and your strongest skills", "One market category to explore", "Your available time, budget, and timeline"];
const outputs = ["A buyer problem with supporting evidence", "Offer options and a founder checkpoint", "A decision memo after you approve the checkpoint"];

export function RunGuide() {
  return <section id="run-guide" className={styles.guide} aria-labelledby="run-guide-title">
    <div className="shell">
      <header className={styles.heading} data-reveal-group>
        <h2 id="run-guide-title" data-reveal-item>Your first analysis</h2>
        <p data-reveal-item>Gather the inputs below before opening the founder workspace.</p>
      </header>
      <div className={styles.guideGrid}>
        {[
          { title: "What to bring", icon: BriefcaseBusiness, items: inputs },
          { title: "What you get", icon: FileText, items: outputs },
        ].map(({ title, icon: Icon, items }, index) => <article className={styles.guideCard} key={title} data-reveal={index === 0 ? "left" : "right"}>
          <div data-scene>
            <h3 data-scene-item><span className={styles.documentIcon}><Icon size={19} aria-hidden="true" /></span>{title}</h3>
            <ul>{items.map((item) => <li key={item} data-scene-item><Check size={17} aria-hidden="true" />{item}</li>)}</ul>
          </div>
        </article>)}
      </div>
      <div className={styles.guideActions} data-reveal><Link className="button button-primary" href="/app">Start an analysis</Link></div>
    </div>
  </section>;
}
