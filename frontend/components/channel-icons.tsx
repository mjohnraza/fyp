"use client";

export type ChannelId =
  | "whatsapp"
  | "instagram"
  | "telegram"
  | "gmail"
  | "substack"
  | "reddit"
  | "linkedin";

export type ChannelMeta = {
  id: ChannelId;
  name: string;
  tagline: string;
  accent: string;
  softBg: string;
  placeholderHandle: string;
  futureAutomationNote: string;
};

export const CHANNELS_META: ChannelMeta[] = [
  {
    id: "whatsapp",
    name: "WhatsApp",
    tagline: "Direct 1-to-1 founder follow-ups & voice/text nudges",
    accent: "#25D366",
    softBg: "rgba(37, 211, 102, 0.12)",
    placeholderHandle: "+92 300 1234567",
    futureAutomationNote: "Future auto-send via WhatsApp Business Cloud API after HITL approval.",
  },
  {
    id: "instagram",
    name: "Instagram",
    tagline: "DM replies & creator/founder warm outreach",
    accent: "#E1306C",
    softBg: "rgba(225, 48, 108, 0.12)",
    placeholderHandle: "@founderhandle",
    futureAutomationNote: "Future Meta Graph DM automation queued from customer symptoms.",
  },
  {
    id: "telegram",
    name: "Telegram",
    tagline: "Fast developer/community DM & bot channel updates",
    accent: "#229ED9",
    softBg: "rgba(34, 158, 217, 0.12)",
    placeholderHandle: "@username",
    futureAutomationNote: "Future Bot API outreach sequences with buyer pain-point personalization.",
  },
  {
    id: "gmail",
    name: "Gmail",
    tagline: "Structured B2B pain-point emails & Decision Memo threads",
    accent: "#EA4335",
    softBg: "rgba(234, 67, 53, 0.12)",
    placeholderHandle: "buyer@company.com",
    futureAutomationNote: "Future OAuth Gmail draft & scheduled follow-up cadence.",
  },
  {
    id: "substack",
    name: "Substack",
    tagline: "Newsletter subscriber outreach & insight digests",
    accent: "#FF6719",
    softBg: "rgba(255, 103, 25, 0.12)",
    placeholderHandle: "yourname.substack.com",
    futureAutomationNote: "Future subscriber note & problem-validation essay publishing.",
  },
  {
    id: "reddit",
    name: "Reddit",
    tagline: "Authentic replies to real buyer complaint threads",
    accent: "#FF4500",
    softBg: "rgba(255, 69, 0, 0.12)",
    placeholderHandle: "u/reddit_user",
    futureAutomationNote: "Future helpful comment drafting on triangulated buyer threads.",
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    tagline: "Decision-maker DM outreach & B2B problem validation",
    accent: "#0A66C2",
    softBg: "rgba(10, 102, 194, 0.12)",
    placeholderHandle: "linkedin.com/in/handle",
    futureAutomationNote: "Future LinkedIn DM & connection-note automation after approval.",
  },
];

export function ChannelSymbol({ channel, size = 22 }: { channel: ChannelId; size?: number }) {
  switch (channel) {
    case "whatsapp":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flex: "none" }}>
          <circle cx="12" cy="12" r="10.5" fill="#25D366" />
          <path
            d="M8.9 7.6c-.2-.5-.4-.5-.6-.5h-.5c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.2 2.4 1 2.9.8 3.4.7.5-.1 1.7-.7 1.9-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.3l-1.9-.9c-.3-.1-.5-.2-.7.2-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.2-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6.1-.1.3-.4.5-.5.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.8-2.1z"
            fill="#ffffff"
          />
        </svg>
      );
    case "instagram":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flex: "none" }}>
          <defs>
            <linearGradient id="ig-brand-grad" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FD5949" />
              <stop offset="50%" stopColor="#D6249F" />
              <stop offset="100%" stopColor="#285AEB" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="20" height="20" rx="6" fill="url(#ig-brand-grad)" />
          <rect x="6.5" y="6.5" width="11" height="11" rx="3.5" fill="none" stroke="#ffffff" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="2.7" fill="none" stroke="#ffffff" strokeWidth="1.6" />
          <circle cx="15.7" cy="8.3" r="0.9" fill="#ffffff" />
        </svg>
      );
    case "telegram":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flex: "none" }}>
          <circle cx="12" cy="12" r="10.5" fill="#229ED9" />
          <path
            d="M17.4 7.6L6.6 11.8c-.7.3-.7.7-.1.9l2.7.9 6.4-4c.3-.2.6-.1.3.1l-5.2 4.7-.2 2.9c.3 0 .5-.1.6-.3l1.4-1.4 2.9 2.1c.5.3.9.1 1-.5l1.8-8.7c.2-.7-.3-1.1-.8-.9z"
            fill="#ffffff"
          />
        </svg>
      );
    case "gmail":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flex: "none" }}>
          <rect x="2" y="4" width="20" height="16" rx="3" fill="#ffffff" stroke="#e4dcd8" strokeWidth="1" />
          <path d="M3.5 18.5V8.3L12 14.2l8.5-5.9v10.2" fill="none" stroke="#EA4335" strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M3.5 8.3L12 14.2l8.5-5.9" fill="none" stroke="#FBBC05" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M3.5 18.5V8.3" stroke="#4285F4" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M20.5 18.5V8.3" stroke="#34A853" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case "substack":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flex: "none" }}>
          <rect x="2" y="2" width="20" height="20" rx="5" fill="#FF6719" />
          <path d="M6.5 6.5h11v2h-11zm0 3.3h11v2h-11zm0 3.3v5.4l5.5-3 5.5 3v-5.4h-11z" fill="#ffffff" />
        </svg>
      );
    case "reddit":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flex: "none" }}>
          <circle cx="12" cy="12" r="10.5" fill="#FF4500" />
          <ellipse cx="12" cy="13.8" rx="5.5" ry="4" fill="#ffffff" />
          <circle cx="7" cy="12.2" r="1.3" fill="#ffffff" />
          <circle cx="17" cy="12.2" r="1.3" fill="#ffffff" />
          <circle cx="10" cy="13.5" r="0.9" fill="#FF4500" />
          <circle cx="14" cy="13.5" r="0.9" fill="#FF4500" />
          <path d="M10.2 15.6c1 .8 2.6.8 3.6 0" stroke="#FF4500" strokeWidth="1.1" strokeLinecap="round" fill="none" />
          <path d="M12 9.8l1.2-3 2.3.6" stroke="#ffffff" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="16.1" cy="7.5" r="1.1" fill="#ffffff" />
        </svg>
      );
    case "linkedin":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flex: "none" }}>
          <rect x="2" y="2" width="20" height="20" rx="4.5" fill="#0A66C2" />
          <circle cx="7.4" cy="7.7" r="1.35" fill="#ffffff" />
          <rect x="6.2" y="10.2" width="2.4" height="7.6" rx="0.4" fill="#ffffff" />
          <path
            d="M11 10.2h2.3v1.1c.5-.8 1.4-1.3 2.5-1.3 2.1 0 3.2 1.3 3.2 3.7v4.1h-2.4v-3.7c0-1.1-.4-1.9-1.5-1.9-.9 0-1.7.6-1.7 1.9v3.7H11v-7.6z"
            fill="#ffffff"
          />
        </svg>
      );
  }
}
