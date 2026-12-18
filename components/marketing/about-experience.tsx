"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Loader2,
  Send,
  ShieldCheck,
} from "lucide-react";
import { BlurReveal, STUDYOS_EASE } from "./motion-primitives";
import { StudyOsIcon } from "./studyos-icon";

type FaqCategory = "students" | "institutes" | "privacy";

const CATEGORIZED_FAQ: Record<FaqCategory, { q: string; a: string }[]> = {
  students: [
    {
      q: "Do I need a coaching institute to use StudyOS?",
      a: "Not at all. Self-study students can use Strict Lockdown timers, midnight auto-resetting habits, Study Vault flashcards, and the Exam Readiness tracker independently.",
    },
    {
      q: "What happens if I study past midnight?",
      a: "An active session automatically splits across 12:00 AM into two clean daily logs so both days stay accurate and no logged minutes are lost.",
    },
    {
      q: "Can I use StudyOS on a low-spec phone or laptop?",
      a: "Yes. It runs directly in the browser as a lightweight Progressive Web App without requiring heavy desktop software or large downloads.",
    },
  ],
  institutes: [
    {
      q: "How many steps does it take to onboard a new batch?",
      a: "Create your institute profile, generate your 6-character Sync Key, and share it with students once. When they join, your batch schedules and DPPs sync straight into their workspace.",
    },
    {
      q: "Can we message only a specific batch or selected students?",
      a: "Yes. Broadcasts can target all connected students, a single batch, or specific students who need a follow-up reminder.",
    },
    {
      q: "Will institutes have to pay during Early Access?",
      a: "Both the Student Workspace and Institute Command Center are currently ₹0 during Early Access with no card required.",
    },
  ],
  privacy: [
    {
      q: "Can teachers view my personal notes or flashcards?",
      a: "No. Personal Study Vault cards, private notes, and non-coaching daily goals are isolated behind database-level Row Level Security rules.",
    },
    {
      q: "Does StudyOS require Play Store or App Store installation?",
      a: "No. Install it straight from Chrome or Safari as a standalone PWA with optional web push notifications.",
    },
    {
      q: "How do push notifications behave during Lockdown mode?",
      a: "Notifications arrive cleanly on your device without forcing a tab switch or interrupting your running focus timer.",
    },
  ],
};

const PRINCIPLES = [
  {
    num: "01",
    title: "Calm over clutter",
    desc: "Study tools should lower noise, not add another noisy feed. Every screen keeps one clear job.",
  },
  {
    num: "02",
    title: "Privacy by architecture",
    desc: "Student notes and Study Vault decks stay private at the database policy layer rather than relying on UI promises.",
  },
  {
    num: "03",
    title: "Fast on real devices",
    desc: "Built to load quickly in browsers and install cleanly on everyday Android phones, laptops, and iOS devices.",
  },
];

