"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";

export default function LegacyResetPasswordForwarderPage() {
  React.useEffect(() => {
    const target = `/reset-password${window.location.search}${window.location.hash}`;
    window.location.replace(target);
  }, []);

  return (
    <div className="flex min-h-[240px] items-center justify-center">
      <Loader2 className="h-7 w-7 animate-spin text-violet-400" />
    </div>
  );
}
