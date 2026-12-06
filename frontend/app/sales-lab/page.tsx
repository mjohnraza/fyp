import type { Metadata } from "next";
import SalesLabView from "../../features/sales-lab/sales-lab-view";

export const metadata: Metadata = {
  title: "Sales Page Lab",
  description:
    "Refine Sales Emoji Experiments, generate Power-4 compounding-asset sales scripts via @generate_sales_script, and connect directly to Serve Your Customers and 7 outreach Integrations.",
};

export default function SalesLabPage() {
  return <SalesLabView />;
}
