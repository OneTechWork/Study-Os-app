import type { Metadata } from "next";
import { EcosystemExperience } from "@/components/marketing/ecosystem-experience";

export const metadata: Metadata = {
  title: "Ecosystem — Sync Key, Privacy & PWA | StudyOS",
  description:
    "Explore the two-way coaching Sync Key loop, Supabase Row Level Security privacy isolation, and cross-device PWA setup for Android, iOS, and desktop.",
  openGraph: {
    title: "StudyOS Ecosystem — Sync & Privacy",
    description:
      "Connected where it helps. Sealed where it matters. See how StudyOS syncs batches without exposing private student notes.",
    images: [{ url: "/marketing/og-image.png", width: 1200, height: 630 }],
  },
};

export default function EcosystemPage() {
  return <EcosystemExperience />;
}