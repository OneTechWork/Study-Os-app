"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { STUDYOS_EASE } from "./motion-primitives";
import { StudyOsIcon } from "./studyos-icon";

export interface ActivePortalInfo {
  href: "/dashboard" | "/institute/dashboard";
  label: string;
}

const NAV_LINKS = [
  { href: "/features", label: "Features" },
  { href: "/for-students", label: "Students" },
  { href: "/for-institutes", label: "Institutes" },
  { href: "/ecosystem", label: "Ecosystem" },
];

export function MarketingNavbar({
  activePortal = null,
}: {
  activePortal?: ActivePortalInfo | null;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [scrolled, setScrolled] = React.useState(false);

  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-6 sm:pt-4">
      <div
        className={`pointer-events-auto relative mx-auto overflow-hidden rounded-full border backdrop-blur-2xl transition-all duration-300 ease-out ${
          scrolled
            ? "max-w-[1024px] border-white/[0.16] bg-[#090912]/72 px-3.5 py-1.5 shadow-[0_18px_48px_-12px_rgba(0,0,0,0.85),0_0_32px_-12px_rgba(139,92,246,0.32),inset_0_1px_0_rgba(255,255,255,0.22),inset_0_-1px_0_rgba(255,255,255,0.06)] backdrop-saturate-[180%] sm:px-4"
            : "max-w-[1152px] border-white/[0.12] bg-white/[0.045] px-4 py-2 shadow-[0_12px_36px_-14px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.18),inset_0_-1px_0_rgba(255,255,255,0.04)] backdrop-saturate-150 sm:px-5"
        }`}
      >
        {/* Top 1px Specular Glass Rim Reflection */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/45 to-transparent"
        />

        {/* Subtle Inner Violet/Cyan Refraction Sheen (brighter on scroll) */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 bg-gradient-to-r from-violet-500/[0.07] via-transparent to-cyan-400/[0.05] transition-opacity duration-300 ${
            scrolled ? "opacity-100" : "opacity-55"
          }`}
        />

        <div className="relative z-10 flex items-center justify-between gap-4">
          {/* Left: 3D StudyOS Icon + Wordmark */}
          <Link href="/" className="group flex items-center gap-2 pl-0.5">
            <StudyOsIcon
              priority
              className="h-8 w-8 rounded-[9px] transition-transform duration-300 group-hover:scale-105"
            />
            <span className="text-[15px] font-semibold tracking-tight text-white">
              StudyOS
            </span>
          </Link>

          {/* Center: 4 Clean Links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden items-center gap-1 md:flex"
          >
            {NAV_LINKS.map((item) => {
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
                    isActive
                      ? "text-white"
                      : "text-zinc-300 hover:bg-white/[0.06] hover:text-white"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="studyos-nav-active"
                      transition={{
                        type: "spring",
                        stiffness: 380,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-full border border-white/[0.14] bg-white/[0.1] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right: Sign In + Solid White Pill */}
          <div className="hidden items-center gap-2 md:flex">
            {activePortal ? (
              <Link
                href={activePortal.href}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-[13px] font-semibold text-[#09090B] shadow-[0_2px_12px_rgba(255,255,255,0.16)] transition-all hover:bg-zinc-200 active:scale-[0.97]"
              >
                <span>{activePortal.label}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-full px-3.5 py-1.5 text-[13px] font-medium text-zinc-200 transition-colors hover:bg-white/[0.07] hover:text-white"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-[13px] font-semibold text-[#09090B] shadow-[0_2px_12px_rgba(255,255,255,0.16)] transition-all hover:bg-zinc-200 active:scale-[0.97]"
                >
                  <span>Get Started</span>
                </Link>
              </>
            )}
          </div>

          {/* Mobile Minimal 2-Line Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            className="flex h-9 w-9 flex-col items-center justify-center gap-1.5 rounded-full border border-white/[0.14] bg-white/[0.06] backdrop-blur-md md:hidden cursor-pointer"
          >
            <span
              className={`h-[1.5px] w-4 rounded-full bg-white transition-transform duration-200 ${
                mobileOpen ? "translate-y-[3.75px] rotate-45" : ""
              }`}
            />
            <span
              className={`h-[1.5px] w-4 rounded-full bg-white transition-transform duration-200 ${
                mobileOpen ? "-translate-y-[3.75px] -rotate-45" : ""
              }`}
            />
          </button>
        </div>
      </div>

      {/* Mobile Glass Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.22, ease: STUDYOS_EASE }}
            className="pointer-events-auto mx-auto mt-2.5 max-w-[1024px] overflow-hidden rounded-3xl border border-white/[0.14] bg-[#0B0B14]/82 p-4 shadow-[0_24px_64px_-12px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur-2xl backdrop-saturate-[180%] md:hidden"
          >
            <nav className="flex flex-col divide-y divide-white/[0.06]">
              {NAV_LINKS.map((item) => {
                const isActive =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`py-3 text-sm font-medium transition-colors ${
                      isActive ? "text-white" : "text-zinc-300 hover:text-white"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {activePortal ? (
                <Link
                  href={activePortal.href}
                  className="col-span-2 flex items-center justify-center gap-1.5 rounded-full bg-white py-2.5 text-xs font-semibold text-[#09090B]"
                >
                  <span>{activePortal.label}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="flex items-center justify-center rounded-full border border-white/15 bg-white/[0.04] py-2.5 text-xs font-medium text-white"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/register"
                    className="flex items-center justify-center rounded-full bg-white py-2.5 text-xs font-semibold text-[#09090B]"
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}