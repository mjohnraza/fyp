import type { Metadata } from "next";
import CustomersView from "../../features/customers/customers-view";

export const metadata: Metadata = {
  title: "Serve Your Customers | Agentic Entrepreneur OS",
  description: "Store customer profiles with their pain points, observable symptoms, root causes, and productized asset solutions.",
};

export default function CustomersPage() {
  return <CustomersView />;
}
