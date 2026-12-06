import type { Metadata } from "next";
import IntegrationsView from "../../features/integrations/integrations-view";

export const metadata: Metadata = {
  title: "Integrations | Agentic Entrepreneur OS",
  description: "Enable or pause WhatsApp, Instagram, Telegram, Gmail, Substack, Reddit, and LinkedIn outreach channels.",
};

export default function IntegrationsPage() {
  return <IntegrationsView />;
}
