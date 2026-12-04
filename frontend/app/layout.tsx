import type { Metadata } from "next";
import Script from "next/script";
import "@fontsource-variable/manrope";
import "./globals.css";

const title = "Agentic Entrepreneur OS | AI Opportunity Discovery";
const description = "Turn founder skills and market evidence into a business opportunity, a concrete offer, and a Founder Decision Memo.";
export const metadata: Metadata = {
  title, description,
  metadataBase: process.env.SITE_URL ? new URL(process.env.SITE_URL) : undefined,
  openGraph: { title, description, type: "website" },
  referrer: "no-referrer",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Script id="agentic-theme-init" strategy="beforeInteractive">
          {`(function(){try{var t=localStorage.getItem('agentic_os_theme');if(t==='dark'||t==='light'){document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;}}catch(e){}})();`}
        </Script>
        {children}
        <Script src="https://js.puter.com/v2/" strategy="afterInteractive" />
      </body>
    </html>
  );
}
