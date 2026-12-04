import type { Metadata } from "next";
import Link from "next/link";
import { Check, Layers, Target, TrendingUp } from "lucide-react";
import { SiteFooter, SiteHeader } from "../../../components/site-shell";
import { ModuleTracks } from "../../../features/learning/module-tracks";
import "../learning.css";

const title = "Path to Millionaire";
const description =
  "Move from selling raw hourly labor to owning productized, high-margin digital assets backed by Alex Hormozi’s Value Equation.";

export const metadata: Metadata = {
  title: `${title} | Learning Module | Agentic Entrepreneur OS`,
  description,
  alternates: process.env.SITE_URL ? { canonical: "/learning/path-to-millionaire" } : undefined,
};

const milestones = [
  "1. Skill Stack Discovery & Niche Intersection",
  "2. Evidence-Backed Buyer Obstacle Chain",
  "3. Ownership Reframing (Labor → Asset)",
  "4. 3-Tier Funnel (Free Magnet → Core → Recurring)",
  "5. $1M ARR via 85+ Clients @ $1k/mo or Micro-SaaS",
];

export default function PathToMillionairePage() {
  return (
    <div className="landing learning-page">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <SiteHeader isLanding={false} />
      <ModuleTracks activePath="/learning/path-to-millionaire" />
      <main id="main">
        <header className="learning-hero">
          <div className="shell learning-hero-grid">
            <div className="learning-intro">
              <p className="learning-kicker">
                <TrendingUp size={15} /> Learning module · Track 02
              </p>
              <h1>{title}</h1>
              <p>
                Escape the hourly-billing ceiling by transforming specialized technical skills into repeatable,
                high-margin digital products and recurring backend assets.
              </p>
              <div className="learning-actions">
                <Link href="/app" className="button button-primary">
                  Test an asset in Workspace
                </Link>
                <Link href="/learning/path-to-billionaire" className="button button-outline">
                  Next: Path to Billionaire
                </Link>
              </div>
            </div>
            <figure className="learning-map">
              <figcaption>
                <strong>$1M Asset Ladder</strong>
                <span>Compounding cashflow without scaling headcount linearly</span>
              </figcaption>
              <ol>
                {milestones.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </figure>
          </div>
        </header>

        <div className="shell lesson-layout">
          <article className="lesson-content">
            <section className="lesson-section">
              <h2>1. Why Hourly Consulting Caps Out</h2>
              <p>
                Linear labor ties revenue directly to billable hours. Even at high rates, solo builders hit a ceiling
                around $150k–$300k/year once delivery, sales, and maintenance collide. The Millionaire inflection
                happens when you refactor repeated custom work into a <strong>standardized asset</strong> (Playbook,
                SDK, Automation Pipeline, or Vertical Micro-SaaS).
              </p>
              <blockquote>
                Sell the outcome once you’ve solved the obstacle chain cleanly; let code, templates, and documentation
                deliver the core value repeatedly.
              </blockquote>
            </section>

            <section className="lesson-section">
              <h2>2. Hormozi Value Equation at $1M Scale</h2>
              <div className="lesson-markets">
                <section className="lesson-market">
                  <h3>Dream Outcome × Likelihood</h3>
                  <p>Anchor your core offer to a measurable business result rather than hours of effort.</p>
                  <ul>
                    <li>Cut onboarding time by 70%</li>
                    <li>Eliminate manual CSV reconciliation</li>
                    <li>Backed by triangulated buyer quotes</li>
                  </ul>
                </section>
                <section className="lesson-market">
                  <h3>Minimize Time Delay</h3>
                  <p>Pre-built templates and automated deployment turn 6-week builds into 48-hour wins.</p>
                  <ul>
                    <li>Zero-config starter kits</li>
                    <li>Automated setup diagnostics</li>
                    <li>Same-day lead magnet value</li>
                  </ul>
                </section>
                <section className="lesson-market">
                  <h3>Minimize Effort &amp; Sacrifice</h3>
                  <p>Done-with-you guardrails and recurring telemetry remove buyer switching friction.</p>
                  <ul>
                    <li>Guided human checkpoints</li>
                    <li>Monthly monitoring retainers</li>
                    <li>Predictable recurring ARR</li>
                  </ul>
                </section>
              </div>
            </section>

            <section className="lesson-section">
              <h2>3. The 3-Tier $1M Funnel Math</h2>
              <div className="lesson-needs">
                <div className="need">
                  <div className="need-num">
                    <Layers size={15} />
                  </div>
                  <h3>Tier 1 — Lead Magnet ($0)</h3>
                  <p>
                    Interactive audit checklist or open-source diagnostic script that exposes the buyer’s exact
                    workflow bottleneck in 5 minutes.
                  </p>
                </div>
                <div className="need">
                  <div className="need-num">
                    <Target size={15} />
                  </div>
                  <h3>Tier 2 — Core Productized Offer ($1,500–$5,000)</h3>
                  <p>
                    Fixed-scope deployment of your specialized capability intersection (e.g. Python + Compliance +
                    Workflow Automation) solving the core bottleneck.
                  </p>
                </div>
                <div className="need">
                  <div className="need-num">
                    <Check size={15} />
                  </div>
                  <h3>Tier 3 — Compounding Recurring Backend ($500–$1,500/mo)</h3>
                  <p>
                    Managed updates, SLA monitoring, and continuous optimization. <strong>85 accounts at $1,000/mo</strong>{" "}
                    = <strong>$1.02M ARR</strong> with minimal marginal delivery cost.
                  </p>
                </div>
              </div>
            </section>
          </article>
        </div>
      </main>
      <SiteFooter isLanding={false} />
    </div>
  );
}
