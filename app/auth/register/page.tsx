"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";

export default function LegacyRegisterRedirectPage() {
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.get("role")) {
      params.set("role", "student");
    }
    const qs = params.toString();
    const target = `/register${qs ? `?${qs}` : ""}${window.location.hash}`;
    window.location.replace(target);
  }, []);

  return (
    <div className="flex min-h-[240px] items-center justify-center">
      <Loader2 className="h-7 w-7 animate-spin text-violet-400" />
    </div>
  );
}
