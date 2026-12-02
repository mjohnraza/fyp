import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "../../components/site-shell";
import Lesson from "./lesson";
import { BookOpen } from "lucide-react";
import "./learning.css";

const title = "Building Businesses Around Fundamental Human Needs";
const description = "Explore Maslow’s hierarchy, how enduring needs shape markets, and a flashcard deck to practice applying the framework.";

export const metadata: Metadata = {
  title: `${title} | Agentic Entrepreneur OS`,
  description,
  alternates: process.env.SITE_URL ? { canonical: "/learning" } : undefined,
};

const topics = [
  ["#needs", "Hierarchy of needs"],
  ["#markets", "Enduring markets"],
  ["#application", "From need to business"],
  ["#recall", "Recall flashcards"],
  ["#journal", "Journal exercise"],
];

const levels = ["Physiological", "Safety", "Love & belonging", "Esteem", "Self-actualization"];

export default function LearningPage() {
  return <div className="landing learning-page">
    <a href="#main" className="skip-link">Skip to content</a>
    <SiteHeader isLanding={false} />
    <main id="main">
      <header className="learning-hero">
        <div className="shell learning-hero-grid">
          <div className="learning-intro">
            <p className="learning-kicker"><BookOpen size={15} /> Learning module</p>
            <h1>{title}</h1>
            <p>Use Maslow’s hierarchy to understand why certain markets endure and how a specific need can become a business offer.</p>
            <div className="learning-actions">
              <a href="#needs" className="button button-primary">Start the lesson</a>
              <a href="#recall" className="button button-outline">Practice with flashcards</a>
            </div>
          </div>
          <figure className="learning-map">
            <figcaption><strong>Maslow’s hierarchy</strong><span>From basic needs to personal growth</span></figcaption>
            <ol>{levels.map((level) => <li key={level}>{level}</li>)}</ol>
          </figure>
        </div>
      </header>
      <nav className="lesson-chapters" aria-label="Lesson contents">
        <div className="shell">{topics.map(([href, label]) => <a key={href} href={href}>{label}</a>)}</div>
      </nav>
      <div className="shell lesson-layout"><Lesson /></div>
    </main>
    <SiteFooter isLanding={false} />
  </div>;
}
