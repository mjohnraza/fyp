import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { SiteFooter, SiteHeader } from "../../components/site-shell";
import { ModuleTracks } from "../../features/learning/module-tracks";
import Lesson from "./lesson";
import "./learning.css";

const title = "Tracing Business Problems to Fundamental Human Needs";
const description =
  "Trace real buyer pain back to Maslow’s hierarchy, understand enduring markets, and practice with active recall flashcards.";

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

export function TracingBusinessProblemsView({ activePath }: { activePath: string }) {
  return (
    <div className="landing learning-page">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <SiteHeader isLanding={false} />
      <ModuleTracks activePath={activePath} />
      <main id="main">
        <header className="learning-hero">
          <div className="shell learning-hero-grid">
            <div className="learning-intro">
              <p className="learning-kicker">
                <BookOpen size={15} /> Learning module · Track 01
              </p>
              <h1>{title}</h1>
              <p>
                Trace everyday buyer friction back to Maslow’s enduring human needs so you can spot why certain
                markets stay valuable and build a repeatable offer around them.
              </p>
              <div className="learning-actions">
                <a href="#needs" className="button button-primary">
                  Start the lesson
                </a>
                <a href="#recall" className="button button-outline">
                  Practice with flashcards
                </a>
                <Link href="/learning/path-to-millionaire" className="button button-outline">
                  Next: Path to Millionaire
                </Link>
              </div>
            </div>
            <figure className="learning-map">
              <figcaption>
                <strong>Maslow’s hierarchy</strong>
                <span>Trace buyer pain from surface symptom to root need</span>
              </figcaption>
              <ol>
                {levels.map((level) => (
                  <li key={level}>{level}</li>
                ))}
              </ol>
            </figure>
          </div>
        </header>
        <nav className="lesson-chapters" aria-label="Lesson contents">
          <div className="shell">
            {topics.map(([href, label]) => (
              <a key={href} href={href}>
                {label}
              </a>
            ))}
          </div>
        </nav>
        <div className="shell lesson-layout">
          <Lesson />
        </div>
      </main>
      <SiteFooter isLanding={false} />
    </div>
  );
}

export default function LearningPage() {
  return <TracingBusinessProblemsView activePath="/learning" />;
}
