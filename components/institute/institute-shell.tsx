"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  BellRing,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Loader2,
  LogOut,
  Search,
  Settings,
  X,
} from "lucide-react";
import type { SubjectColor } from "@/types";
import { STUDYOS_TIMEZONE_COOKIE, isValidTimeZone } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import { signOutAction } from "@/lib/actions/auth";
import { ToastProvider } from "@/components/ui/toast-provider";
import {
  PushNotificationsProvider,
  cleanupBrowserPushBeforeSignOut,
  usePushNotifications,
} from "@/components/layout/push-notifications-context";
import {
  WorkspaceUserProvider,
  type GlobalSearchItem,
  type WorkspaceNotificationItem,
  type WorkspaceUser,
} from "@/components/layout/user-context";
import { INSTITUTE_NAV_ITEMS } from "./institute-nav-config";
import { InstituteMobileHeader } from "./institute-mobile-header";
import { InstituteMobileLiquidDock } from "./institute-mobile-dock";

export interface InstituteSummary {
  id: string;
  name: string;
  joinCode: string;
  city: string | null;
  coachingType?: string | null;
}

const SEARCH_TYPE_BADGE_CLASSES: Record<GlobalSearchItem["type"], string> = {
  Student: "border-cyan-400/35 bg-cyan-500/15 text-cyan-200",
  Batch: "border-violet-400/35 bg-violet-500/15 text-violet-200",
  Test: "border-amber-400/35 bg-amber-500/15 text-amber-200",
  Subject: "border-violet-400/35 bg-violet-500/15 text-violet-200",
  Task: "border-emerald-400/35 bg-emerald-500/15 text-emerald-200",
  Exam: "border-amber-400/35 bg-amber-500/15 text-amber-200",
};

export interface InstituteShellProps {
  user: WorkspaceUser;
  institute: InstituteSummary;
  searchItems: GlobalSearchItem[];
  notifications: WorkspaceNotificationItem[];
  subscribedEndpoints: string[];
  children: React.ReactNode;
}

const QUICK_PILLS = [
  { label: "Overview", href: "/institute/dashboard" },
  { label: "Students", href: "/institute/students" },
  { label: "Batches", href: "/institute/batches" },
  { label: "Homework", href: "/institute/homework" },
  { label: "Tests", href: "/institute/exams" },
];

const COMMAND_NAV_ITEMS = INSTITUTE_NAV_ITEMS.filter(
  (item) => item.section === "Command",
);
const SYSTEM_NAV_ITEMS = INSTITUTE_NAV_ITEMS.filter(
  (item) => item.section === "System",
);

const AVATAR_RING_CLASSES: Record<SubjectColor, string> = {
  violet:
    "bg-violet-500/25 border-violet-400/55 text-violet-100 shadow-[0_0_16px_rgba(139,92,246,0.45)]",
  blue: "bg-blue-500/20 border-blue-400/50 text-blue-100 shadow-[0_0_14px_rgba(59,130,246,0.35)]",
  emerald:
    "bg-emerald-500/20 border-emerald-400/50 text-emerald-100 shadow-[0_0_14px_rgba(16,185,129,0.35)]",
  amber:
    "bg-amber-500/20 border-amber-400/50 text-amber-100 shadow-[0_0_14px_rgba(245,158,11,0.35)]",
  rose: "bg-rose-500/20 border-rose-400/50 text-rose-100 shadow-[0_0_14px_rgba(244,63,94,0.35)]",
  cyan: "bg-cyan-500/20 border-cyan-400/50 text-cyan-100 shadow-[0_0_14px_rgba(6,182,212,0.35)]",
};

