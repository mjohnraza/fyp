import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

export function animateLandingScroll(root: HTMLElement) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  gsap.registerPlugin(ScrollTrigger);
  const context = gsap.context(() => {
    const select = gsap.utils.selector(root);

    select("[data-reveal]").forEach((item) => {
      const direction = item.getAttribute("data-reveal");
      const x = direction === "left" ? -14 : direction === "right" ? 14 : 0;
      gsap.from(item, {
        x, y: x ? 18 : 32, opacity: 0.28, duration: 0.8, ease: "power3.out",
        scrollTrigger: { trigger: item, start: direction === "end" ? "top bottom" : "top 91%", once: true },
      });
    });

    select("[data-reveal-group]").forEach((group) => {
      group.querySelectorAll("[data-reveal-item]").forEach((item, index) => {
        gsap.from(item, {
          y: 30, opacity: 0.35, duration: 0.72, delay: (index % 3) * 0.09, ease: "power3.out",
          scrollTrigger: { trigger: item, start: "top 92%", once: true },
        });
      });
    });

    select("[data-feature-card]").forEach((card, index) => {
      const details = card.querySelectorAll("[data-feature-detail]");
      const meters = card.querySelectorAll("[data-feature-meter]");
      const timeline = gsap.timeline({
        delay: (index % 3) * 0.09,
        scrollTrigger: { trigger: card, start: "top 91%", once: true },
        defaults: { ease: "power3.out" },
      });

      timeline.from(card, { y: 44, scale: 0.965, opacity: 0.28, duration: 0.76 }, 0);
      timeline.from(details, { y: 13, opacity: 0.35, stagger: 0.075, duration: 0.47 }, 0.22);
      if (meters.length) {
        timeline.from(meters, { scaleX: 0, transformOrigin: "left", stagger: 0.08, duration: 0.52 }, 0.29);
      }
    });

    select("[data-scene]").forEach((scene) => {
      gsap.from(scene.querySelectorAll("[data-scene-item]"), {
        y: 16, opacity: 0.35, duration: 0.52, delay: 0.15, stagger: 0.085, ease: "power3.out",
        scrollTrigger: { trigger: scene, start: "top 82%", once: true },
      });
    });

    const desktop = gsap.matchMedia();
    desktop.add("(min-width: 800px) and (prefers-reduced-motion: no-preference)", () => {
      gsap.to(".hero-field", {
        y: 64, ease: "none",
        scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: 0.68 },
      });
      gsap.fromTo("[data-showcase-stage]", { y: 20, scale: 0.96 }, {
        y: -20, scale: 1, ease: "none",
        scrollTrigger: { trigger: "#evidence", start: "top 88%", end: "top 27%", scrub: 0.55 },
      });
      select("[data-scroll-visual]").forEach((visual) => {
        const scene = visual.closest("[data-scroll-chapter]");
        gsap.fromTo(visual, { y: 19, scale: 0.974 }, {
          y: -16, scale: 1, ease: "none",
          scrollTrigger: { trigger: scene ?? visual, start: "top 91%", end: "center 34%", scrub: 0.63 },
        });
      });
    });
    return () => desktop.revert();
  }, root);

  return () => context.revert();
}
