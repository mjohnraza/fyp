import { RecallDeck } from "../../features/learning/recall-deck";
import { RecallTimer } from "./study-tools";

export default function Lesson() {
  return <article className="lesson-content">
    <section id="needs" className="lesson-section">
      <h2>Maslow's Hierarchy of Needs</h2>
      <div className="lesson-needs">
        <div className="need">
          <div className="need-num">I</div>
          <h3>Physiological Needs</h3>
          <p>The basic requirements for survival: <strong>food, water, warmth, sleep, and air.</strong></p>
        </div>
        <div className="need">
          <div className="need-num">II</div>
          <h3>Safety Needs</h3>
          <p>The desire for <strong>security, stability, financial protection, health, and a safe environment.</strong></p>
        </div>
        <div className="need">
          <div className="need-num">III</div>
          <h3>Love &amp; Belonging</h3>
          <p>The need for <strong>friendship, family, intimacy, community, and meaningful connection.</strong></p>
        </div>
        <div className="need">
          <div className="need-num">IV</div>
          <h3>Esteem</h3>
          <p>The desire for <strong>self-respect, achievement, recognition, confidence, status, and independence.</strong></p>
        </div>
        <div className="need">
          <div className="need-num">V</div>
          <h3>Self-Actualization</h3>
          <p>The desire to <strong>reach one's potential through personal growth, creativity, learning, and meaningful goals.</strong></p>
        </div>
      </div>
      <p>These fundamental needs create enduring markets such as <strong>wealth, health, and relationships</strong>— markets that remain relevant regardless of changing technology or trends.</p>
    </section>
    <section className="lesson-section" id="markets">
      <h2>Markets built around human needs</h2>
      <div className="lesson-markets">
        <section className="lesson-market">
          <h3>Wealth — Safety &amp; Esteem</h3>
          <p>People seek <strong>financial security, freedom, achievement, and a better standard of living.</strong></p>
          <p>Common problems include:</p>
          <ul>
            <li>Earning more money</li>
            <li>Building a business</li>
            <li>Finding better career opportunities</li>
            <li>Developing valuable skills</li>
            <li>Achieving financial independence</li>
          </ul>
          <p>The methods may change, but the desire for <strong>financial security and success</strong> remains.</p>
        </section>
        <section className="lesson-market">
          <h3>Health — Physiological &amp; Safety</h3>
          <p>People want to <strong>survive, feel healthy, have energy, and enjoy a higher quality of life.</strong></p>
          <p>Common problems include:</p>
          <ul>
            <li>Diet and nutrition</li>
            <li>Exercise and fitness</li>
            <li>Sleep and recovery</li>
            <li>Stress and mindfulness</li>
            <li>Weight management</li>
          </ul>
          <p>The products may change, but the desire to <strong>feel and live better</strong> remains.</p>
        </section>
        <section className="lesson-market">
          <h3>Relationships — Love &amp; Belonging</h3>
          <p>People want to <strong>love and be loved, belong to a community, and build meaningful connections.</strong></p>
          <p>Common problems include:</p>
          <ul>
            <li>Recovering from breakups or divorce</li>
            <li>Building meaningful relationships</li>
            <li>Improving communication</li>
            <li>Becoming more confident in dating</li>
            <li>Finding community</li>
          </ul>
          <p>Technology changes how people connect, but the underlying <strong>need for connection remains.</strong></p>
        </section>
      </div>
    </section>
    <section id="application" className="lesson-section">
      <h2>From Need to Business</h2>
      <p>Maslow helps us understand the <strong>fundamental need</strong>. Entrepreneurship begins when we identify a specific problem within that need and create an offer that delivers a valuable outcome.</p>
      <blockquote>Find an enduring problem, solve it better, and build an offer around the outcome people truly want.</blockquote>
    </section>
    <section className="lesson-section" id="recall">
      <h2>Active Recall Flashcards</h2>
      <p>Read the prompt, retrieve the answer from memory, then reveal the answer. Use the buttons to move through the deck.</p>
      <div className="lesson-practice">
        <RecallTimer />
        <RecallDeck />
      </div>
    </section>
    <section id="journal" className="lesson-section lesson-journal">
      <h2>Journal it</h2>
      <p>Without looking back, explain the entire framework in your own words: <strong>fundamental need → specific problem → valuable outcome → business offer.</strong></p>
      <p className="lesson-note">Aim for 100–150 words. Journal your answer in your notebook, then compare it with the lesson above.</p>
    </section>
  </article>;
}
