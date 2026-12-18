import type { Metadata } from "next";
import { AboutExperience } from "@/components/marketing/about-experience";

export const metadata: Metadata = {
  title: "About & Contact | StudyOS",
  description:
    "The philosophy behind StudyOS by One Tech Work, Early Access status, categorized FAQ, and direct contact form.",
  openGraph: {
    title: "About StudyOS — One Tech Work",
    description:
      "Built for focus, not engagement tricks. Learn how StudyOS keeps students and coaching institutes in sync.",
    images: [{ url: "/marketing/og-image.png", width: 1200, height: 630 }],
  },
};

export default function AboutPage() {
  return <AboutExperience />;
}