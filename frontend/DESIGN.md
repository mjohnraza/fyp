# Agentic OS visual system

## Direction

Present opportunity discovery as a founder's research workspace. Use a warm public canvas, a dense but readable interactive evidence preview, and a dark decision section to give the transition from research to judgment a visual cue.

## Type and color

Use self-hosted Manrope Variable for display and body, with Segoe UI and Arial as fallbacks. Manrope is distributed under the SIL Open Font License 1.1 through Fontsource. Use 560 weight for the centered hero, 620 for editorial headings, and 400?650 for body and controls. The hero scales from 2.45rem to 4.4rem with a 1.075 line-height and tight letter spacing. Body text runs at 1rem?1.25rem and 1.55 line-height. Keep paragraphs under roughly 60 characters per line.

| Role | Token |
| --- | --- |
| Canvas and surface | `#faf8f7`, `#ffffff` |
| Ink and muted ink | `#191717`, `#625c59` |
| Border and focus | `#e5ddda`, `#86404c` |
| Primary action and accent | `#191717`, `#fbd6c7` |
| Evidence colors | Pale peach, iris, sand, blue |
| Warning and error | `#7c4b12`, `#a02d41` |

## Layout and components

Use a 72rem content rail with 1–2rem gutters. Use a centered hero and broad interactive preview. Product and evidence sections use two-column editorial compositions with 56–96px vertical spacing. At 800px or below, stack editorial columns and show evidence controls above their details. At 420px, simplify the preview tabs and use full-width hero actions.

Use 10px control radii, 14–20px panel radii, and 44px minimum primary control height. Give the primary action a high-contrast filled surface. Use semantic links for navigation, real buttons for preview selection, native details for FAQ, and readable browser controls and existing validation in the founder workspace. Keep table-like evidence in labeled lists so it works on narrow screens. Give focus rings a 3px offset and keep keyboard navigation independent of motion.

Product visuals are authored HTML and CSS with a single Lucide icon family. The evidence preview is an illustrative example built from the pipeline's real stages. Warm surfaces and clear borders carry the hierarchy. Color identifies roles or data types and is paired with text.

## Motion

Use Framer Motion for the short hero entrance and the active evidence detail transition. Use GSAP ScrollTrigger for one-time section entrance travel of 14px. Use opacity and transform only. Controls use CSS transitions under 180ms. Respect reduced motion from first render using CSS, and bypass timeline creation when the setting is enabled. No pinned scroll or continuous animation.
