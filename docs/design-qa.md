# Frontend browser verification

Verified the production Next.js build against a temporary local FastAPI instance using installed Windows Chrome, Playwright Core and axe. The full-page images use reduced motion so the content can be reviewed in a stable state.

[Desktop screenshot](design-qa/landing-desktop.webp) · [Mobile screenshot](design-qa/landing-mobile.webp) · [Eight-width overview](design-qa/viewport-checks.webp)

## Results

| Area | Result |
| --- | --- |
| Production build and TypeScript | Passed. Home, workspace, robots and sitemap routes built. |
| Responsive landing page | Checked 320, 375, 390, 540, 768, 1024, 1440 and 1920px. No horizontal overflow. The local Manrope font loaded at each width. |
| Evidence explorer | All four controls updated the title, selection state and supporting context at each width. |
| Navigation and FAQ | Mobile menu opened by keyboard. Tab entered the open menu and Escape returned focus to the trigger. FAQ opened and closed at every width. |
| Motion | Reduced-motion mode disabled movement. The ordinary-motion browser run verified the hero settled and the decision section revealed as it entered view. |
| Workspace integration | Invalid password surfaced an error. Demo credentials signed in. A real FastAPI analysis reached the checkpoint and produced a Founder Decision Memo after approval. Sign-out and the learning-module rewrite also worked. |
| Automated accessibility | Zero axe violations in the landing page at 390px and 1440px and in the 1440px workspace sign-in view, using WCAG A/AA tags through 2.2. |
| Local desktop navigation | One headless production run on localhost measured 52ms to DOMContentLoaded and 528ms to load. JavaScript response bodies totaled 223 KiB encoded. These are local sample measurements. |

## Critique and refinements

The reference palette revision replaced the original green surfaces with warm off-white, charcoal and peach. A locally served Manrope font, a lighter hero weight, and a wider left-grouped desktop navbar brought the visual hierarchy closer to the reference. Reviewed the updated captures at desktop and mobile widths.

The first mobile capture exposed a lower-than-needed hero stage. The code review also found that the mobile trigger followed the menu links in the tab order. Reduced top spacing and placed the trigger ahead of its links. Shortened the visible workspace link at 320px to keep it on one line. Changed the skip-link hiding behavior so it remained accessible by keyboard without appearing in full-page captures. Replaced the duplicate example label on the product panel with its market category. Captured the final states from the top of the page.

| Dimension | Score out of 5 | Evidence |
| --- | --- | --- |
| Identity, appropriateness, originality | 4 / 5 / 4 | Original palette and interactive evidence explorer connect the public page to the founder pipeline. |
| Typography, color, composition | 4 / 4 / 4 | Clear display/body hierarchy, semantic source swatches and a high-contrast decision section. |
| Hierarchy, information clarity | 4 / 4 | The page leads with the result, then lets users inspect one example before opening the workspace. |
| Interaction, motion restraint | 4 / 4 | Source comparison is selectable and announces updates. Motion is short and reversible through the system preference. |
| Responsiveness, accessibility | 4 / 4 | Verified at eight widths, including keyboard interaction and automated checks. |
| Performance, implementation | 4 / 4 | Manrope is served locally through one font package. Local measurement and runtime checks passed. |
| Content authenticity | 5 | Sample signals and memo content are explicitly labeled. Product actions use the existing backend. |

The verification covers Chromium and seeded local password authentication. Provider OAuth, other browser engines, manual screen-reader navigation, and production performance remain outside the measured results. Automated axe results do not establish full WCAG conformance.
