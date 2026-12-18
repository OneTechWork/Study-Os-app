import * as React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { BlurReveal } from "./motion-primitives";

export interface LegalSection {
  id: string;
  num: string;
  title: string;
  content: React.ReactNode;
}

interface LegalShellProps {
  eyebrow: string;
  titleMain: string;
  titleItalic: string;
  subtitle: string;
  lastUpdated: string;
  appliesTo: string;
  switchHref: string;
  switchLabel: string;
  sections: LegalSection[];
}

export function LegalShell({
  eyebrow,
  titleMain,
  titleItalic,
  subtitle,
  lastUpdated,
  appliesTo,
  switchHref,
  switchLabel,
  sections,
}: LegalShellProps) {
  return (
    <div className="relative bg-[#050508] text-zinc-100">
      {/* Header Band */}
      <section className="relative overflow-hidden px-4 pb-12 pt-32 sm:px-6 sm:pb-16 sm:pt-36 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
        >
          <div className="absolute left-1/2 top-0 h-[360px] w-[720px] -translate-x-1/2 rounded-full bg-violet-700/[0.12] blur-[120px]" />
          <div className="bg-halftone-violet absolute inset-0 opacity-50" />
        </div>

        <div className="relative z-10 mx-auto max-w-6xl">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-400 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </Link>

          <p className="mt-8 font-mono text-[11px] uppercase tracking-[0.26em] text-violet-200/85">
            {eyebrow}
          </p>

          <h1 className="font-editorial mt-3 text-[clamp(2.5rem,6vw,4.6rem)] leading-[1.03] tracking-[-0.02em] text-white">
            {titleMain}{" "}
            <em className="italic text-violet-200">{titleItalic}</em>
          </h1>

          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-base">
            {subtitle}
          </p>

          {/* Hairline Meta Strip */}
          <div className="mt-9 grid grid-cols-2 divide-x divide-white/[0.08] border-y border-white/[0.08] sm:grid-cols-3">
            <div className="py-4 pr-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                Last Updated
              </p>
              <p className="mt-1 text-sm text-zinc-200">{lastUpdated}</p>
            </div>
            <div className="px-4 py-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                Operator
              </p>
              <p className="mt-1 text-sm text-zinc-200">One Tech Work</p>
            </div>
            <div className="col-span-2 border-t border-white/[0.08] py-4 sm:col-span-1 sm:border-t-0 sm:pl-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                Applies To
              </p>
              <p className="mt-1 text-sm text-zinc-200">{appliesTo}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content + Sticky Index */}
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12">
          {/* Desktop Sticky Table of Contents */}
          <aside className="hidden lg:col-span-4 lg:block">
            <div className="sticky top-28 border border-white/[0.09] bg-[#08080D] p-6">
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-zinc-500">
                On This Page
              </p>
              <nav
                aria-label="Document sections"
                className="mt-4 flex flex-col space-y-1.5"
              >
                {sections.map((section) => (
                  <a
                    key={section.id}
                    href={`#${section.id}`}
                    className="group flex items-baseline gap-2.5 rounded-lg px-2 py-1.5 text-[13px] text-zinc-400 transition-colors hover:bg-white/[0.04] hover:text-white"
                  >
                    <span className="font-mono text-[10px] text-violet-300/80 group-hover:text-cyan-300">
                      {section.num}
                    </span>
                    <span className="leading-snug">{section.title}</span>
                  </a>
                ))}
              </nav>

              <div className="mt-6 border-t border-white/[0.08] pt-5">
                <Link
                  href={switchHref}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-200 transition-colors hover:text-white"
                >
                  <span>{switchLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </aside>

          {/* Sections Column */}
          <div className="divide-y divide-white/[0.08] lg:col-span-8">
            {sections.map((section) => (
              <BlurReveal key={section.id} yOffset={14}>
                <article
                  id={section.id}
                  className="scroll-mt-28 py-9 first:pt-0"
                >
                  <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-violet-300">
                    Section {section.num}
                  </p>
                  <h2 className="font-editorial mt-2 text-3xl leading-[1.1] text-white sm:text-[34px]">
                    {section.title}
                  </h2>
                  <div className="mt-4 space-y-4 text-sm leading-relaxed text-zinc-300 sm:text-[15px]">
                    {section.content}
                  </div>
                </article>
              </BlurReveal>
            ))}

            {/* Bottom Navigation Switch */}
            <div className="flex flex-col items-start justify-between gap-4 pt-10 sm:flex-row sm:items-center">
              <p className="text-xs text-zinc-500">
                Have a question about this policy? Reach out through our contact
                form.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href={switchHref}
                  className="rounded-full border border-white/[0.14] px-5 py-2 text-xs font-medium text-white transition-colors hover:border-white/30"
                >
                  {switchLabel}
                </Link>
                <Link
                  href="/about"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2 text-xs font-semibold text-[#09090B] transition-colors hover:bg-zinc-200"
                >
                  <span>Contact Us</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}