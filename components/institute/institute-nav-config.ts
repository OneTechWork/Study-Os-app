import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Users,
  CalendarRange,
  ClipboardCheck,
  GraduationCap,
  BarChart3,
  Megaphone,
  Settings,
} from "lucide-react";

export interface InstituteNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  section: "Command" | "System";
  subtitle: string;
}

export const INSTITUTE_NAV_ITEMS: InstituteNavItem[] = [
  {
    label: "Command Center",
    href: "/institute/dashboard",
    icon: LayoutDashboard,
    section: "Command",
    subtitle: "Institute overview, homework completion & attention radar",
  },
  {
    label: "Students",
    href: "/institute/students",
    icon: Users,
    section: "Command",
    subtitle: "Connect students via Sync Key & view 360° study reports",
  },
  {
    label: "Batches",
    href: "/institute/batches",
    icon: CalendarRange,
    section: "Command",
    subtitle: "Manage coaching batches & auto-sync student timetables",
  },
  {
    label: "Homework",
    href: "/institute/homework",
    icon: ClipboardCheck,
    section: "Command",
    subtitle: "Assign homework & routines with live submission tracking",
  },
  {
    label: "Tests & Syllabus",
    href: "/institute/exams",
    icon: GraduationCap,
    section: "Command",
    subtitle: "Schedule tests & monitor batch chapter readiness",
  },
  {
    label: "Batch Analytics",
    href: "/institute/analytics",
    icon: BarChart3,
    section: "Command",
    subtitle: "Batch self-study trends, weak chapters & leaderboard",
  },
  {
    label: "Notices & Push",
    href: "/institute/notices",
    icon: Megaphone,
    section: "Command",
    subtitle: "Send instant lock-screen alerts to batches or students",
  },
  {
    label: "Institute Settings",
    href: "/institute/settings",
    icon: Settings,
    section: "System",
    subtitle: "Institute profile, join code & privacy boundaries",
  },
];

export function getInstituteNavItemByPath(pathname: string): InstituteNavItem {
  return (
    INSTITUTE_NAV_ITEMS.find(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
    ) ?? INSTITUTE_NAV_ITEMS[0]
  );
}
