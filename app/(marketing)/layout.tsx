import * as React from "react";
import { Instrument_Serif } from "next/font/google";
import { createClient } from "@/lib/supabase/server";
import { resolveAndSyncUserRole } from "@/lib/auth/resolve-role";
import {
  MarketingNavbar,
  type ActivePortalInfo,
} from "@/components/marketing/marketing-navbar";
import { MarketingFooter } from "@/components/marketing/marketing-footer";
import "./marketing.css";

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
  display: "swap",
});

async function SessionNavbar() {
  let activePortal: ActivePortalInfo | null = null;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { isInstituteOwner } = await resolveAndSyncUserRole(user, supabase);
      activePortal = isInstituteOwner
        ? { href: "/institute/dashboard", label: "Institute Portal" }
        : { href: "/dashboard", label: "Open Dashboard" };
    }
  } catch {
    // Public fallback for unauthenticated visitors
  }

  return <MarketingNavbar activePortal={activePortal} />;
}

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      className={`${instrumentSerif.variable} flex min-h-screen flex-col bg-[#050508] text-zinc-100 antialiased selection:bg-violet-500/30 selection:text-white`}
    >
      <React.Suspense fallback={<MarketingNavbar activePortal={null} />}>
        <SessionNavbar />
      </React.Suspense>

      <main className="flex-1">{children}</main>

      <MarketingFooter />
    </div>
  );
}