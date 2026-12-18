import type { Metadata } from "next";
import { HomeExperience } from "@/components/marketing/home-experience";

export const metadata: Metadata = {
  title: "StudyOS — Every student has goals. Few have a System.",
  description:
    "Academic Operating System connecting focused self-study students with real-time coaching institute command centers.",
  openGraph: {
    title: "StudyOS — Academic Operating System",
    description:
      "Strict Lockdown focus timers, midnight auto-resetting routines, and one-key coaching batch sync.",
    images: [{ url: "/marketing/og-image.png", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "StudyOS — Academic Operating System",
    description:
      "Strict Lockdown focus timers, midnight auto-resetting routines, and one-key coaching batch sync.",
    images: ["/marketing/og-image.png"],
  },
};

export default function MarketingHomePage() {
  return <HomeExperience />;
}