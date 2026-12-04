import type { Metadata } from "next";
import { TracingBusinessProblemsView } from "../page";
import "../learning.css";

export const metadata: Metadata = {
  title: "Tracing Business Problems to Fundamental Human Needs | Agentic Entrepreneur OS",
  description: "Trace buyer friction back to Maslow’s hierarchy and turn enduring needs into focused offers.",
  alternates: process.env.SITE_URL ? { canonical: "/learning/tracing-business-problems" } : undefined,
};

export default function TracingBusinessProblemsPage() {
  return <TracingBusinessProblemsView activePath="/learning/tracing-business-problems" />;
}
