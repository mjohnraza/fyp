import { animate, useInView, useReducedMotion } from "framer-motion";
import { useEffect, useRef } from "react";

type Props = {
  value: number;
  digits?: number;
  prefix?: string;
  suffix?: string;
};

export function PreviewQuantity({ value, digits = 1, prefix = "", suffix = "" }: Props) {
  const display = useRef<HTMLSpanElement>(null);
  const inView = useInView(display, { amount: 0.7, once: true });
  const reducedMotion = useReducedMotion();
  const finalLabel = prefix + String(value).padStart(digits, "0") + suffix;

  useEffect(() => {
    const element = display.current;
    if (!element || !inView || reducedMotion) return;
    const animation = animate(0, value, {
      duration: 0.95,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (current) => {
        element.textContent = prefix + String(Math.round(current)).padStart(digits, "0") + suffix;
      },
    });
    return () => {
      animation.stop();
      element.textContent = finalLabel;
    };
  }, [digits, finalLabel, inView, prefix, reducedMotion, suffix, value]);

  return <>
    <span ref={display} aria-hidden="true" data-preview-quantity>{finalLabel}</span>
    <span className="sr-only">{finalLabel}</span>
  </>;
}
