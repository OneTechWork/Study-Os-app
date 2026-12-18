import type { Metadata } from "next";
import { FeaturesExperience } from "@/components/marketing/features-experience";

export const metadata: Metadata = {
  title: "Features — Interactive Product Tour | StudyOS",
  description:
    "Try Strict Lockdown tab detection, the 12:00 AM midnight auto-reset scrubber, live Exam Readiness gauge, and Study Vault active recall cards.",
  openGraph: {
    title: "StudyOS Features — Try the System Live",
    description:
      "Four live interactive modules demonstrating how StudyOS protects deep work and tracks exam readiness.",
    images: [{ url: "/marketing/og-image.png", width: 1200, height: 630 }],
  },
};

export default function FeaturesPage() {
  return <FeaturesExperience />;
}