export function AboutExperience() {
  const [faqTab, setFaqTab] = React.useState<FaqCategory>("students");
  const [openIdx, setOpenIdx] = React.useState<number | null>(0);

  // Contact Form State
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [topic, setTopic] = React.useState("Student Feedback");
  const [message, setMessage] = React.useState("");
  const [website, setWebsite] = React.useState(""); // Honeypot
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [submitted, setSubmitted] = React.useState(false);

  const handleFaqTab = (tab: FaqCategory) => {
    setFaqTab(tab);
    setOpenIdx(0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanMessage = message.trim();

    if (cleanName.length < 2) {
      setError("Please enter your name.");
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (cleanMessage.length < 5) {
      setError("Please write a brief message (at least 5 characters).");
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: cleanName,
          email: cleanEmail,
          topic,
          message: cleanMessage,
          website,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(
          typeof data?.error === "string"
            ? data.error
            : "Could not send your message. Please try again.",
        );
        return;
      }

      setSubmitted(true);
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative bg-[#050508] text-zinc-100">
      {/* =====================================================================
          1. HERO HEADER (Clears fixed glass navbar)
         ===================================================================== */}
      <section className="relative overflow-hidden px-4 pb-20 pt-32 sm:px-6 sm:pb-24 sm:pt-36 lg:px-8">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute left-1/2 top-0 h-[400px] w-[720px] -translate-x-1/2 rounded-full bg-violet-700/[0.14] blur-[120px]" />
          <div className="bg-halftone-violet absolute inset-0 opacity-65" />
        </div>

        <div className="relative z-10 mx-auto max-w-4xl text-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, ease: STUDYOS_EASE }}
            className="mx-auto mb-6 flex justify-center"
          >
            <StudyOsIcon className="h-14 w-14" />
          </motion.div>

          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: STUDYOS_EASE }}
            className="font-mono text-[11px] uppercase tracking-[0.26em] text-zinc-400"
          >
            About · One Tech Work
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 16, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.7, delay: 0.08, ease: STUDYOS_EASE }}
            className="font-editorial mt-4 text-[clamp(2.6rem,6.5vw,4.8rem)] leading-[1.04] tracking-[-0.02em] text-white"
          >
            Built for focus, not{" "}
            <em className="italic text-violet-200">engagement tricks.</em>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.16, ease: STUDYOS_EASE }}
            className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base"
          >
            StudyOS is built under One Tech Work to give students a calm daily
            execution system and give coaching institutes a cleaner way to stay
            in sync with their batches.
          </motion.p>
        </div>
      </section>

      {/* =====================================================================
          2. THREE PRINCIPLES (Hairline Columns)
         ===================================================================== */}
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6 lg:px-8">
        <BlurReveal>
          <div className="grid divide-y divide-white/[0.08] border-y border-white/[0.08] md:grid-cols-3 md:divide-x md:divide-y-0">
            {PRINCIPLES.map((item) => (
              <div key={item.num} className="px-2 py-8 md:px-7 md:py-10">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-violet-300">
                  {item.num}
                </span>
                <h2 className="font-editorial mt-4 text-3xl text-white">
                  {item.title}
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-zinc-400">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </BlurReveal>
      </section>

      {/* =====================================================================
          3. EARLY ACCESS TRANSPARENCY CARD (High-Contrast White Flip)
         ===================================================================== */}
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6 lg:px-8">
        <BlurReveal>
          <div className="flex flex-col justify-between gap-8 rounded-[30px] bg-white px-7 py-10 text-[#09090B] sm:px-12 sm:py-12 md:flex-row md:items-center">
            <div className="max-w-xl">
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-violet-700">
                <ShieldCheck className="h-4 w-4" />
                <span>Early Access Status</span>
              </p>
              <h2 className="font-editorial mt-2 text-4xl leading-[1.05] text-[#09090B] sm:text-5xl">
                Both portals are open at{" "}
                <em className="italic text-violet-700">₹0.</em>
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-zinc-600">
                Student Workspace and Institute Command Center are currently in
                Early Access with no credit card required while we gather
                feedback from active learners and educators.
              </p>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row md:flex-col">
              <Link
                href="/register?role=student"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#09090B] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
              >
                <span>Start as Student</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/register/institute"
                className="inline-flex items-center justify-center rounded-full border border-zinc-300 px-6 py-3 text-sm font-semibold text-[#09090B] transition-colors hover:bg-zinc-100"
              >
                Register Institute
              </Link>
            </div>
          </div>
        </BlurReveal>
      </section>

      {/* =====================================================================
          4. CATEGORIZED HAIRLINE FAQ
         ===================================================================== */}
      <section className="mx-auto max-w-4xl px-4 pb-24 sm:px-6 lg:px-8">
        <BlurReveal>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-zinc-500">
                FAQ
              </p>
              <h2 className="font-editorial mt-2 text-4xl text-white sm:text-5xl">
                By topic, <em className="italic text-violet-200">clearly.</em>
              </h2>
            </div>

            <div className="inline-flex w-fit rounded-full border border-white/[0.1] bg-[#0B0B11] p-1">
              {(
                [
                  { id: "students", label: "Students" },
                  { id: "institutes", label: "Institutes" },
                  { id: "privacy", label: "Privacy & PWA" },
                ] as { id: FaqCategory; label: string }[]
              ).map((tab) => {
                const active = faqTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleFaqTab(tab.id)}
                    className={`relative rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? "text-[#09090B]"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="about-faq-pill"
                        transition={{
                          type: "spring",
                          stiffness: 380,
                          damping: 30,
                        }}
                        className="absolute inset-0 rounded-full bg-white"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-8 divide-y divide-white/[0.1] border-y border-white/[0.1]">
            {CATEGORIZED_FAQ[faqTab].map((item, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenIdx(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 py-5 text-left cursor-pointer"
                  >
                    <span className="text-[15px] font-medium text-white">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200 ${
                        isOpen ? "rotate-180 text-white" : ""
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22, ease: STUDYOS_EASE }}
                        className="overflow-hidden"
                      >
                        <p className="pb-5 pr-8 text-sm leading-relaxed text-zinc-400">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </BlurReveal>
      </section>

      {/* =====================================================================
          5. MINIMAL CONTACT FORM (Wired to /api/contact via Resend)
         ===================================================================== */}
      <section className="mx-auto max-w-4xl px-4 pb-28 sm:px-6 lg:px-8">
        <BlurReveal>
          <div className="border-t border-white/[0.1] pt-14">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-zinc-500">
              Contact
            </p>
            <h2 className="font-editorial mt-2 text-4xl text-white sm:text-5xl">
              Tell us what you{" "}
              <em className="italic text-violet-200">need.</em>
            </h2>

            {submitted ? (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-8 rounded-[24px] border border-cyan-400/30 bg-[#08080D] p-7"
              >
                <div className="flex items-center gap-2.5 text-cyan-300">
                  <Check className="h-5 w-5" />
                  <span className="font-mono text-xs uppercase tracking-widest">
                    Message Sent
                  </span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-zinc-300">
                  Thanks, <span className="text-white">{name}</span>. Your note
                  about <span className="text-violet-200">{topic}</span> has
                  been delivered. We&apos;ll reply to{" "}
                  <span className="text-white">{email}</span> shortly.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false);
                    setName("");
                    setEmail("");
                    setMessage("");
                    setWebsite("");
                  }}
                  className="mt-5 rounded-full border border-white/[0.14] px-5 py-2 text-xs font-medium text-white transition-colors hover:border-white/30 cursor-pointer"
                >
                  Write another message
                </button>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-10 space-y-8" noValidate>
                {/* Hidden honeypot input against basic spam bots */}
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="contact-website">Website</label>
                  <input
                    id="contact-website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </div>

                <div className="grid gap-8 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="contact-name"
                      className="block font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500"
                    >
                      Your Name
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      disabled={isSubmitting}
                      maxLength={100}
                      placeholder="Full name"
                      className="mt-2 w-full border-b border-white/15 bg-transparent pb-3 text-sm text-white placeholder:text-zinc-600 outline-none transition-colors focus:border-violet-300 disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="contact-email"
                      className="block font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500"
                    >
                      Your Email
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={isSubmitting}
                      maxLength={254}
                      placeholder="you@example.com"
                      className="mt-2 w-full border-b border-white/15 bg-transparent pb-3 text-sm text-white placeholder:text-zinc-600 outline-none transition-colors focus:border-violet-300 disabled:opacity-50"
                    />
                  </div>
                </div>

                <div>
                  <span className="block font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
                    Topic
                  </span>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {[
                      "Student Feedback",
                      "Institute Onboarding",
                      "Bug Report",
                      "General Question",
                    ].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => setTopic(opt)}
                        className={`rounded-full border px-3.5 py-1.5 text-xs transition-colors cursor-pointer disabled:opacity-50 ${
                          topic === opt
                            ? "border-white bg-white font-medium text-[#09090B]"
                            : "border-white/[0.12] text-zinc-400 hover:border-white/30 hover:text-white"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="contact-message"
                    className="block font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500"
                  >
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    disabled={isSubmitting}
                    maxLength={3000}
                    placeholder="Share your batch size, question, or feedback..."
                    className="mt-2 w-full resize-none border-b border-white/15 bg-transparent pb-3 text-sm text-white placeholder:text-zinc-600 outline-none transition-colors focus:border-violet-300 disabled:opacity-50"
                  />
                </div>

                {error && (
                  <p role="alert" className="font-mono text-xs text-amber-300">
                    {error}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-2 rounded-full bg-white px-7 py-3 text-sm font-semibold text-[#09090B] transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Sending...</span>
                      </>
                    ) : (
                      <>
                        <span>Send Message</span>
                        <Send className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>
                  <p className="font-mono text-[10px] text-zinc-500">
                    Direct to One Tech Work · Typically replies within 1–2 days
                  </p>
                </div>
              </form>
            )}
          </div>
        </BlurReveal>
      </section>
    </div>
  );
}