"use client";

import { useEffect, useState } from "react";
import { TimerReset } from "lucide-react";

const sessionLength = 600;

function secondsUntil(deadline: number) {
  return Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
}

export function RecallTimer() {
  const [remaining, setRemaining] = useState(sessionLength);
  const [deadline, setDeadline] = useState<number | null>(null);

  useEffect(() => {
    if (deadline === null) return;
    const interval = window.setInterval(() => {
      const seconds = secondsUntil(deadline);
      setRemaining(seconds);
      if (seconds === 0) setDeadline(null);
    }, 200);
    return () => window.clearInterval(interval);
  }, [deadline]);

  const minutes = String(Math.floor(remaining / 60)).padStart(2, "0");
  const seconds = String(remaining % 60).padStart(2, "0");

  return <section className="study-timer" aria-labelledby="timer-heading">
    <h2 id="timer-heading"><TimerReset size={17} /> Recall session timer</h2>
    <p className="study-time" role="timer">{minutes}:{seconds}</p>
    {remaining === 0 && <p className="lesson-note" role="status">Time is up. Try recalling the framework from memory.</p>}
    <div className="study-actions">
      <button className="button button-primary" type="button" disabled={deadline !== null || remaining === 0} onClick={() => setDeadline(Date.now() + remaining * 1000)}>Start</button>
      <button className="button button-outline" type="button" disabled={deadline === null} onClick={() => {
        if (deadline !== null) setRemaining(secondsUntil(deadline));
        setDeadline(null);
      }}>Pause</button>
      <button className="button button-outline" type="button" onClick={() => {
        setDeadline(null);
        setRemaining(sessionLength);
      }}>Reset</button>
    </div>
  </section>;
}
