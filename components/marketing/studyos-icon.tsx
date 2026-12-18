import * as React from "react";

interface StudyOsIconProps {
  className?: string;
  alt?: string;
  priority?: boolean;
}

export function StudyOsIcon({
  className = "h-8 w-8",
  alt = "StudyOS",
  priority = false,
}: StudyOsIconProps) {
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden ${className}`}
    >
      <img
        src="/marketing/studyos-icon-3d.webp"
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        className="h-full w-full scale-[1.24] object-cover mix-blend-screen select-none"
      />
    </span>
  );
}