function InstituteChrome({
  user,
  institute,
  searchItems,
  children,
}: {
  user: WorkspaceUser;
  institute: InstituteSummary;
  searchItems: GlobalSearchItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const {
    pushEnabled,
    isMutatingPush,
    pushStatusText,
    notifications,
    unreadCount,
    enablePush,
    disablePush,
    markNotificationRead,
    markAllRead,
  } = usePushNotifications();

  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchFocused, setSearchFocused] = React.useState(false);
  const [sidebarSearchQuery, setSidebarSearchQuery] = React.useState("");
  const [sidebarSearchFocused, setSidebarSearchFocused] = React.useState(false);
  const [notificationsOpen, setNotificationsOpen] = React.useState(false);
  const [profileOpen, setProfileOpen] = React.useState(false);
  const [copiedJoinCode, setCopiedJoinCode] = React.useState(false);
  const [isPendingSignOut, startSignOutTransition] = React.useTransition();

  const headerSearchRef = React.useRef<HTMLDivElement>(null);
  const headerSearchInputRef = React.useRef<HTMLInputElement>(null);
  const sidebarSearchRef = React.useRef<HTMLDivElement>(null);
  const notificationRef = React.useRef<HTMLDivElement>(null);
  const profileRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    try {
      const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (!detectedTz || !isValidTimeZone(detectedTz)) return;

      const cookieMatch = document.cookie
        .split("; ")
        .find((row) => row.startsWith(`${STUDYOS_TIMEZONE_COOKIE}=`));
      let currentCookieTz: string | null = null;
      if (cookieMatch) {
        try {
          currentCookieTz = decodeURIComponent(
            cookieMatch.split("=").slice(1).join("="),
          );
        } catch {
          currentCookieTz = null;
        }
      }

      if (currentCookieTz !== detectedTz) {
        const secure = window.location.protocol === "https:" ? "; Secure" : "";
        document.cookie = `${STUDYOS_TIMEZONE_COOKIE}=${encodeURIComponent(detectedTz)}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
        router.refresh();
      }
    } catch {
      // Ignore Intl/cookie errors
    }
  }, [router]);

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        if (window.innerWidth < 1024) return;
        event.preventDefault();
        headerSearchInputRef.current?.focus();
        setSearchFocused(true);
      } else if (event.key === "Escape") {
        setSearchFocused(false);
        setSidebarSearchFocused(false);
        setNotificationsOpen(false);
        setProfileOpen(false);
      }
    };
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (headerSearchRef.current && !headerSearchRef.current.contains(target)) {
        setSearchFocused(false);
      }
      if (
        sidebarSearchRef.current &&
        !sidebarSearchRef.current.contains(target)
      ) {
        setSidebarSearchFocused(false);
      }
      if (notificationRef.current && !notificationRef.current.contains(target)) {
        setNotificationsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, []);

  React.useEffect(() => {
    setNotificationsOpen(false);
    setProfileOpen(false);
    setSearchFocused(false);
    setSidebarSearchFocused(false);
  }, [pathname]);

  const commandItems = COMMAND_NAV_ITEMS;
  const systemItems = SYSTEM_NAV_ITEMS;

  const deferredSearchQuery = React.useDeferredValue(searchQuery);
  const deferredSidebarSearchQuery = React.useDeferredValue(sidebarSearchQuery);

  const filteredSearch = React.useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    if (!q) return [];
    return searchItems
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.type.toLowerCase().includes(q),
      )
      .slice(0, 7);
  }, [searchItems, deferredSearchQuery]);

  const filteredSidebarSearch = React.useMemo(() => {
    const q = deferredSidebarSearchQuery.trim().toLowerCase();
    if (!q) return [];
    return searchItems
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.type.toLowerCase().includes(q),
      )
      .slice(0, 5);
  }, [searchItems, deferredSidebarSearchQuery]);

  const initials =
    institute.name
      .split(" ")
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "IN";

  const avatarStyle =
    AVATAR_RING_CLASSES[user.avatarColor] ?? AVATAR_RING_CLASSES.violet;

  const handleCopyJoinCode = async () => {
    try {
      await navigator.clipboard.writeText(institute.joinCode);
      setCopiedJoinCode(true);
      setTimeout(() => setCopiedJoinCode(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSignOut = () => {
    startSignOutTransition(async () => {
      await cleanupBrowserPushBeforeSignOut();
      await signOutAction();
    });
  };

  return (
    <div className="min-h-screen bg-transparent text-primary">
      {/* Desktop Floating Collapsible Glass Rail */}
      <aside
        aria-label="Institute desktop navigation rail"
        className={cn(
          "glass-rail hidden lg:fixed lg:inset-y-4 lg:left-4 lg:z-30 lg:flex lg:flex-col rounded-[28px] select-none transition-[width] duration-200 ease-out",
          sidebarCollapsed ? "lg:w-[68px]" : "lg:w-[244px]",
        )}
      >
        <div
          className={cn(
            "relative flex shrink-0 items-center pt-4 pb-2",
            sidebarCollapsed ? "justify-center px-2" : "justify-between px-4",
          )}
        >
          <Link
            href="/institute/dashboard"
            className="group flex min-w-0 items-center gap-3 rounded-2xl"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-violet-300/40 bg-gradient-to-br from-violet-500 via-purple-600 to-fuchsia-600 shadow-[0_0_26px_rgba(139,92,246,0.65),inset_0_1px_1px_rgba(255,255,255,0.4)] transition-transform duration-200 group-hover:scale-105">
              <Image
                src="/icons/icon-96.png"
                alt="StudyOS Institute"
                width={44}
                height={44}
                priority
                unoptimized
                className="h-full w-full scale-[1.22] object-cover"
              />
            </div>

            {!sidebarCollapsed && (
              <div className="sidebar-label-reveal flex min-w-0 flex-col">
                <span className="truncate text-[15px] font-bold tracking-tight text-white leading-none">
                  Study<span className="text-violet-300">OS</span>
                </span>
                <span className="mt-1 truncate text-[10px] font-semibold uppercase tracking-wider text-cyan-300 leading-none">
                  Institute OS
                </span>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            aria-label={
              sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"
            }
            className={cn(
              "inline-flex items-center justify-center rounded-full border border-white/15 bg-[#12192e]/90 text-slate-300 shadow-lg backdrop-blur-md transition-all hover:border-violet-400/50 hover:bg-violet-500/20 hover:text-white cursor-pointer",
              sidebarCollapsed
                ? "absolute -right-3 top-7 h-6 w-6"
                : "h-7 w-7 shrink-0",
            )}
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronLeft className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {/* Institute Join Code Chip + Expanded Sidebar Search */}
        {!sidebarCollapsed && (
          <div className="space-y-2 px-3.5 pt-2">
            <button
              type="button"
              onClick={handleCopyJoinCode}
              title="Copy Institute Join Code"
              className="flex w-full items-center justify-between rounded-xl border border-cyan-400/25 bg-cyan-500/[0.08] px-3 py-2 text-left transition-colors hover:border-cyan-400/50 hover:bg-cyan-500/[0.14] cursor-pointer"
            >
              <div className="min-w-0">
                <p className="text-[9.5px] font-semibold uppercase tracking-wider text-cyan-300/85">
                  Institute Code
                </p>
                <p className="truncate font-mono text-xs font-bold tracking-wider text-white">
                  {institute.joinCode}
                </p>
              </div>
              {copiedJoinCode ? (
                <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
              )}
            </button>

            <div ref={sidebarSearchRef} className="relative">
              <div className="relative flex items-center">
                <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={sidebarSearchQuery}
                  onFocus={() => setSidebarSearchFocused(true)}
                  onChange={(e) => {
                    setSidebarSearchQuery(e.target.value);
                    setSidebarSearchFocused(true);
                  }}
                  placeholder="Search..."
                  aria-label="Search students and batches"
                  className="h-9 w-full rounded-xl border border-white/10 bg-white/[0.04] pl-8 pr-8 text-xs text-white placeholder:text-slate-500 transition-all focus:border-violet-400/60 focus:bg-white/[0.08] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none"
                />
                {sidebarSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setSidebarSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute right-2.5 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {sidebarSearchFocused && sidebarSearchQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 z-50 mt-2 rounded-2xl border border-violet-400/35 bg-[#10172b]/95 p-1.5 shadow-2xl backdrop-blur-xl">
                  {filteredSidebarSearch.length === 0 ? (
                    <p className="px-2.5 py-3 text-center text-[11px] text-slate-400">
                      No matches for &ldquo;{sidebarSearchQuery.trim()}&rdquo;
                    </p>
                  ) : (
                    <ul className="divide-y divide-white/[0.06]">
                      {filteredSidebarSearch.map((item) => (
                        <li key={`sb-${item.type}-${item.id}`}>
                          <Link
                            href={item.href}
                            onClick={() => {
                              setSidebarSearchFocused(false);
                              setSidebarSearchQuery("");
                            }}
                            className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 transition-colors hover:bg-white/[0.07]"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-white">
                                {item.title}
                              </p>
                              <p className="truncate text-[10px] text-slate-400">
                                {item.subtitle}
                              </p>
                            </div>
                            <span
                              className={cn(
                                "shrink-0 rounded-md border px-1.5 py-0.5 text-[9px] font-semibold",
                                SEARCH_TYPE_BADGE_CLASSES[item.type],
                              )}
                            >
                              {item.type}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Navigation Links */}
        <nav
          aria-label="Institute navigation"
          className={cn(
            "flex flex-1 flex-col justify-center py-2",
            sidebarCollapsed ? "items-center px-2" : "px-3.5 overflow-y-auto",
          )}
        >
          <ul
            className={cn(
              "flex flex-col",
              sidebarCollapsed ? "items-center gap-2.5" : "gap-1.5",
            )}
          >
            {commandItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "group relative flex items-center transition-all duration-200",
                      sidebarCollapsed
                        ? "sidebar-collapsed-item h-11 w-11 justify-center rounded-2xl"
                        : "h-10 gap-3 rounded-xl px-3 text-[13px] font-medium",
                      isActive
                        ? "border border-violet-400/50 bg-gradient-to-br from-violet-500/30 via-purple-500/20 to-white/[0.06] text-white shadow-[0_0_24px_rgba(139,92,246,0.45),inset_0_1px_1px_rgba(255,255,255,0.28)]"
                        : "border border-transparent text-slate-400 hover:border-white/10 hover:bg-white/[0.06] hover:text-white",
                    )}
                  >
                    <Icon
                      className={cn(
                        "shrink-0 transition-all duration-200",
                        sidebarCollapsed
                          ? "h-[19px] w-[19px]"
                          : "h-[17px] w-[17px]",
                        isActive
                          ? "text-white drop-shadow-[0_0_8px_rgba(167,139,250,0.9)]"
                          : "text-slate-400 group-hover:text-violet-200",
                      )}
                    />
                    {!sidebarCollapsed && (
                      <span className="sidebar-label-reveal truncate">
                        {item.label}
                      </span>
                    )}
                    {sidebarCollapsed && (
                      <span className="sidebar-tooltip-bubble">
                        {item.label}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Bottom System & Institute Profile */}
        <div
          className={cn(
            "mt-auto flex flex-col border-t border-white/[0.08] py-3.5",
            sidebarCollapsed ? "items-center gap-2.5 px-2" : "gap-2.5 px-3.5",
          )}
        >
          {systemItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "group relative flex items-center transition-all duration-200",
                  sidebarCollapsed
                    ? "sidebar-collapsed-item h-10 w-10 justify-center rounded-2xl"
                    : "h-10 gap-3 rounded-xl px-3 text-[13px] font-medium",
                  isActive
                    ? "border border-violet-400/50 bg-gradient-to-br from-violet-500/30 to-purple-600/20 text-white shadow-[0_0_20px_rgba(139,92,246,0.4)]"
                    : "border border-transparent text-slate-400 hover:border-white/10 hover:bg-white/[0.06] hover:text-white",
                )}
              >
                <Icon
                  className={cn(
                    "shrink-0",
                    sidebarCollapsed
                      ? "h-[18px] w-[18px]"
                      : "h-[17px] w-[17px]",
                  )}
                />
                {!sidebarCollapsed && (
                  <span className="sidebar-label-reveal truncate">
                    {item.label}
                  </span>
                )}
                {sidebarCollapsed && (
                  <span className="sidebar-tooltip-bubble">{item.label}</span>
                )}
              </Link>
            );
          })}

          {!sidebarCollapsed ? (
            <div className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.04] p-2">
              <Link
                href="/institute/settings"
                className="flex min-w-0 flex-1 items-center gap-2.5"
              >
                <div className="relative shrink-0">
                  <div
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-full border text-xs font-bold",
                      avatarStyle,
                    )}
                  >
                    {initials}
                  </div>
                  <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full border border-[#0b1020] bg-emerald-400 shadow-[0_0_6px_#34d399]" />
                </div>
                <div className="sidebar-label-reveal min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-white leading-tight">
                    {institute.name}
                  </p>
                  <p className="mt-0.5 truncate text-[10px] text-slate-400 leading-tight">
                    {user.fullName}
                  </p>
                </div>
              </Link>

              <button
                type="button"
                onClick={handleSignOut}
                disabled={isPendingSignOut}
                aria-label="Sign out"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-400 disabled:opacity-50 cursor-pointer"
              >
                {isPendingSignOut ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <LogOut className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 pt-1">
              <Link
                href="/institute/settings"
                className="sidebar-collapsed-item relative flex h-10 w-10 items-center justify-center rounded-full transition-transform hover:scale-105"
              >
                <div
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-full border text-xs font-bold",
                    avatarStyle,
                  )}
                >
                  {initials}
                </div>
                <span className="absolute bottom-0.5 right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0b1020] bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                <span className="sidebar-tooltip-bubble">{institute.name}</span>
              </Link>

              <button
                type="button"
                onClick={handleSignOut}
                disabled={isPendingSignOut}
                aria-label="Sign out"
                className="sidebar-collapsed-item relative inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-400 disabled:opacity-50 cursor-pointer"
              >
                {isPendingSignOut ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogOut className="h-4 w-4" />
                )}
                <span className="sidebar-tooltip-bubble">Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div
        className={cn(
          "flex min-h-screen min-w-0 flex-col transition-[padding] duration-200 ease-in-out",
          sidebarCollapsed ? "lg:pl-[98px]" : "lg:pl-[272px]",
        )}
      >
        {/* Desktop Top Frosted Pill Header */}
        <header className="sticky top-0 z-20 hidden lg:block px-8 pt-4">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 rounded-2xl border border-white/[0.1] bg-gradient-to-r from-white/[0.06] via-[#0f172a]/60 to-white/[0.04] px-5 shadow-[0_16px_40px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.14)] backdrop-blur-2xl">
            <nav
              aria-label="Institute quick switcher"
              className="flex items-center gap-1 rounded-full border border-white/[0.09] bg-white/[0.03] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
            >
              {QUICK_PILLS.map((pill) => {
                const isActive =
                  pathname === pill.href ||
                  pathname.startsWith(`${pill.href}/`);
                return (
                  <Link
                    key={pill.href}
                    href={pill.href}
                    className={cn(
                      "rounded-full px-3.5 py-1.5 text-xs font-medium transition-all duration-200",
                      isActive
                        ? "border border-violet-400/50 bg-gradient-to-r from-violet-600/80 to-purple-600/75 text-white font-semibold shadow-[0_0_20px_rgba(139,92,246,0.55),inset_0_1px_0_rgba(255,255,255,0.3)]"
                        : "border border-transparent text-slate-400 hover:bg-white/[0.05] hover:text-white",
                    )}
                  >
                    {pill.label}
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-2.5">
              {/* Search Students / Batches */}
              <div ref={headerSearchRef} className="relative">
                <div className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-3.5 h-3.5 w-3.5 text-violet-300/80" />
                  <input
                    ref={headerSearchInputRef}
                    type="text"
                    value={searchQuery}
                    onFocus={() => setSearchFocused(true)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSearchFocused(true);
                    }}
                    placeholder="Search students, batches... (Ctrl+K)"
                    aria-label="Global institute search"
                    className="h-9 w-60 rounded-full border border-white/[0.1] bg-white/[0.04] pl-9 pr-8 text-xs text-white placeholder:text-slate-400 transition-all focus:w-72 focus:border-violet-400/60 focus:bg-white/[0.08] focus:shadow-[0_0_24px_rgba(139,92,246,0.28)] focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label="Clear search"
                      className="absolute right-2.5 text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {searchFocused && searchQuery.trim().length > 0 && (
                  <div className="absolute right-0 mt-2.5 w-80 rounded-2xl border border-violet-400/35 bg-[#0f172a]/95 p-2 shadow-2xl backdrop-blur-2xl">
                    {filteredSearch.length === 0 ? (
                      <p className="px-3 py-4 text-center text-xs text-slate-400">
                        No matches for &ldquo;{searchQuery.trim()}&rdquo;
                      </p>
                    ) : (
                      <ul className="divide-y divide-white/[0.06]">
                        {filteredSearch.map((item) => (
                          <li key={`${item.type}-${item.id}`}>
                            <Link
                              href={item.href}
                              onClick={() => {
                                setSearchFocused(false);
                                setSearchQuery("");
                              }}
                              className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 hover:bg-white/[0.07]"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-white">
                                  {item.title}
                                </p>
                                <p className="truncate text-[11px] text-slate-400">
                                  {item.subtitle}
                                </p>
                              </div>
                              <span
                                className={cn(
                                  "shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-medium",
                                  SEARCH_TYPE_BADGE_CLASSES[item.type],
                                )}
                              >
                                {item.type}
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              {/* Lock-Screen Bell */}
              <div ref={notificationRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotificationsOpen((prev) => !prev);
                    setProfileOpen(false);
                  }}
                  aria-expanded={notificationsOpen}
                  aria-label="Institute notifications"
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.04] text-slate-300 transition-all hover:border-violet-400/50 hover:bg-violet-500/15 hover:text-white cursor-pointer"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gradient-to-r from-violet-500 to-purple-600 px-1 font-mono text-[10px] font-bold text-white shadow-[0_0_12px_rgba(139,92,246,0.75)]">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 mt-2.5 w-96 rounded-2xl border border-violet-400/35 bg-[#0f172a]/95 p-4 shadow-2xl backdrop-blur-2xl">
                    <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-white">
                          Institute Alerts &amp; Push
                        </span>
                        {unreadCount > 0 && (
                          <span className="rounded-full bg-violet-500/20 px-2 py-0.5 text-[10px] font-semibold text-violet-300">
                            {unreadCount} new
                          </span>
                        )}
                      </div>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void markAllRead()}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-violet-300 hover:text-white cursor-pointer"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          <span>Mark read</span>
                        </button>
                      )}
                    </div>

                    <div className="mt-3 rounded-xl border border-white/[0.09] bg-white/[0.04] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <BellRing
                            className={cn(
                              "h-4 w-4 shrink-0",
                              pushEnabled
                                ? "text-emerald-400"
                                : "text-violet-400",
                            )}
                          />
                          <div>
                            <p className="text-xs font-semibold text-white">
                              {pushEnabled
                                ? "Teacher Push Active"
                                : "Enable Teacher Push Alerts"}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              Get live student joins &amp; homework completion
                              alerts
                            </p>
                          </div>
                        </div>

                        {!pushEnabled ? (
                          <button
                            type="button"
                            disabled={isMutatingPush}
                            onClick={() => void enablePush()}
                            className="shrink-0 rounded-lg bg-gradient-to-r from-violet-600 to-purple-600 px-3 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                          >
                            {isMutatingPush ? "..." : "Enable"}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isMutatingPush}
                            onClick={() => void disablePush()}
                            className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-slate-300 hover:text-rose-200 cursor-pointer"
                          >
                            Disable
                          </button>
                        )}
                      </div>
                      {pushStatusText && (
                        <p className="mt-2 text-[11px] text-violet-300">
                          {pushStatusText}
                        </p>
                      )}
                    </div>

                    {notifications.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-400">
                        Student activity &amp; batch alerts will appear here.
                      </p>
                    ) : (
                      <ul className="mt-3 max-h-60 divide-y divide-white/[0.06] overflow-y-auto">
                        {notifications.map((item) => (
                          <li key={item.id}>
                            <Link
                              href={item.url}
                              onClick={() => {
                                if (!item.isRead)
                                  void markNotificationRead(item.id);
                                setNotificationsOpen(false);
                              }}
                              className="block rounded-xl px-2.5 py-2.5 hover:bg-white/[0.06]"
                            >
                              <p className="text-xs font-semibold text-white">
                                {item.title}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-400">
                                {item.body}
                              </p>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              {/* Institute Profile Pill */}
              <div ref={profileRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((prev) => !prev);
                    setNotificationsOpen(false);
                  }}
                  aria-expanded={profileOpen}
                  className="flex items-center gap-2.5 rounded-full border border-white/[0.1] bg-white/[0.04] py-1 pl-1.5 pr-3 text-left transition-all hover:border-violet-400/45 hover:bg-white/[0.07] cursor-pointer"
                >
                  <div className="relative shrink-0">
                    <div
                      className={cn(
                        "flex h-7 w-7 items-center justify-center rounded-full border text-[11px] font-bold",
                        avatarStyle,
                      )}
                    >
                      {initials}
                    </div>
                    <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full border border-[#0b1020] bg-emerald-400 shadow-[0_0_6px_#34d399]" />
                  </div>
                  <div className="max-w-[140px] leading-tight">
                    <p className="truncate text-xs font-semibold text-white">
                      {institute.name}
                    </p>
                    <p className="truncate text-[10px] text-cyan-300">
                      {institute.joinCode}
                    </p>
                  </div>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </button>

                {profileOpen && (
                  <div className="absolute right-0 mt-2.5 w-64 rounded-2xl border border-violet-400/35 bg-[#0f172a]/95 p-2 shadow-2xl backdrop-blur-2xl">
                    <div className="border-b border-white/[0.08] px-3 py-2.5">
                      <p className="truncate text-xs font-semibold text-white">
                        {institute.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        {user.fullName} &bull; {user.email}
                      </p>
                      {institute.coachingType && (
                        <span className="mt-1.5 inline-block rounded-full border border-cyan-400/30 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-medium text-cyan-200">
                          {institute.coachingType}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 space-y-1">
                      <Link
                        href="/institute/settings"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/[0.07] hover:text-white"
                      >
                        <Settings className="h-3.5 w-3.5 text-violet-400" />
                        <span>Institute Settings</span>
                      </Link>
                      <button
                        type="button"
                        onClick={handleSignOut}
                        disabled={isPendingSignOut}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Mobile App Top Header */}
        <InstituteMobileHeader
          user={user}
          institute={institute}
          searchItems={searchItems}
        />

        {/* Page Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-24 pb-28 sm:px-6 lg:px-8 lg:py-6">
          {children}
        </main>
      </div>

      {/* Mobile Floating Liquid Gooey Navigation Dock */}
      <InstituteMobileLiquidDock
        user={user}
        instituteName={institute.name}
      />
    </div>
  );
}

export function InstituteShell({
  user,
  institute,
  searchItems,
  notifications,
  subscribedEndpoints,
  children,
}: InstituteShellProps) {
  return (
    <WorkspaceUserProvider user={user}>
      <PushNotificationsProvider
        subscribedEndpoints={subscribedEndpoints}
        notifications={notifications}
      >
        <ToastProvider>
          <InstituteChrome
            user={user}
            institute={institute}
            searchItems={searchItems}
          >
            {children}
          </InstituteChrome>
        </ToastProvider>
      </PushNotificationsProvider>
    </WorkspaceUserProvider>
  );
}
