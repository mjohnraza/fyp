import type { Metadata } from "next";
import Landing from "../features/landing/landing";

export const metadata: Metadata = process.env.SITE_URL
  ? { alternates: { canonical: "/" } }
  : {};

export default function Home() {
  return <Landing />;
}
