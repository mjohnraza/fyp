"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, PlugZap } from "lucide-react";
import { useEffect, useState } from "react";
import { CHANNELS_META, ChannelSymbol, type ChannelId } from "../../components/channel-icons";
import { SiteFooter, SiteHeader } from "../../components/site-shell";
import { ShinyHeart } from "../../components/theme-toggle";
import {
  fetchAllIntegrations,
  loadLocalIntegrations,
  updateIntegrationSetting,
  type IntegrationSetting,
} from "./integrations-store";
import styles from "./integrations.module.css";

export default function IntegrationsView() {
  const router = useRouter();
  const [settings, setSettings] = useState<IntegrationSetting[]>(() => loadLocalIntegrations());
  const [savedChannel, setSavedChannel] = useState<ChannelId>();

  useEffect(() => {
    void fetchAllIntegrations().then((items) => setSettings(items));
  }, []);

  async function toggleChannel(channel: ChannelId) {
    const current = settings.find((s) => s.channel === channel);
    if (!current) return;
    const nextEnabled = !current.enabled;
    const updated = await updateIntegrationSetting(channel, {
      enabled: nextEnabled,
      handle: current.handle,
      automation_mode: current.automation_mode,
    });
    setSettings(updated);
    setSavedChannel(channel);
    setTimeout(() => setSavedChannel(undefined), 1400);
  }

  function updateLocalHandle(channel: ChannelId, handle: string) {
    setSettings((prev) => prev.map((s) => (s.channel === channel ? { ...s, handle } : s)));
  }

  async function saveHandle(channel: ChannelId) {
    const current = settings.find((s) => s.channel === channel);
    if (!current) return;
    const updated = await updateIntegrationSetting(channel, {
      enabled: current.enabled,
      handle: current.handle,
      automation_mode: current.automation_mode,
    });
    setSettings(updated);
    setSavedChannel(channel);
    setTimeout(() => setSavedChannel(undefined), 1500);
  }

  const enabledCount = settings.filter((s) => s.enabled).length;

  return (
    <div className={styles.page}>
      <a href="#main" className="skip-link">
        Skip to Integrations
      </a>
      <SiteHeader isLanding={false} />

      <main id="main" className={styles.shell}>
        <div className="topBackBar">
          <div className="backPillGroup">
            <button
              type="button"
              className="backPill"
              onClick={() => {
                if (typeof window !== "undefined" && window.history.length > 1) {
                  router.back();
                } else {
                  router.push("/app");
                }
              }}
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Back</span>
            </button>
            <Link href="/app" className="backPill">
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Back to Workspace</span>
            </Link>
            <Link href="/customers" className="backPill">
              <ShinyHeart size={14} />
              <span>Serve Your Customers</span>
            </Link>
            <Link href="/vault" className="backPill">
              <span aria-hidden="true">🎁</span>
              <span>Vault</span>
            </Link>
          </div>
        </div>

        <header className={styles.header}>
          <div>
            <span className={styles.kicker}>
              <PlugZap size={14} aria-hidden="true" /> Outreach Integrations Module
            </span>
            <h1>Turn Channels On or Off for Customer Outreach</h1>
            <p>
              Toggle WhatsApp, Instagram, Telegram, Gmail, Substack, Reddit, and LinkedIn right next to their brand
              symbols. Enabled channels are immediately ready in <strong>Serve Your Customers</strong> for manual or
              future automated outreach.
            </p>
          </div>
          <div className={styles.stats}>
            <div className={styles.statPill}>
              <small>Active channels</small>
              <strong>
                {enabledCount} / {CHANNELS_META.length}
              </strong>
            </div>
            <div className={styles.statPill}>
              <small>Future mode</small>
              <strong>Auto-Ready</strong>
            </div>
          </div>
        </header>

        <section className={styles.grid} aria-label="Outreach integrations list">
          {CHANNELS_META.map((meta) => {
            const setting = settings.find((s) => s.channel === meta.id) ?? {
              channel: meta.id,
              enabled: false,
              handle: "",
              automation_mode: "future_auto" as const,
            };

            return (
              <article
                key={meta.id}
                className={`${styles.card} ${setting.enabled ? styles.cardEnabled : ""}`}
              >
                <div className={styles.cardHeader}>
                  <div className={styles.brandRow}>
                    <span className={styles.symbolWrap}>
                      <ChannelSymbol channel={meta.id} size={26} />
                    </span>
                    <div className={styles.brandText}>
                      <h2>{meta.name}</h2>
                      <span className={`${styles.statusLabel} ${setting.enabled ? styles.statusLabelOn : ""}`}>
                        {setting.enabled ? "● Active (ON)" : "○ Paused (OFF)"}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={setting.enabled}
                    aria-label={`Toggle ${meta.name} integration`}
                    className={`${styles.switchBtn} ${setting.enabled ? styles.switchBtnOn : ""}`}
                    onClick={() => void toggleChannel(meta.id)}
                  >
                    <span className={styles.switchKnob} />
                  </button>
                </div>

                <p className={styles.desc}>{meta.tagline}</p>

                <div className={styles.handleRow}>
                  <input
                    className={styles.handleInput}
                    value={setting.handle}
                    placeholder={meta.placeholderHandle}
                    aria-label={`${meta.name} sender handle`}
                    onChange={(e) => updateLocalHandle(meta.id, e.target.value)}
                  />
                  <button
                    type="button"
                    className={styles.saveHandleBtn}
                    onClick={() => void saveHandle(meta.id)}
                  >
                    {savedChannel === meta.id ? (
                      <>
                        <Check size={13} style={{ display: "inline", marginRight: "3px" }} />
                        Saved
                      </>
                    ) : (
                      "Save"
                    )}
                  </button>
                </div>

                <div className={styles.futureTag}>🤖 {meta.futureAutomationNote}</div>
              </article>
            );
          })}
        </section>
      </main>

      <SiteFooter isLanding={false} />
    </div>
  );
}
