import type { Metadata } from "next";
import Link from "next/link";
import { LegalShell, type LegalSection } from "@/components/marketing/legal-shell";

export const metadata: Metadata = {
  title: "Terms & Conditions | StudyOS",
  description:
    "Terms governing use of StudyOS Student Workspace and Institute Command Center operated by One Tech Work.",
  openGraph: {
    title: "Terms & Conditions — StudyOS",
    description:
      "Clear rules for Early Access, Student Workspaces, Coaching Sync Keys, acceptable use, and intellectual property on StudyOS.",
    images: [{ url: "/marketing/og-image.png", width: 1200, height: 630 }],
  },
};

const TERMS_SECTIONS: LegalSection[] = [
  {
    id: "acceptance",
    num: "01",
    title: "Acceptance & Eligibility",
    content: (
      <>
        <p>
          These Terms &amp; Conditions govern your access to and use of{" "}
          <strong className="text-white">StudyOS</strong>, operated by{" "}
          <strong className="text-white">One Tech Work</strong>{" "}
          (onetechwork.com). By creating an account or using the website, you
          agree to follow these Terms and our{" "}
          <Link
            href="/privacy"
            className="border-b border-violet-300/60 text-violet-200 transition-colors hover:border-white hover:text-white"
          >
            Privacy Policy
          </Link>
          .
        </p>
        <p>
          If you are under 18 years of age, you confirm that a parent or lawful
          guardian has reviewed and approved your use of StudyOS. If you
          register on behalf of a coaching institute or school, you confirm that
          you are authorised to bind that organisation to these Terms.
        </p>
      </>
    ),
  },
  {
    id: "early-access",
    num: "02",
    title: "Early Access & Pricing",
    content: (
      <>
        <p>
          During Early Access, both the Student Workspace and Institute Command
          Center are offered at <strong className="text-white">₹0</strong> with
          no payment card required. Features, limits, and workflows may be
          updated or refined while we improve the platform.
        </p>
        <p>
          If paid tiers or optional upgrades are introduced in the future, we
          will provide clear advance notice and updated pricing terms before any
          charges apply. Continued use of free accounts will never trigger
          automatic billing without your explicit consent.
        </p>
      </>
    ),
  },
  {
    id: "accounts",
    num: "03",
    title: "Accounts & Credentials",
    content: (
      <ul className="list-disc space-y-2 pl-5 text-zinc-400">
        <li>
          Provide accurate registration details and keep your password or login
          magic links confidential.
        </li>
        <li>
          Do not share a single institute owner account across unauthorised
          third parties or create fake accounts to disrupt cohort metrics.
        </li>
        <li>
          You are responsible for activity performed under your signed-in
          account and should notify us quickly if you notice unauthorised use.
        </li>
      </ul>
    ),
  },
  {
    id: "student-portal",
    num: "04",
    title: "Student Workspace Rules",
    content: (
      <p>
        StudyOS is built to assist self-discipline, routine tracking, and
        revision. Features such as Strict Lockdown detect tab visibility inside
        the browser as a productivity aid—they are not an exam proctoring tool
        or a device-level security lock. You remain responsible for maintaining
        your own study schedule, exam deadlines, and backup copies of important
        notes.
      </p>
    ),
  },
  {
    id: "institute-portal",
    num: "05",
    title: "Institute Portal & Sync Key Terms",
    content: (
      <>
        <p>
          Institute accounts receive a unique 6-character Sync Key (for example,
          <span className="font-mono text-zinc-200"> INST-XXXXXX</span>) to
          connect consenting students to batch schedules and homework. Institutes
          agree to:
        </p>
        <ul className="list-disc space-y-2 pl-5 text-zinc-400">
          <li>
            Share Sync Keys only with legitimate enrolled students and handle
            parental or guardian permissions for learners under 18.
          </li>
          <li>
            Use broadcast notifications strictly for relevant academic updates,
            schedules, and assignments—not spam, promotions, or harassment.
          </li>
          <li>
            Treat shared cohort diagnostics as supportive guidance rather than
            automated punitive scoring.
          </li>
          <li>
            Respect student privacy boundaries and make no attempt to access
            private Study Vault notes or unrelated personal goals.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "acceptable-use",
    num: "06",
    title: "Acceptable Use",
    content: (
      <>
        <p>You agree not to:</p>
        <ul className="list-disc space-y-2 pl-5 text-zinc-400">
          <li>
            Upload or broadcast unlawful, abusive, defamatory, deceptive, or
            copyright-infringing material.
          </li>
          <li>
            Attempt to bypass Row Level Security policies, scrape other
            users&apos; data, probe APIs, or disrupt platform uptime.
          </li>
          <li>
            Use StudyOS to impersonate another student, teacher, school, or
            coaching brand.
          </li>
          <li>
            Reverse-engineer, clone, or resell access to StudyOS without written
            permission from One Tech Work.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "intellectual-property",
    num: "07",
    title: "Intellectual Property & User Content",
    content: (
      <>
        <p>
          The StudyOS name, visual identity, software code, interface designs,
          and marketing assets belong to{" "}
          <strong className="text-white">One Tech Work</strong> and are
          protected under applicable intellectual property laws.
        </p>
        <p>
          You retain ownership of the content you create or upload—such as
          personal notes, flashcards, study cards, batch timetables, and
          homework prompts. By storing or sharing it on StudyOS, you grant One
          Tech Work a limited licence solely to host, display, sync, and deliver
          the service features you choose to use.
        </p>
      </>
    ),
  },
  {
    id: "availability-disclaimer",
    num: "08",
    title: "Service Availability & Disclaimers",
    content: (
      <p>
        StudyOS is provided on an &ldquo;as is&rdquo; and &ldquo;as
        available&rdquo; basis during Early Access. While we work to keep sync
        features, midnight resets, timers, and push notifications reliable, we
        cannot promise uninterrupted, error-free availability at all times or
        specific academic exam results. Maintenance windows or upstream
        infrastructure outages may occasionally affect access.
      </p>
    ),
  },
  {
    id: "liability",
    num: "09",
    title: "Limitation of Liability",
    content: (
      <p>
        To the extent permitted under applicable law, One Tech Work and its
        contributors will not be liable for indirect, incidental, special, or
        consequential damages—including missed exam deadlines, notification
        delays caused by device or browser restrictions, or loss of data arising
        from unauthorised credential sharing or external outages.
      </p>
    ),
  },
  {
    id: "termination",
    num: "10",
    title: "Suspension & Termination",
    content: (
      <p>
        You may stop using StudyOS or request account deletion at any time. We
        may suspend or terminate accounts that materially breach these Terms,
        compromise platform security, or misuse institute broadcast features.
      </p>
    ),
  },
  {
    id: "governing-law",
    num: "11",
    title: "Governing Law, Updates & Contact",
    content: (
      <>
        <p>
          These Terms are governed by the laws of{" "}
          <strong className="text-white">India</strong>. Any dispute that cannot
          be resolved amicably will be subject to the competent courts in India.
          We may update these Terms as features evolve; continued use after the{" "}
          <span className="font-mono text-zinc-200">Last Updated</span> date
          indicates acceptance of the revised Terms.
        </p>
        <p>
          For questions regarding these Terms, reach out via our{" "}
          <Link
            href="/about"
            className="border-b border-violet-300/60 text-violet-200 transition-colors hover:border-white hover:text-white"
          >
            About &amp; Contact page
          </Link>{" "}
          or <span className="font-mono text-zinc-200">onetechwork.com</span>.
        </p>
      </>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalShell
      eyebrow="Legal · Platform Rules"
      titleMain="Terms &"
      titleItalic="Conditions."
      subtitle="Clear, fair terms for students, teachers, and coaching institutes using StudyOS during Early Access and beyond."
      lastUpdated="December 18, 2026"
      appliesTo="All StudyOS Accounts"
      switchHref="/privacy"
      switchLabel="Read Privacy Policy"
      sections={TERMS_SECTIONS}
    />
  );
}