"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Copy } from "lucide-react";
import { StudyOsIcon } from "./studyos-icon";

export function MarketingFooter() {
  const [copied, setCopied] = React.useState(false);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored for restricted clipboard contexts
    }
  };

  return (
    <footer className="relative z-10 border-t border-white/[0.08] bg-[#050508] pt-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Top Footer Sitemap */}
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <StudyOsIcon className="h-9 w-9" />
              <span className="text-lg font-semibold tracking-tight text-white">
                StudyOS
              </span>
            </Link>
            <p className="mt-3.5 max-w-xs text-sm leading-relaxed text-zinc-400">
              Quiet focus workspace for students, real-time command center for
              coaching institutes. Built by One Tech Work.
            </p>

            {/* NotchNook-style Mobile-friendly Desktop Link Pill */}
            <button
              type="button"
              onClick={handleCopyLink}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#09090B] transition-all hover:bg-zinc-200 active:scale-[0.97] cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Link copied for desktop</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Open later on desktop</span>
                </>
              )}
            </button>
          </div>

          <div>
            <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500">
              Product
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-zinc-400">
              <li>
                <Link
                  href="/features"
                  className="transition-colors hover:text-white"
                >
                  Features
                </Link>
              </li>
              <li>
                <Link
                  href="/for-students"
                  className="transition-colors hover:text-white"
                >
                  Student OS
                </Link>
              </li>
              <li>
                <Link
                  href="/for-institutes"
                  className="transition-colors hover:text-white"
                >
                  Institute OS
                </Link>
              </li>
              <li>
                <Link
                  href="/ecosystem"
                  className="transition-colors hover:text-white"
                >
                  Sync &amp; Privacy
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500">
              Portals
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-zinc-400">
              <li>
                <Link
                  href="/register?role=student"
                  className="transition-colors hover:text-white"
                >
                  Student Sign Up
                </Link>
              </li>
              <li>
                <Link
                  href="/register/institute"
                  className="transition-colors hover:text-white"
                >
                  Register Institute
                </Link>
              </li>
              <li>
                <Link
                  href="/login"
                  className="transition-colors hover:text-white"
                >
                  Sign in
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500">
              Company
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-zinc-400">
              <li>
                <Link
                  href="/about"
                  className="transition-colors hover:text-white"
                >
                  About &amp; Contact
                </Link>
              </li>
              <li>
                <Link
                  href="/#faq"
                  className="transition-colors hover:text-white"
                >
                  FAQ
                </Link>
              </li>
              <li>
                <Link
                  href="/privacy"
                  className="transition-colors hover:text-white"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/terms"
                  className="transition-colors hover:text-white"
                >
                  Terms &amp; Conditions
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Horizon Artwork Watermark Banner */}
        <div className="relative mt-14 overflow-hidden rounded-t-[28px] border border-b-0 border-white/[0.08] bg-[#050508]">
          <img
            src="/marketing/footer-horizon.webp"
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            className="h-44 w-full object-cover object-bottom sm:h-64 md:h-72"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-transparent via-[#050508]/25 to-[#050508]/80"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-5 flex items-center justify-center sm:bottom-8"
          >
            <span className="select-none bg-gradient-to-b from-white/35 via-white/15 to-transparent bg-clip-text text-[clamp(4.2rem,15vw,11.5rem)] font-bold leading-none tracking-[-0.04em] text-transparent">
              StudyOS
            </span>
          </div>
        </div>

        {/* Bottom Legal Row */}
        <div className="flex flex-col items-center justify-between gap-3 border-t border-white/[0.08] py-6 text-xs text-zinc-500 sm:flex-row">
          <p>© 2026 StudyOS · One Tech Work</p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/privacy"
              className="transition-colors hover:text-white"
            >
              Privacy
            </Link>
            <Link href="/terms" className="transition-colors hover:text-white">
              Terms
            </Link>
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-500">
              PWA Ready · Early Access
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}