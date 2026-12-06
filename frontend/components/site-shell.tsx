"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ChevronDown, ChevronRight, Compass, Menu, X } from "lucide-react";
import { ShinyHeart, ThemeToggleButton } from "./theme-toggle";

const productLinks = [
  { href: "#evidence", title: "Product preview", text: "Explore a buyer signal" },
  { href: "#workflow", title: "How it works", text: "From skills to an offer" },
  { href: "#capabilities", title: "Capabilities", text: "See what each stage produces" },
  { href: "#decision", title: "Founder memo", text: "Review the checkpoint" },
  { href: "#research-example", title: "Sample opportunity", text: "From buyer evidence to a pilot" },
  { href: "#run-guide", title: "First analysis", text: "Prepare the inputs for a run" },
];

const resourceLinks = [
  { href: "/learning/tracing-business-problems", title: "Tracing Business Problems", text: "Map friction to human needs" },
  { href: "/learning/path-to-millionaire", title: "Path to Millionaire", text: "$1M compounding assets" },
  { href: "/learning/path-to-billionaire", title: "Path to Billionaire", text: "Power-law & platforms" },
  { href: "/vault", title: "🎁 Opportunity Vault", text: "Saved chats, memos & notes" },
  { href: "/customers", title: "💖 Serve Your Customers", text: "Pain points, symptoms & root causes" },
  { href: "/integrations", title: "🔌 Integrations", text: "WhatsApp, IG, Telegram, Gmail & more" },
  { href: "/authority", title: "👑 Authority", text: "Intake breakdown & skill intersections" },
  { href: "/sales-lab", title: "🎯 Sales Page Lab", text: "Sales messages & outreach copy" },
  { href: "/learning#recall", title: "Flashcards & timer", text: "Practice active recall" },
];

const navGroups = [
  { label: "Product", links: productLinks },
  { label: "Resources", links: resourceLinks },
];

const productTopics = [
  { label: "Opportunity discovery", summary: "Find buyer problems", links: [productLinks[0], productLinks[2], productLinks[4], productLinks[1]] },
  { label: "Founder workspace", summary: "Run an analysis", links: [productLinks[3], productLinks[5], { title: "Open workspace", text: "Enter skills and constraints", href: "/app" }] },
];

export function Brand() {
  return <Link href="/" className="brand"><span className="brand-mark"><Compass size={17} strokeWidth={2.25} /></span><span>Agentic OS</span></Link>;
}

function sectionHref(href: string, isLanding: boolean) {
  return !isLanding && href.startsWith("#") ? `/${href}` : href;
}

