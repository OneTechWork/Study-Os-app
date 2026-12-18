import type { Metadata } from "next";
import Link from "next/link";
import { LegalShell, type LegalSection } from "@/components/marketing/legal-shell";

export const metadata: Metadata = {
  title: "Privacy Policy | StudyOS",
  description:
    "How StudyOS by One Tech Work collects, isolates, and protects student and coaching institute data.",
  openGraph: {
    title: "Privacy Policy — StudyOS",
    description:
      "Clear breakdown of data collection, Row Level Security isolation, minor protections, and user rights on StudyOS.",
    images: [{ url: "/marketing/og-image.png", width: 1200, height: 630 }],
  },
};

const PRIVACY_SECTIONS: LegalSection[] = [
  {
    id: "overview",
    num: "01",
    title: "Overview & Scope",
    content: (
      <>
        <p>
          StudyOS is operated by <strong className="text-white">One Tech Work</strong>{" "}
          (onetechwork.com). This Privacy Policy explains how we collect, use,
          store, and protect personal information when you visit our website or
          use the Student Workspace, Institute Command Center, and installable
          Progressive Web App (PWA).
        </p>
        <p>
          We designed StudyOS around India&apos;s Digital Personal Data
          Protection Act, 2023 (DPDP Act) principles: collecting only what the
          service needs, keeping personal study data separate from coaching
          views, and avoiding ad-driven profiling.
        </p>
      </>
    ),
  },
  {
    id: "data-collected",
    num: "02",
    title: "Information We Collect",
    content: (
      <>
        <p>Depending on how you use StudyOS, we may process:</p>
        <ul className="list-disc space-y-2 pl-5 text-zinc-400">
          <li>
            <strong className="text-zinc-200">Account &amp; Profile Details:</strong>{" "}
            Name, email address, account role (student or institute owner),
            target exam or class, and authentication records managed via Supabase
            Auth.
          </li>
          <li>
            <strong className="text-zinc-200">Student Workspace Content:</strong>{" "}
            Focus timer logs, subjects, daily routines, homework completion
            states, exam readiness ticks, private notes, and Study Vault
            flashcards.
          </li>
          <li>
            <strong className="text-zinc-200">Institute &amp; Batch Data:</strong>{" "}
            Institute name, generated Sync Key, batch timetables, assigned
            homework or DPP updates, and broadcast messages sent to connected
            students.
          </li>
          <li>
            <strong className="text-zinc-200">Notification &amp; Device Data:</strong>{" "}
            Browser Web Push subscription endpoints (only if you enable
            notifications), basic device/browser metadata, and essential session
            tokens required to keep you signed in securely.
          </li>
          <li>
            <strong className="text-zinc-200">Support Messages:</strong>{" "}
            Details you voluntarily submit when contacting us for help, bug
            reports, or institute onboarding.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "how-used",
    num: "03",
    title: "How We Use Your Information",
    content: (
      <ul className="list-disc space-y-2 pl-5 text-zinc-400">
        <li>Create, authenticate, and maintain your Student or Institute account.</li>
        <li>
          Run core academic features including Strict Lockdown focus logs,
          midnight 12:00 AM habit resets, exam readiness tracking, and Study
          Vault recall.
        </li>
        <li>
          Connect students to coaching batches when a student voluntarily enters
          an institute Sync Key.
        </li>
        <li>
          Deliver transactional emails (such as verification and account
          notices) and opt-in push reminders.
        </li>
        <li>
          Diagnose outages, prevent abuse, and improve platform reliability.
        </li>
        <li>
          We do <strong className="text-zinc-200">not</strong> sell personal
          data or run third-party behavioural advertising profiles on students.
        </li>
      </ul>
    ),
  },
  {
    id: "student-institute-isolation",
    num: "04",
    title: "Student vs. Institute Data Boundary",
    content: (
      <>
        <p>
          If a student joins a coaching institute using a Sync Key, access is
          intentionally limited through database-level Row Level Security (RLS)
          policies:
        </p>
        <div className="grid gap-4 pt-1 sm:grid-cols-2">
          <div className="border border-cyan-400/25 bg-[#08080D] p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-cyan-300">
              Shared With Connected Institute
            </p>
            <ul className="mt-3 space-y-1.5 text-xs text-zinc-300">
              <li>• Name and enrolled batch membership</li>
              <li>• Completion status of institute-assigned homework / DPPs</li>
              <li>• Shared cohort readiness and momentum metrics</li>
            </ul>
          </div>
          <div className="border border-white/[0.1] bg-[#08080D] p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-violet-300">
              Private to the Student
            </p>
            <ul className="mt-3 space-y-1.5 text-xs text-zinc-300">
              <li>• Personal Study Vault flashcards and mistake-log notes</li>
              <li>• Private self-study goals and non-coaching daily habits</li>
              <li>• Account credentials and personal session history</li>
            </ul>
          </div>
        </div>
        <p className="text-zinc-400">
          When an institute sends homework or schedule updates, students can
          disconnect from the institute batch through account controls or by
          contacting us.
        </p>
      </>
    ),
  },
  {
    id: "minors",
    num: "05",
    title: "School Students & Minors",
    content: (
      <>
        <p>
          StudyOS is built to support school and competitive-exam learners,
          including students under 18 years of age. If you are under 18, you
          should create and use a StudyOS account only with the knowledge and
          verifiable consent of a parent or lawful guardian.
        </p>
        <p>
          Coaching institutes that invite students under 18 via a Sync Key are
          responsible for obtaining any required parental or guardian
          authorisation within their institute&apos;s onboarding process. We do
          not run behavioural tracking, targeted ads, or detrimental monitoring
          aimed at minors.
        </p>
      </>
    ),
  },
  {
    id: "service-providers",
    num: "06",
    title: "Infrastructure & Service Providers",
    content: (
      <>
        <p>
          We rely on trusted infrastructure providers to operate StudyOS. These
          providers process data only to deliver their technical services on our
          behalf:
        </p>
        <ul className="list-disc space-y-2 pl-5 text-zinc-400">
          <li>
            <strong className="text-zinc-200">Supabase:</strong> User
            authentication, PostgreSQL database hosting, and Row Level Security
            access enforcement.
          </li>
          <li>
            <strong className="text-zinc-200">Vercel:</strong> Application
            hosting, content delivery, and serverless runtime logs.
          </li>
          <li>
            <strong className="text-zinc-200">Resend:</strong> Transactional
            email delivery (such as sign-up verification and account notices).
          </li>
          <li>
            <strong className="text-zinc-200">Browser Push Services:</strong>{" "}
            Device notification routing managed by your browser vendor (such as
            Google, Apple, or Microsoft) when you opt in to push alerts.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "cookies-pwa",
    num: "07",
    title: "Cookies & Local Browser Storage",
    content: (
      <>
        <p>
          We use essential cookies and browser local storage strictly to keep
          you signed in, remember interface preferences, support active focus
          timers, and cache core PWA assets for faster loading.
        </p>
        <p>
          Interactive demos on the public marketing pages (such as the Lockdown
          tab demo, Readiness checklist, and Study Card preview) run locally in
          your browser and are not tied to an account unless you sign in.
        </p>
      </>
    ),
  },
  {
    id: "security",
    num: "08",
    title: "Security & Safeguards",
    content: (
      <p>
        We apply reasonable technical and organisational safeguards—including
        encrypted HTTPS transport, authenticated sessions, and database-level
        Row Level Security policies—to protect account data against unauthorised
        access, alteration, or loss. No online system can guarantee absolute
        security, so please keep your login credentials confidential and notify
        us promptly if you suspect unauthorised access.
      </p>
    ),
  },
  {
    id: "retention-rights",
    num: "09",
    title: "Data Retention & Your Rights",
    content: (
      <>
        <p>
          We retain account and workspace data for as long as your account stays
          active or as needed to deliver the service and meet legal obligations.
          Subject to applicable Indian law, you may request to:
        </p>
        <ul className="list-disc space-y-2 pl-5 text-zinc-400">
          <li>Access a summary of the personal data linked to your account.</li>
          <li>Correct inaccurate or outdated profile details.</li>
          <li>
            Withdraw consent for optional features (such as Web Push alerts,
            which can also be turned off directly in your browser settings).
          </li>
          <li>Request deletion of your account and associated personal data.</li>
        </ul>
      </>
    ),
  },
  {
    id: "changes",
    num: "10",
    title: "Changes to This Policy",
    content: (
      <p>
        As StudyOS evolves beyond Early Access, we may update this Privacy
        Policy to reflect new features, service providers, or legal
        requirements. Whenever material changes occur, we will update the{" "}
        <span className="font-mono text-zinc-200">Last Updated</span> date at
        the top of this page and provide reasonable notice inside the app or by
        email where appropriate.
      </p>
    ),
  },
  {
    id: "contact",
    num: "11",
    title: "Privacy Requests & Grievance Contact",
    content: (
      <p>
        For privacy questions, parental consent inquiries, data deletion
        requests, or grievances regarding One Tech Work / StudyOS, please reach
        out through our{" "}
        <Link
          href="/about"
          className="border-b border-violet-300/60 text-violet-200 transition-colors hover:border-white hover:text-white"
        >
          About &amp; Contact page
        </Link>{" "}
        or write via the official contact channel listed on{" "}
        <span className="font-mono text-zinc-200">onetechwork.com</span>. We aim
        to acknowledge and respond to genuine privacy requests promptly.
      </p>
    ),
  },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalShell
      eyebrow="Legal · Data Protection"
      titleMain="Privacy"
      titleItalic="Policy."
      subtitle="A plain-language explanation of what StudyOS collects, how personal student notes stay separated from coaching accounts, and how you control your data."
      lastUpdated="December 18, 2026"
      appliesTo="Students, Institutes & Visitors"
      switchHref="/terms"
      switchLabel="Read Terms & Conditions"
      sections={PRIVACY_SECTIONS}
    />
  );
}