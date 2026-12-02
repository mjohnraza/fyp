import type { Metadata } from "next";
import Workspace from "../../../features/workspace/workspace";

export const metadata: Metadata = {
  title: "Founder Workspace | Agentic Entrepreneur OS",
  robots: { index: false, follow: false },
};

export default function WorkspacePage() {
  return <Workspace />;
}
