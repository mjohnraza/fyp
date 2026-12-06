import type { Metadata } from "next";
import AuthorityView from "../../features/authority/authority-view";

export const metadata: Metadata = {
  title: "Authority Setup",
  description:
    "Answer quick intake questions to build your founder authority, break down every intake pillar, and mine capability intersections before entering the workspace.",
};

export default function AuthorityPage() {
  return <AuthorityView />;
}
