import type { Metadata } from "next";
import { StudentsExperience } from "@/components/marketing/students-experience";

export const metadata: Metadata = {
  title: "For Students — Personal Academic Workspace | StudyOS",
  description:
    "Daily midnight auto-reset routines, unified self-study and coaching timetables, private Study Vault flashcards, and shareable focus cards.",
  openGraph: {
    title: "StudyOS for Students",
    description:
      "Quiet the noise. Build daily momentum with Strict Lockdown focus sessions and zero-clash batch sync.",
    images: [{ url: "/marketing/og-image.png", width: 1200, height: 630 }],
  },
};

export default function ForStudentsPage() {
  return <StudentsExperience />;
}