export function SiteHeader({ reduce = false, isLanding = true }: { reduce?: boolean; isLanding?: boolean }) {
  const pathname = usePathname() || "";
  const menuButton = useRef<HTMLButtonElement>(null);
  const groupButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [menu, setMenu] = useState(false);
  const [group, setGroup] = useState<number>();
  const [topic, setTopic] = useState(0);
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    const measure = () => setCompact(window.scrollY > 96);
    measure();
    window.addEventListener("scroll", measure, { passive: true });
    return () => {
      window.removeEventListener("scroll", measure);
      clearTimeout(closeTimer.current);
    };
  }, []);

  function close() {
    clearTimeout(closeTimer.current);
    setGroup(undefined);
    setMenu(false);
  }

  return <header className="site-header" data-compact={compact}>
    <nav className="shell nav-inner" aria-label="Main navigation" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) close();
    }} onKeyDown={(event) => {
      if (event.key !== "Escape") return;
      if (group !== undefined) {
        setGroup(undefined);
        groupButtons.current[group]?.focus();
      } else if (menu) {
        close();
        menuButton.current?.focus();
      }
    }}>
      <Brand />
      <button ref={menuButton} className="menu-btn" type="button" aria-label={menu ? "Close menu" : "Open menu"} aria-expanded={menu} aria-controls="site-links" onClick={() => { setGroup(undefined); setMenu(!menu); }}>{menu ? <X size={21} /> : <Menu size={21} />}</button>
      <div id="site-links" className={`nav-links ${menu ? "is-open" : ""}`}>
        {navGroups.map(({ label, links }, index) => <div className="nav-group" key={label} onPointerEnter={(event) => {
          if (event.pointerType !== "mouse" || !window.matchMedia("(min-width: 801px) and (hover: hover)").matches) return;
          clearTimeout(closeTimer.current);
          setGroup(index);
        }} onPointerLeave={(event) => {
          if (event.pointerType !== "mouse" || !window.matchMedia("(min-width: 801px) and (hover: hover)").matches) return;
          if (event.currentTarget.querySelector(".nav-panel")?.contains(document.activeElement)) return;
          clearTimeout(closeTimer.current);
          closeTimer.current = setTimeout(() => setGroup((open) => open === index ? undefined : open), 140);
        }}>
          <button ref={(element) => { groupButtons.current[index] = element; }} type="button" className="nav-trigger" aria-expanded={group === index} aria-controls={`nav-panel-${index}`} onClick={(event) => {
            clearTimeout(closeTimer.current);
            const mouseHover = event.detail > 0 && window.matchMedia("(min-width: 801px) and (hover: hover)").matches;
            setGroup((open) => mouseHover || open !== index ? index : undefined);
          }}>
            {label} <ChevronDown size={13} aria-hidden="true" />
          </button>
          <div id={`nav-panel-${index}`} hidden={group !== index}>
            {group === index && <motion.div className={`nav-panel ${index === 0 ? "nav-panel-product" : "nav-panel-resources"}`} initial={reduce ? false : { opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduce ? 0 : 0.2, ease: "easeOut" }}>
              {index === 0 && <div className="nav-topic-list" role="group" aria-label="Product areas">
                {productTopics.map(({label: topicLabel, summary}, position) => <button className="nav-topic" type="button" key={topicLabel} aria-pressed={topic === position} onPointerEnter={(event) => {
                  if (event.pointerType === "mouse") setTopic(position);
                }} onClick={() => setTopic(position)}>
                  <span><strong>{topicLabel}</strong><small>{summary}</small></span><ChevronRight size={14} aria-hidden="true" />
                </button>)}
              </div>}
              <div className="nav-panel-content">
                {(index === 0 ? productTopics[topic].links : links).map(({ href, title, text }) => <a className="nav-panel-link" href={sectionHref(href, isLanding)} key={href} onClick={close}>
                  <strong>{title}</strong><small>{text}</small>
                </a>)}
              </div>
            </motion.div>}
          </div>
        </div>)}
        <a className="nav-section-link" href={sectionHref("#workflow", isLanding)} onClick={close}>How it works</a>
      </div>
      <div className="nav-actions">
        <ThemeToggleButton className="button button-soft nav-preview" />
        {!isLanding ? (
          <>
            <Link
              href="/vault"
              className={`button button-soft nav-preview ${pathname.startsWith("/vault") ? "nav-active" : ""}`}
              aria-current={pathname.startsWith("/vault") ? "page" : undefined}
              onClick={close}
            >
              🎁 Vault
            </Link>
            <Link
              href="/customers"
              className={`button button-soft nav-preview ${pathname.startsWith("/customers") ? "nav-active" : ""}`}
              aria-current={pathname.startsWith("/customers") ? "page" : undefined}
              onClick={close}
            >
              <ShinyHeart size={14} />
              <span>Serve Customers</span>
            </Link>
            <Link
              href="/integrations"
              className={`button button-soft nav-preview ${pathname.startsWith("/integrations") ? "nav-active" : ""}`}
              aria-current={pathname.startsWith("/integrations") ? "page" : undefined}
              onClick={close}
            >
              <span aria-hidden="true">🔌</span>
              <span>Integrations</span>
            </Link>
            <Link
              href="/authority"
              className={`button button-soft nav-preview ${pathname.startsWith("/authority") ? "nav-active" : ""}`}
              aria-current={pathname.startsWith("/authority") ? "page" : undefined}
              onClick={close}
            >
              <span aria-hidden="true">👑</span>
              <span>Authority</span>
            </Link>
            <Link
              href="/sales-lab"
              className={`button button-soft nav-preview ${pathname.startsWith("/sales-lab") ? "nav-active" : ""}`}
              aria-current={pathname.startsWith("/sales-lab") ? "page" : undefined}
              onClick={close}
            >
              <span aria-hidden="true">🎯</span>
              <span>Sales Page Lab</span>
            </Link>
            <Link href="/app" className="button button-primary nav-cta" aria-label="Back to workspace" onClick={close}>
              <span>Workspace</span>
            </Link>
          </>
        ) : (
          <>
            <a href={sectionHref("#evidence", isLanding)} className="button button-soft nav-preview" onClick={close}>View example</a>
            <Link href="/app" className="button button-primary nav-cta" aria-label="Open workspace"><span><span className="nav-cta-verb">Open </span>workspace</span></Link>
          </>
        )}
      </div>
    </nav>
  </header>;
}

export function SiteFooter({ isLanding = true }: { isLanding?: boolean } = {}) {
  return <footer className="footer">
    <div className="shell footer-inner" data-reveal-group>
      <div className="footer-brand" data-reveal-item><Brand /><p>Opportunity discovery for early-stage founders.</p></div>
      <nav className="footer-nav" aria-label="Footer navigation">
        {navGroups.map(({label, links}) => <div className="footer-group" key={label} data-reveal-item>
          <strong>{label}</strong>
          {links.map(({href, title}) => <a href={sectionHref(href, isLanding)} key={href}>{title}</a>)}
        </div>)}
        <div className="footer-group" data-reveal-item><strong>Get started</strong><Link href="/app">Founder workspace</Link></div>
      </nav>
    </div>
    <div className="shell footer-base" data-reveal="end"><span>Agentic Entrepreneur OS</span><span>FAST NUCES Karachi &middot; Final Year Project</span></div>
  </footer>;
}
