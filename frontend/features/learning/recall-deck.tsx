"use client";

import { useState } from "react";
import { flashcards } from "./flashcards";
import "./recall-deck.css";

export function RecallDeck() {
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState<Set<number>>(() => new Set());
  const card = flashcards[index];
  const isRevealed = revealed.has(index);

  function move(offset: number) {
    setIndex((current) => (current + offset + flashcards.length) % flashcards.length);
  }

  function toggleAnswer() {
    setRevealed((previous) => {
      const next = new Set(previous);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  return <div className="recall-deck">
    <div className="recall-progress"><strong>Card {index + 1} of {flashcards.length}</strong><span role="status">Revealed: {revealed.size} of {flashcards.length}</span></div>
    <div className="recall-card">
      <div className="recall-label">Prompt</div>
      <h3 aria-live="polite">{card.question}</h3>
      <button className="button button-primary" type="button" aria-expanded={isRevealed} aria-controls="recall-answer" onClick={toggleAnswer}>{isRevealed ? "Hide answer" : "Reveal answer"}</button>
      <div className="recall-answer" id="recall-answer" hidden={!isRevealed}><strong>Answer</strong><p>{card.answer}</p></div>
    </div>
    <div className="recall-controls">
      <button className="button button-outline" type="button" onClick={() => move(-1)}>Previous</button>
      <div className="recall-dots" aria-hidden="true">{flashcards.map((entry, position) => <span key={entry.question} data-current={index === position} data-seen={revealed.has(position)} />)}</div>
      <button className="button button-outline" type="button" onClick={() => move(1)}>Next</button>
    </div>
  </div>;
}
