import type { Metadata } from "next";
import Link from "next/link";
import { Compass, Cpu, Globe, Rocket } from "lucide-react";
import { SiteFooter, SiteHeader } from "../../../components/site-shell";
import { ModuleTracks } from "../../../features/learning/module-tracks";
import "../learning.css";

const title = "Path to Billionaire";
const description =
  "Understand Power-Law wealth dynamics (Bouchaud & Mézard), Kelly capital allocation, network effects, and platform category creation.";

export const metadata: Metadata = {
  title: `${title} | Learning Module | Agentic Entrepreneur OS`,
  description,
  alternates: process.env.SITE_URL ? { canonical: "/learning/path-to-billionaire" } : undefined,
};

const scaleStages = [
  "1. Specialized Cashflow Wedge ($1M–$10M)",
  "2. Proprietary Data & Workflow Graph",
  "3. Multi-Sided Network Effects & Ecosystem",
  "4. Asymmetric Kelly Reinvestment (Zero Ruin)",
  "5. Industry Standard / Category Ownership ($1B+)",
];

export default function PathToBillionairePage() {
  return (
    <div className="landing learning-page">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <SiteHeader isLanding={false} />
      <ModuleTracks activePath="/learning/path-to-billionaire" />
      <main id="main">
        <header className="learning-hero">
          <div className="shell learning-hero-grid">
            <div className="learning-intro">
              <p className="learning-kicker">
                <Rocket size={15} /> Learning module · Track 03
              </p>
              <h1>{title}</h1>
              <p>
                Go beyond standalone products into compounding ecosystems: power-law capital scaling, proprietary
                data flywheels, and infrastructure platforms that every competitor must build on.
              </p>
              <div className="learning-actions">
                <Link href="/app" className="button button-primary">
                  Run pipeline in Workspace
                </Link>
                <Link href="/learning/tracing-business-problems" className="button button-outline">
                  Back to Track 01
                </Link>
              </div>
            </div>
            <figure className="learning-map">
              <figcaption>
                <strong>Power-Law Scale Trajectory</strong>
                <span>From cashflow wedge to category infrastructure</span>
              </figcaption>
              <ol>
                {scaleStages.map((stage) => (
                  <li key={stage}>{stage}</li>
                ))}
              </ol>
            </figure>
          </div>
        </header>

        <div className="shell lesson-layout">
          <article className="lesson-content">
            <section className="lesson-section">
              <h2>1. Multiplicative Dynamics &amp; Power Laws</h2>
              <p>
                As shown in Bouchaud &amp; Mézard’s wealth condensation models, billionaire-scale outcomes do not
                come from linear saving—they arise from <strong>multiplicative compounding</strong> across reusable
                capital, code, and distribution networks where each new user makes the underlying system more valuable
                to every other participant.
              </p>
              <blockquote>
                Build the cashflow wedge first to survive; reinvest surplus into non-linear distribution, data moats,
                and ecosystem standards.
              </blockquote>
            </section>

            <section className="lesson-section">
              <h2>2. Three Pillars of Billion-Dollar Leverage</h2>
              <div className="lesson-markets">
                <section className="lesson-market">
                  <h3>Proprietary Data Flywheel</h3>
                  <p>Every customer workflow generates telemetry that improves accuracy and switching costs.</p>
                  <ul>
                    <li>Closed-loop buyer obstacle graphs</li>
                    <li>Benchmark datasets competitors lack</li>
                    <li>Compounding AI &amp; model performance</li>
                  </ul>
                </section>
                <section className="lesson-market">
                  <h3>Platform &amp; Ecosystem</h3>
                  <p>Transition from solving one problem to becoming the operating system third parties build on.</p>
                  <ul>
                    <li>Open MCP / API extension points</li>
                    <li>Third-party skills &amp; connectors</li>
                    <li>Two-sided marketplace lock-in</li>
                  </ul>
                </section>
                <section className="lesson-market">
                  <h3>Kelly Sizing &amp; Zero Ruin</h3>
                  <p>Take asymmetric upside bets without ever risking catastrophic capital or time wipeout.</p>
                  <ul>
                    <li>Human checkpoints before commitment</li>
                    <li>Fractional Kelly capital caps</li>
                    <li>High-surface-area option value</li>
                  </ul>
                </section>
              </div>
            </section>

            <section className="lesson-section">
              <h2>3. From Single Offer to Category Infrastructure</h2>
              <div className="lesson-needs">
                <div className="need">
                  <div className="need-num">
                    <Compass size={15} />
                  </div>
                  <h3>Anchor in Enduring Human Needs</h3>
                  <p>
                    Every $10B+ platform traces directly to Wealth (coordination, capital, commerce), Health, or
                    Human Connection—never fleeting novelties.
                  </p>
                </div>
                <div className="need">
                  <div className="need-num">
                    <Cpu size={15} />
                  </div>
                  <h3>Automate the Bottleneck Layer</h3>
                  <p>
                    Turn human-heavy industry bottlenecks into verifiable software primitives with deterministic
                    guardrails and AI leverage.
                  </p>
                </div>
                <div className="need">
                  <div className="need-num">
                    <Globe size={15} />
                  </div>
                  <h3>Capture the Protocol Standard</h3>
                  <p>
                    When partners write integrations against your schema, every external builder expands your
                    opportunity surface area automatically.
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
