import type { Metadata } from "next";
import { InstitutesExperience } from "@/components/marketing/institutes-experience";

export const metadata: Metadata = {
  title: "For Institutes — Coaching Command Center | StudyOS",
  description:
    "Onboard coaching batches with one 6-character Sync Key, monitor 360° student momentum diagnostics, and send targeted lock-screen push alerts.",
  openGraph: {
    title: "StudyOS for Coaching Institutes",
    description:
      "Turn scattered batches into one living system with automated timetable sync and cohort diagnostics.",
    images: [{ url: "/marketing/og-image.png", width: 1200, height: 630 }],
  },
};

export default function ForInstitutesPage() {
  return <InstitutesExperience />;
}