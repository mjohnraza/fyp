"use client";

import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { CHANNELS_META, ChannelSymbol, type ChannelId } from "../../components/channel-icons";
import { WorkspacePage } from "../../components/workspace-page";
import {
  defaultIntegrations,
  fetchAllIntegrations,
  loadLocalIntegrations,
  updateIntegrationSetting,
  type IntegrationSetting,
} from "./integrations-store";
import styles from "./integrations.module.css";

export default function IntegrationsView() {
  const [settings, setSettings] = useState<IntegrationSetting[]>(() => defaultIntegrations());
  const [savedChannel, setSavedChannel] = useState<ChannelId>();

  useEffect(() => {
    setSettings(loadLocalIntegrations());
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
    <WorkspacePage
      title="Integrations"
      description="Enable outreach channels and manage sender details."
      stats={[
        { label: "Active channels", value: enabledCount + " / " + CHANNELS_META.length },
      ]}
    >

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
              <div className={styles.brandRow}>
                <span className={styles.symbolWrap}>
                  <ChannelSymbol channel={meta.id} size={26} />
                </span>
                <div className={styles.brandText}>
                  <h2>{meta.name}</h2>
                  <span className={`${styles.statusLabel} ${setting.enabled ? styles.statusLabelOn : ""}`}>
                    {setting.enabled ? "Active" : "Paused"}
                  </span>
                  <p className={styles.desc}>{meta.tagline}</p>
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

              <div className={styles.channelConfig}>
                <label className={styles.handleLabel} htmlFor={"sender-" + meta.id}>Sender details</label>
                <div className={styles.handleRow}>
                  <input
                    id={"sender-" + meta.id}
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
              </div>

              <details className={styles.futureTag}>
                <summary>Automation plans</summary>
                <p>{meta.futureAutomationNote}</p>
              </details>
            </article>
          );
        })}
      </section>
    </WorkspacePage>
  );
}
