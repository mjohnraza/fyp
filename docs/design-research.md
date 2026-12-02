# Public frontend research

## Product and reference notes

Agentic OS serves early-stage founders with an idea or a set of skills. The public page should show what buyer evidence looks like, then lead to the authenticated pipeline. FYP evaluators need to understand the workflow and see a concrete example of the result. The experience keeps the same Next.js routes and underlying FastAPI contract.

| Reference and audience | Layout and interaction observed | Adaptation and limits |
| --- | --- | --- |
| [Amplemarket](https://www.amplemarket.com/?ref=navbar.gallery), sales teams | Desktop uses a warm pale background, compact horizontal navigation, centered sans-serif hero, and a data-rich product stage. At 390px the nav collapses and the hero actions stack. More detailed content follows the product preview. | Use the hero-to-product sequence and compact navigation. Use a warm off-white canvas, dark controls, a peach stage, and original evidence cards, text and interaction. Avoid marketing inputs that don't feed a workflow. |
| [Dovetail Product Research](https://dovetail.com/solutions/product-research/), research and PM teams | High-contrast dark grid, centered heading, light CTA, flanking navigation, direct evidence-oriented proposition. Dense customer proof follows the hero. | Show a buyer signal and an implication together. Use restrained proof and fewer competing actions on phones. |
| [Maze](https://maze.co/), research teams | Light canvas, strong neutral navigation, categorized product menu and clear primary action. Its initial capture showed the navigation before the hero populated. | Keep task paths legible and test content at first render. Hero motion details were not verified. |
| [Linear](https://linear.app/), product and engineering teams | Black, restrained desktop chrome with product and resources menus. The rendered initial capture showed the menu shell. Official page describes the product experience through feature-led sections and interface previews. | Let the interface demonstration explain the product. Separate customer-facing summary from workspace density. Motion details beyond initial capture were not verified. |
| [Raycast](https://www.raycast.com/), productivity users | Centered short proposition, dark background, compact nav and large spacing. The mobile view reduces navigation density. The keyboard visual ties the interaction to product vocabulary. | Put one product-specific interaction at the center. Keep setup and app entry simple. Avoid excess vertical spacing on small phones. |

[Amplemarket's brand update](https://www.amplemarket.com/blog/meet-the-agentic-amplemarket) explains the warmer shared marketing and product palette, colored signals and human review role. The corresponding transferable principles are a consistent palette, semantic source colors, and a visible human decision step. See [art direction](design-direction.md) and the [frontend design system](../frontend/DESIGN.md).

## Resource audit

GitHub repositories were checked using their canonical metadata and README. The license and last push shown below are repository metadata. An unlisted or unclassified license is not permission to redistribute assets. Public sites were checked as read-only research. No subscriptions or third-party installation scripts were needed. Playwright Core and axe were temporary QA tools installed from npm and are outside the app manifest. Availability describes what was reachable in this session.

| Resource | Verified source | Category | Purpose | Availability | Decision | Usage or reason |
| --- | --- | --- | --- | --- | --- | --- |
| 1. obra/superpower — verify obra/superpowers | [Source](https://github.com/obra/superpowers) | Skill framework | Design/build/verify | README retrieved / MIT / 2026-11-28 | Consulted | Used milestone and verification structure. |
| 2. andrej-karpathy-skills | [Source](https://github.com/multica-ai/andrej-karpathy-skills) | Guidelines | Lean repository changes | README retrieved / unlisted / 2026-04-20 | Consulted | Kept the auth and AI paths in place. |
| 3. ayghri/i-have-adhd | [Source](https://github.com/ayghri/i-have-adhd) | Skill | Readable task updates | README retrieved / MIT / 2026-11-25 | Consulted | Used short progress and delivery notes. |
| 4. nyldn/claude-octapus — verify nyldn/claude-octopus | [Source](https://github.com/nyldn/claude-octopus) | Orchestrator | Parallel review perspectives | README retrieved / MIT / 2026-11-28 | Skipped | External model orchestration added setup and access costs. Used a separate review pass. |
| 5. anthropic/skills — verify anthropics/skills | [Source](https://github.com/anthropics/skills) | Skill collection | Frontend design and web QA | README retrieved / unlisted / 2026-11-16 | Consulted | Reviewed the design and testing workflow. Used repo-native code and local browser QA. |
| 6. claude-me | [Source](https://github.com/mao-family/claude-me) | Agent configuration | Claude setup and workflow | README retrieved / unlisted / 2026-05-18 | Skipped | Repository resolved. Its Claude configuration is outside this Codex checkout. |
| 7. playrightmcp — verify Playwright MCP | [Source](https://github.com/microsoft/playwright-mcp) | MCP server | Browser interaction | README retrieved / Apache-2.0 / 2026-11-27 | Used equivalent | No MCP browser endpoint was exposed. Temporary Playwright Core drove installed Chrome. |
| 8. serena | [Source](https://github.com/oraios/serena) | MCP toolkit | Semantic navigation | README retrieved / NOASSERTION / 2026-11-27 | Skipped | Unneeded for the small frontend and established routes. |
| 9. vibe-kanban | [Source](https://github.com/BloopAI/vibe-kanban) | Coordination application | Project tracking | README retrieved / Apache-2.0 / 2026-11-28 | Skipped | Local branch and short implementation milestones covered the scope. |
| 10. findskills | [Source](https://findskills.org/) | Directory | Skill discovery | page retrieved | Consulted | Discovery only. No new frontend skills installed. |
| 11. claudeskills | [Source](https://www.claudeskills.org/) | Directory | Skill discovery | page retrieved | Consulted | Discovery only. Its listings did not establish package trust. |
| 12. Motion Sites / MotionSites | [Source](https://github.com/Motionsites-AI/claude-skill) | Skill | Cinematic motion | README retrieved / NOASSERTION / 2026-11-23 | Consulted | Used transition continuity without scroll sequences or runtime effects. |
| 13. ai-design-skills | [Source](https://github.com/elayadesign/ai-design-skills) | Skill collection | Landing page direction | README retrieved / MIT / 2026-11-01 | Consulted | Used page hierarchy and proof-oriented content. |
| 14. figma-3d-tranform — verify figma-3d-transforms | [Source](https://github.com/figma/mcp-server-guide) | Figma guide and installed skill | Spatial composition | README retrieved / unlisted / 2026-11-27 | Skipped | Figma path is available. This webpage uses a flat product panel. |
| 15. landing-page | [Source](https://github.com/elayadesign/ai-design-skills/tree/main/skills/landing-page-design) | Skill | Landing hierarchy and conversion | Listed in upstream README | Consulted | Resolved to landing-page-design. Used a clear action and concrete example. |
| 16. teste | Unresolved | Ambiguous name | Testing | unresolved | Unresolved | Search surfaced unrelated uses. Playwright provided the test path. |
| 17. archify | [Source](https://github.com/tt-a1i/archify) | Skill | Architecture diagrams | README retrieved / Apache-2.0 / 2026-11-28 | Skipped | The existing project architecture sufficed. |
| 18. ppt-master | [Source](https://github.com/hugohe3/ppt-master) | Skill | Native presentations | README retrieved / MIT / 2026-11-28 | Skipped | Presentation work is outside this web change. |
| 19. diagram-design | [Source](https://github.com/cathrynlavery/diagram-design) | Skill | Editorial diagrams | README retrieved / MIT / 2026-11-26 | Consulted | Borrowed clear labels and alignment for the evidence panel. |
| 20. getdesing.md — verify getdesign.md | [Source](https://getdesign.md/) | Gallery | Design-system references | page retrieved | Consulted | Documented semantics and component rules in the frontend DESIGN.md. |
| 21. threeui.com | [Source](https://threeui.com/) | Component gallery | Three.js visual components | page retrieved | Skipped | DOM evidence controls are lighter and keyboard operable. |
| 22. agentation | [Source](https://www.agentation.com/) | Design tool | UI annotations | page retrieved | Used equivalent | Service reachable. Findings are recorded directly in the QA report. |
| 23. context7 | [Source](https://github.com/upstash/context7) | Docs service | Version-aware documentation | README retrieved / MIT / 2026-11-28 | Used equivalent | Consulted official Next.js, Motion, GSAP and Playwright docs. |
| 24. chrome-dev-tools mcp — verify Chrome DevTools MCP | [Source](https://github.com/ChromeDevTools/chrome-devtools-mcp) | MCP server | Browser debugging | README retrieved / Apache-2.0 / 2026-11-27 | Used equivalent | No MCP endpoint was exposed. Used Playwright console, layout and request checks. |
| 25. siteinspire.com | [Source](https://www.siteinspire.com/?app=1) | Gallery | Editorial and typographic references | Indexed gallery available | Consulted | Direct request rate-limited. Used the indexed gallery categories. |
| 26. backgrounds.supply | [Source](https://backgrounds.supply/) | Gallery | Background treatments | page retrieved | Consulted | Used CSS treatment. No third-party backgrounds downloaded. |
| 27. navbar.gallary — verify navbar.gallery | [Source](https://navbar.gallery/) | Gallery | Navigation patterns | page retrieved | Consulted | Reviewed compact desktop/mobile navigation as a general pattern. |
| 28. getlayers.ai | [Source](https://www.getlayers.ai/) | Design service | Motion-led page examples | page retrieved | Consulted | Reviewed public product description. No account or template required. |
| 29. collectui.com | [Source](https://collectui.com/) | Gallery | UI controls | page retrieved | Consulted | Reviewed visual pattern categories. Product controls remain authored here. |
| 30. rea — Reverse Engineer Anything | [Source](https://github.com/morluto/rea) | Repository | Interface analysis tools | README retrieved / MIT / 2026-11-28 | Skipped | Public rendered pages provided sufficient visual evidence. |
| 31. ponytail | [Source](https://github.com/DietrichGebert/ponytail) | Skill | Dependency discipline | README retrieved / MIT / 2026-11-22 | Consulted | Reused app packages. QA utilities live outside its package manifest. |
| 32. hallmark | [Source](https://github.com/Nutlope/hallmark) | Skill | Originality and design quality | README retrieved / MIT / 2026-11-11 | Consulted | Used review criteria as a manual check. |
| 33. humanizer | [Source](https://github.com/blader/humanizer) | Skill | Copy editing | README retrieved / MIT / 2026-11-19 | Consulted | Used plain-language edits and flagged sample data. |
| 34. onyx | Unresolved | Ambiguous name | Design critique | unresolved | Unresolved | Search returned unrelated Onyx products. No role assigned. |
| 35. impeccable | [Source](https://github.com/pbakaus/impeccable) | Skill and tooling | UI audit and polish | README retrieved / Apache-2.0 / 2026-11-28 | Consulted | Used the critique and audit categories in a separate review pass. |
| 36. ui ux pro max | [Source](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | Skill | UI/UX design guidance | README retrieved / MIT / 2026-11-27 | Consulted | Checked semantic palette, density, focus, and mobile layout. |
| 37. last 30 days | [Source](https://github.com/mvanhorn/last30days-skill) | Skill | Recent tooling research | README retrieved / MIT / 2026-11-28 | Skipped | Primary sources answered current compatibility questions without running a research integration. |

## Animation choices

The project keeps [Framer Motion](https://motion.dev/docs/react-use-reduced-motion) for selection and intro transitions, [GSAP ScrollTrigger](https://gsap.com/docs/v3/Plugins/ScrollTrigger/) for the section reveal, and CSS for immediate feedback and reduced-motion handling. Existing packages are compatible with the checked Next.js build. Native CSS alone could handle hover. WAAPI would duplicate the active transitions. View Transitions are unnecessary for this single-page interaction. Three.js, React Three Fiber, Drei, Lenis, Lottie and Rive were considered for scene rendering, scrolling or richer illustration. They add complexity without improving the evidence comparison.

[Next.js rewrites](https://nextjs.org/docs/app/api-reference/config/next-config-js/rewrites) preserve same-origin requests. Browser accessibility checks follow [Playwright's axe integration](https://playwright.dev/docs/accessibility-testing). See [design QA](design-qa.md) for test evidence.
