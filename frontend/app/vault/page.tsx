import type { Metadata } from "next";
import VaultView from "../../features/vault/vault-view";

export const metadata: Metadata = {
  title: "Opportunity Vault | Agentic Entrepreneur OS",
  description: "Saved opportunity discoveries, MCP agent traces, and Founder Decision Memos.",
  robots: { index: false, follow: false },
};

export default function VaultPage() {
  return <VaultView />;
}
