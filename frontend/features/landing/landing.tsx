"use client";

import Link from "next/link";
import { SiteFooter, SiteHeader } from "../../components/site-shell";
import { RecallDeck } from "../learning/recall-deck";
import { Capabilities, ProductShowcase } from "./product-showcase";
import { EvidenceSources, ResearchStory, RunGuide } from "./research-story";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { animateLandingScroll } from "./scroll-motion";
import { Check, ChevronDown, CircleHelp, Compass, FileText, Layers3, Search } from "lucide-react";

const steps = [
  {
    icon: Layers3, label: "Founder fit", title: "Start with what you can build.",
    text: "Enter your experience, skills, and constraints. The pipeline groups related capabilities and shows where they fit together.",
    panel: "Founder profile", sample: "Automation engineer",
    rows: [["Skills", "Python, FastAPI, n8n"], ["Capacity", "15 hours per week"], ["Starting budget", "$500"]],
  },
  {
    icon: Search, label: "Buyer evidence", title: "Find the problem buyers keep running into.",
    text: "Compare signals from forums, reviews, job postings, and industry reports. See where the buyer gets stuck during a workflow.",
    panel: "Buyer obstacle chain", sample: "Agency onboarding",
    rows: [["Before", "Intake details arrive in separate threads"], ["During", "Missing files delay the handoff"], ["After", "Approvals need manual follow-up"]],
  },
  {
    icon: FileText, label: "Offer design", title: "Turn the research into an offer.",
    text: "Define an outcome you can deliver. Use the offer diagnosis and your constraints to choose a small test.",
    panel: "Sample product suite", sample: "Client onboarding kit",
    rows: [["Lead magnet", "Intake checklist"], ["Core offer", "Onboarding setup sprint"], ["Recurring support", "Workflow maintenance"]],
  },
];

const enter = {
  from: { opacity: 0.6, y: 14 },
  to: { opacity: 1, y: 0 },
};

const questions = [
  ["Can I explore an example without signing in?", "Yes. The Opportunity Explorer on this page is public. Sign in to the founder workspace to run your own analysis."],
  ["Where does the evidence come from?", "The current pipeline retrieves from a seeded corpus spanning forums, product reviews, job postings, and industry reports. Coverage varies by category."],
  ["When do I get the Founder Decision Memo?", "After reviewing the analysis, eligible users can confirm the checkpoint. The pipeline then generates the memo with trade-offs and a suggested next step."],
];

function WorkflowShowcase({ reduce }: { reduce: boolean }) {
  const [selected, setSelected] = useState(0);
  const stage = steps[selected];

  return <section className="section shell workflow" id="workflow" data-scroll-chapter aria-labelledby="workflow-title">
    <div className="workflow-intro" data-reveal-group>
      <h2 id="workflow-title" data-reveal-item>From founder skills to an offer you can test.</h2>
      <p data-reveal-item>See how Agentic OS builds a case across three stages.</p>
    </div>
    <div className="workflow-controls" role="group" aria-label="Explore workflow stages" data-reveal-group>
      {steps.map(({ icon: Icon, label }, index) => <button className="workflow-control" key={label} type="button" data-reveal-item aria-pressed={selected === index} onClick={() => setSelected(index)}>
        {selected === index && <motion.span className="workflow-selection" layoutId={reduce ? undefined : "workflow-selection"} transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 430, damping: 35 }} aria-hidden="true" />}
        <Icon size={16} aria-hidden="true" /> <span>{label}</span>
      </button>)}
    </div>
    <div data-scroll-visual>
      <div className="workflow-showcase" data-reveal="right">
        <motion.div key={stage.label} className="workflow-body" initial={reduce ? false : enter.from} animate={enter.to} transition={{ duration: reduce ? 0 : 0.24 }}>
          <div className="workflow-copy">
            <h3>{stage.title}</h3>
            <p>{stage.text}</p>
          </div>
          <div className="workflow-canvas">
            <div className="workflow-document">
              <div className="workflow-document-top"><stage.icon size={18} />{stage.panel}<span>Example</span></div>
              <strong className="workflow-document-title">{stage.sample}</strong>
              <dl>{stage.rows.map(([label, value], index) => <motion.div key={label} initial={reduce ? false : { opacity: 0.4, y: 7 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduce ? 0 : 0.26, delay: reduce ? 0 : index * 0.055 }}><dt>{label}</dt><dd>{value}</dd></motion.div>)}</dl>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  </section>;
}

