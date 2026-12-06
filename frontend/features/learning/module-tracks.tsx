"use client";

import Link from "next/link";
import { ArrowLeft, Compass, Layers, Rocket, TrendingUp } from "lucide-react";
import { ShinyHeart } from "../../components/theme-toggle";

const tracks = [
  {
    href: "/learning/tracing-business-problems",
    match: ["/learning", "/learning/tracing-business-problems"],
    label: "Tracing Business Problems to Fundamental Human Needs",
    tag: "Track 01 · Core Foundation",
    icon: "compass",
  },
  {
    href: "/learning/path-to-millionaire",
    match: ["/learning/path-to-millionaire"],
    label: "Path to Millionaire",
    tag: "Track 02 · $1M Compounding Assets",
    icon: "trending",
  },
  {
    href: "/learning/path-to-billionaire",
    match: ["/learning/path-to-billionaire"],
    label: "Path to Billionaire",
    tag: "Track 03 · Power-Law & Platforms",
    icon: "rocket",
  },
] as const;

export function ModuleTracks({ activePath }: { activePath: string }) {
  return (
    <nav className="learning-subfolders" aria-label="Learning module tracks">
      <div className="shell learning-subfolders-inner">
        <span className="learning-subfolders-label">
          <Layers size={14} aria-hidden="true" />
          Modules
        </span>
        <div className="backPillGroup" style={{ marginBottom: "8px" }}>
          <Link href="/app" className="backPill">
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Back to Workspace</span>
          </Link>
          <Link href="/vault" className="backPill">
            <span aria-hidden="true">🎁</span>
            <span>Vault</span>
          </Link>
          <Link href="/customers" className="backPill">
            <ShinyHeart size={14} />
            <span>Serve Your Customers</span>
          </Link>
          <Link href="/integrations" className="backPill">
            <span aria-hidden="true">🔌</span>
            <span>Integrations</span>
          </Link>
          <Link href="/authority" className="backPill">
            <span aria-hidden="true">👑</span>
            <span>Authority</span>
          </Link>
          <Link href="/sales-lab" className="backPill">
            <span aria-hidden="true">🎯</span>
            <span>Sales Page Lab</span>
          </Link>
        </div>
        <div className="learning-subfolders-grid">
          {tracks.map((track) => {
            const isActive = (track.match as readonly string[]).includes(activePath);
            return (
              <Link
                key={track.href}
                href={track.href}
                aria-current={isActive ? "page" : undefined}
                className={`learning-subfolder-card ${isActive ? "is-active" : ""}`}
              >
                <span className="learning-subfolder-tag">
                  {track.icon === "compass" && <Compass size={13} aria-hidden="true" />}
                  {track.icon === "trending" && <TrendingUp size={13} aria-hidden="true" />}
                  {track.icon === "rocket" && <Rocket size={13} aria-hidden="true" />}
                  {track.tag}
                </span>
                <strong>{track.label}</strong>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