export default function Landing() {
  const root = useRef<HTMLDivElement>(null);
  const reducedMotion = Boolean(useReducedMotion());

  useEffect(() => {
    if (!root.current || reducedMotion) return;
    return animateLandingScroll(root.current);
  }, [reducedMotion]);

  return <div ref={root} className="landing">
    <a href="#main" className="skip-link">Skip to content</a>
    <SiteHeader reduce={reducedMotion} />

    <main id="main">
      <section className="hero" aria-labelledby="hero-title">
        <div aria-hidden="true" className="hero-field" />
        <div className="shell">
          <motion.div className="hero-copy" initial={reducedMotion ? false : "from"} animate="to" variants={{ from: {}, to: { transition: { staggerChildren: reducedMotion ? 0 : 0.09 } } }}>
            <motion.h1 id="hero-title" variants={enter}>Find a business idea<br className="hero-break" /> <span className="hero-title-accent">worth testing.</span></motion.h1>
            <motion.p variants={enter}>Find buyer problems you can solve, shape an offer around the evidence, and decide what to build first.</motion.p>
            <motion.div className="hero-actions flex flex-wrap justify-center gap-2.5" variants={enter}>
              <Link href="/app" className="button button-primary">Start an analysis</Link>
              <a href="#evidence" className="button button-outline">Explore an example</a>
            </motion.div>
          </motion.div>

          <motion.div id="evidence" className="hero-demo" initial={reducedMotion ? false : { opacity: 0.55, y: 24 }} animate={enter.to} transition={{ duration: reducedMotion ? 0 : 0.58, delay: reducedMotion ? 0 : 0.18, ease: "easeOut" }}>
            <div data-showcase-stage>
              <ProductShowcase reducedMotion={reducedMotion} />
            </div>
          </motion.div>
        </div>
      </section>

      <EvidenceSources />

      <Capabilities />

      <ResearchStory />

      <WorkflowShowcase reduce={reducedMotion} />

      <section className="decision" id="decision" data-scroll-chapter aria-labelledby="decision-title">
        <div className="shell decision-inner">
          <div data-reveal-group>
            <h2 id="decision-title" data-reveal-item>Put your next decision in writing.</h2>
            <p data-reveal-item>Review the trade-offs and approve the checkpoint to generate your Founder Decision Memo.</p>
            <Link href="/app" className="button button-accent" data-reveal-item>Open founder workspace</Link>
          </div>
          <div data-reveal="right">
            <div className="memo" data-scene data-scroll-visual>
              <div className="memo-top" data-scene-item><FileText size={21} /><span>Sample memo outline</span></div>
              <h3 data-scene-item>Founder Decision Memo</h3>
              <ul>{["Opportunity and buyer problem", "Offer and key assumptions", "Budget, constraints, and next step"].map((item) => <li key={item} data-scene-item><Check size={17} /> {item}</li>)}</ul>
            </div>
          </div>
        </div>
      </section>

      <section className="section shell founder-paths" aria-labelledby="paths-title">
        <h2 id="paths-title" data-reveal>Where are you starting from?</h2>
        <div className="founder-path-grid" data-reveal-group>
          <article data-reveal-item>
            <Compass size={22} aria-hidden="true" />
            <h3>I’m looking for an idea</h3>
            <p>Start with the skills you already have and look for a recurring buyer problem you can solve.</p>
            <a href="#evidence" className="button button-outline">See a buyer signal</a>
          </article>
          <article data-reveal-item>
            <FileText size={22} aria-hidden="true" />
            <h3>I have an offer in mind</h3>
            <p>Review your assumptions, identify what’s worth testing, and decide how much time and budget to commit.</p>
            <a href="#decision" className="button button-outline">Explore the decision memo</a>
          </article>
        </div>
      </section>

      <section className="learning-preview" id="learn-preview" data-scroll-chapter aria-labelledby="learning-preview-title">
        <div className="shell learning-preview-inner">
          <div className="learning-preview-copy" data-reveal-group>
            <h2 id="learning-preview-title" data-reveal-item>Practice spotting business opportunities.</h2>
            <p data-reveal-item>Learn how enduring human needs shape markets, then test your recall with the same flashcards used in the learning module.</p>
            <div className="learning-preview-actions" data-reveal-item>
              <Link href="/learning" className="button button-primary">Open the lesson</Link>
              <a href="/learning#journal" className="button button-outline">Try the journal exercise</a>
            </div>
          </div>
          <div data-reveal="right">
            <div data-scroll-visual><RecallDeck /></div>
          </div>
        </div>
      </section>

      <RunGuide />

      <section className="section shell faq" id="faq" aria-labelledby="faq-title">
        <div className="faq-heading" data-reveal>
          <CircleHelp size={27} className="faq-icon" aria-hidden="true" />
          <h2 id="faq-title">Before you start</h2>
        </div>
        <div data-reveal-group>{questions.map(([question, answer]) => <details key={question} data-reveal-item>
          <summary>{question}<ChevronDown size={19} /></summary><p>{answer}</p>
        </details>)}</div>
      </section>

      <section className="closing" aria-labelledby="closing-title">
        <div className="shell closing-inner" data-reveal-group>
          <h2 id="closing-title" data-reveal-item>Find the first idea worth your time.</h2>
          <p data-reveal-item>Bring your skills and constraints. Start with one market to explore.</p>
          <Link href="/app" className="button button-light" data-reveal-item>Start an analysis</Link>
        </div>
      </section>
    </main>

    <SiteFooter />
  </div>;
}
